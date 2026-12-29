/* Stacks for code that waits, so that thousands of `live!` parts, event streams and WebSockets fit on a few
 * threads. stacks.blood says how they are used.
 *
 * Each of them runs on a small stack of its own. When it has to wait, its registers are kept on that stack and
 * the thread goes back to its own, to do something else. A stack never changes threads: compiled code may hold
 * on to the address of what is kept per thread. It works on arm64 and x86-64, on macOS and Linux.
 */
#include <stdint.h>
#include <stddef.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <sys/resource.h>
#include <unistd.h>

#define HIDDEN __attribute__((visibility("hidden")))
#ifndef MAP_ANON
#define MAP_ANON MAP_ANONYMOUS
#endif
#ifndef MAP_NORESERVE
#define MAP_NORESERVE 0
#endif

/* What Blood 0.0.23 keeps for each thread. Linking fails when a later version has other names. */
extern HIDDEN __thread char __blood_rt_tls[512];
extern HIDDEN __thread void *__blood_arena_base;
extern HIDDEN __thread uint64_t __blood_arena_wm;
extern HIDDEN __thread void *__blood_arena_drops;
extern HIDDEN __thread void *__blood_active_scope;

/* STACK is as much as Blood gives a thread, so code can do here what it can elsewhere. It's only address space:
 * memory is used for what code has touched, which is 4 to 16 KB for most.
 * FRAME is how much of the caller's own frame a new stack starts with, and SPARE how many a thread keeps.
 * KEEP is how much stays ready below what a stack is used for while it waits. */
enum { STACK = 8 << 20, FRAME = 1024, SPARE = 16, KEEP = 16 << 10 };
enum { WENT_ON = 0, DONE = 1, NO_ROOM = 2 };

/* The words of `__blood_rt_tls` that belong to the code that runs and not to the thread: which jobs and scopes
 * it's in, and how it's told to stop. */
static const uint16_t WORDS[] = { 40, 48, 56, 72, 80, 144, 176, 184, 200, 264, 272, 280, 288, 296, 336 };
enum { N = sizeof WORDS / sizeof *WORDS, JOBS = 0, MASKS = 11 };

typedef struct {
    uint64_t words[N];
    void *arena, *drops, *scope;
    uint64_t used;
} state;
typedef struct stack {
    struct stack *next;
    char *low;
    void *sp;
    uint64_t who;
    state own;
} stack;

static __thread struct {
    stack *now, *next, *spare;
    uint64_t who;
    int spares;
    /* How many stacks are in use here, and where the thread called from. That has to stay the same meanwhile,
     * as code on them may point at what is there. */
    uint64_t open;
    char *sp;
    state own;
    /* The scratch memory that whoever runs may use. One that waits with something in it keeps it. */
    void *arena;
} me;

static void save(state *s) {
    for (int i = 0; i < N; i++) memcpy(&s->words[i], __blood_rt_tls + WORDS[i], 8);
    s->arena = __blood_arena_base;
    s->drops = __blood_arena_drops;
    s->scope = __blood_active_scope;
    s->used = __blood_arena_wm;
}
static void restore(const state *s) {
    for (int i = 0; i < N; i++) memcpy(__blood_rt_tls + WORDS[i], &s->words[i], 8);
    __blood_arena_base = s->arena;
    __blood_arena_drops = s->drops;
    __blood_active_scope = s->scope;
    __blood_arena_wm = s->used;
}

static stack *new_stack(void) {
    stack *s = me.spare;
    if (s) {
        me.spare = s->next;
        me.spares--;
        return s;
    }
    s = calloc(1, sizeof *s);
    if (!s) return NULL;
    s->low = mmap(NULL, STACK, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANON | MAP_NORESERVE, -1, 0);
    if (s->low == MAP_FAILED) {
        free(s);
        return NULL;
    }
#ifdef MADV_NOHUGEPAGE
    /* Linux may use 2 MB at a time otherwise. */
    madvise(s->low, STACK, MADV_NOHUGEPAGE);
#endif
    /* Code that goes too deep stops the program, and doesn't write over something else. */
    if (mprotect(s->low, (size_t)getpagesize(), PROT_NONE) != 0) {
        munmap(s->low, STACK);
        free(s);
        return NULL;
    }
    return s;
}

#if defined(MADV_FREE_REUSABLE)
#define GIVE_BACK MADV_FREE_REUSABLE
#else
#define GIVE_BACK MADV_DONTNEED
#endif
/* Gives back the memory of a stack from which code went deep before it got to `sp`. A database query can take
 * 200 KB, which is a lot for each of a thousand visitors to keep while they wait. */
static void give_back(stack *s, char *sp) {
    size_t page = (size_t)getpagesize();
    char *to = (char *)((uintptr_t)(sp - KEEP) & ~(uintptr_t)(page - 1));
    if (to < s->low + 2 * page) return;
    /* Most never go there. */
    char used = 0;
    if (mincore(to - page, page, (void *)&used) == 0 && (used & 1)) madvise(s->low + page, (size_t)(to - s->low) - page, GIVE_BACK);
}

/* Where to go on, and what the call that ends up there returns. */
typedef struct { void *sp; uint64_t is; } step;

HIDDEN step clot_stack_enter_c(char *sp) {
    stack *s = me.next;
    if (me.open && me.sp != sp) {
        fprintf(stderr, "clot: a thread went on with waiting code from another place, which can't be done\n");
        abort();
    }
    me.sp = sp;
    if (s) {
        save(&me.own);
        restore(&s->own);
        me.now = s;
        return (step){ s->sp, WENT_ON };
    }
    s = new_stack();
    if (!s) return (step){ sp, NO_ROOM };
    save(&me.own);
    s->who = me.who;
    me.now = s;
    me.open++;
    __blood_arena_base = me.arena;
    __blood_arena_drops = NULL;
    __blood_arena_wm = 0;
    me.arena = NULL;
    /* The caller goes on over there with a copy of its frame, and with its frame pointer at that copy. */
    char *to = s->low + STACK - FRAME;
    memcpy(to, sp, FRAME);
    uint64_t fp;
    memcpy(&fp, to, 8);
    if (fp >= (uint64_t)sp && fp < (uint64_t)sp + FRAME) {
        fp = fp - (uint64_t)sp + (uint64_t)to;
        memcpy(to, &fp, 8);
    }
    return (step){ to, WENT_ON };
}
HIDDEN step clot_stack_park_c(char *sp) {
    stack *s = me.now;
    /* Not inside a job that Blood runs in between, nor where nothing may interrupt. */
    if (!s || memcmp(__blood_rt_tls + WORDS[JOBS], &me.own.words[JOBS], 8) != 0 || memcmp(__blood_rt_tls + WORDS[MASKS], &me.own.words[MASKS], 8) != 0)
        return (step){ sp, NO_ROOM };
    s->sp = sp;
    give_back(s, sp);
    save(&s->own);
    if (s->own.used == 0 && !me.arena) {
        me.arena = s->own.arena;
        s->own.arena = NULL;
    }
    restore(&me.own);
    me.now = NULL;
    return (step){ me.sp, (uint64_t)s };
}
HIDDEN step clot_stack_leave_c(char *sp) {
    stack *s = me.now;
    give_back(s, sp);
    if (!me.arena) me.arena = __blood_arena_base;
    restore(&me.own);
    me.now = NULL;
    me.open--;
    s->next = me.spare;
    me.spare = s;
    me.spares++;
    return (step){ me.sp, DONE };
}

/* Which stack the next `enter` goes on with, or 0 for a new one, and for whom. */
void clot_stack_aim(uint64_t next, uint64_t who) {
    me.next = (stack *)(uintptr_t)next;
    me.who = who;
    while (me.spares > SPARE) {
        stack *s = me.spare;
        me.spare = s->next;
        me.spares--;
        munmap(s->low, STACK);
        free(s);
    }
}
/* Whose stack this is, or 0. */
uint64_t clot_stack_who(void) { return me.now ? me.now->who : 0; }

/* Lets the program have as many connections as the machine allows it. It starts with 256 in a macOS terminal
 * and 1024 on most Linux machines. */
void clot_more_files(void) {
    struct rlimit r;
    if (getrlimit(RLIMIT_NOFILE, &r) != 0) return;
    rlim_t most = 1 << 20;
    if (r.rlim_max < most) most = r.rlim_max;
    /* macOS has a limit of its own below the one it names. */
    for (; most > r.rlim_cur; most /= 2) {
        struct rlimit want = { most, r.rlim_max };
        if (setrlimit(RLIMIT_NOFILE, &want) == 0) return;
    }
}

/* Each of the three keeps the registers a call may not change on the stack it's on, asks its C function where to
 * go on, and takes them from there. The frame pointer goes first. */
#if defined(__APPLE__)
#define NAME(x) "_" x
#else
#define NAME(x) x
#endif
#if defined(__aarch64__)
#define SWITCH(name)                                                                                                   \
    __asm__(".text\n.p2align 2\n.globl " NAME(name) "\n" NAME(name) ":\n"                                              \
            "stp x29, x30, [sp, #-160]!\n stp x19, x20, [sp, #16]\n stp x21, x22, [sp, #32]\n"                         \
            "stp x23, x24, [sp, #48]\n stp x25, x26, [sp, #64]\n stp x27, x28, [sp, #80]\n"                            \
            "stp d8, d9, [sp, #96]\n stp d10, d11, [sp, #112]\n stp d12, d13, [sp, #128]\n stp d14, d15, [sp, #144]\n" \
            "mov x0, sp\n bl " NAME(name "_c") "\n mov sp, x0\n mov x0, x1\n"                                          \
            "ldp x19, x20, [sp, #16]\n ldp x21, x22, [sp, #32]\n ldp x23, x24, [sp, #48]\n"                            \
            "ldp x25, x26, [sp, #64]\n ldp x27, x28, [sp, #80]\n ldp d8, d9, [sp, #96]\n"                              \
            "ldp d10, d11, [sp, #112]\n ldp d12, d13, [sp, #128]\n ldp d14, d15, [sp, #144]\n"                         \
            "ldp x29, x30, [sp], #160\n ret\n")
#elif defined(__x86_64__)
#define SWITCH(name)                                                                                                   \
    __asm__(".text\n.p2align 4\n.globl " NAME(name) "\n" NAME(name) ":\n"                                              \
            "pushq %r15\n pushq %r14\n pushq %r13\n pushq %r12\n pushq %rbx\n subq $16, %rsp\n"                        \
            "movq %rbp, (%rsp)\n stmxcsr 8(%rsp)\n fnstcw 12(%rsp)\n"                                                  \
            "movq %rsp, %rdi\n call " NAME(name "_c") "\n movq %rax, %rsp\n movq %rdx, %rax\n"                         \
            "movq (%rsp), %rbp\n ldmxcsr 8(%rsp)\n fldcw 12(%rsp)\n addq $16, %rsp\n"                                  \
            "popq %rbx\n popq %r12\n popq %r13\n popq %r14\n popq %r15\n ret\n")
#else
#error "clotweb.Stacks.Small works on arm64 and x86-64. Provide clotweb.Stacks.Threads elsewhere"
#endif
SWITCH("clot_stack_enter");
SWITCH("clot_stack_park");
SWITCH("clot_stack_leave");
#if defined(__ELF__)
__asm__(".section .note.GNU-stack,\"\",%progbits\n.text\n");
#endif
