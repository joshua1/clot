// Starts `clot lsp` and lets VS Code talk to it. What the editor knows about Clot is all in there.
import { execFile } from 'node:child_process'
import { accessSync, constants, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, join } from 'node:path'
import * as vscode from 'vscode'
import { LanguageClient, RevealOutputChannelOn, State } from 'vscode-languageclient/node'

let client: LanguageClient | undefined
// Starting and stopping take a while, so each waits for the one before.
let last: Promise<void> = Promise.resolve()

export function activate(context: vscode.ExtensionContext) {
  context.subscriptions.push(
    vscode.commands.registerCommand('clot.restart', restart),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('clot.path')) restart()
    }),
  )
  return restart()
}
export function deactivate() {
  return after(stop)
}

const restart = () => after(async () => { await stop(); await start() })
function after(step: () => Promise<void>) {
  last = last.then(step, step)
  return last
}

async function start() {
  const chosen = vscode.workspace.getConfiguration('clot').get<string>('path', '').trim()
  const command = chosen ? chosen.replace(/^~(?=\/)/, homedir()) : on_path('clot')
  if (!command || !runs(command)) {
    say(chosen ? `There is no command at \`${chosen}\`, where the setting \`clot.path\` says \`clot\` is.` : 'I can\'t find the `clot` command. Put it on your `PATH`, or say where it is in the setting `clot.path`. Until then, only highlighting works.')
    return
  }
  if (!await is_server(command)) {
    say(`\`${command}\` can't work with an editor. It may be from before \`clot lsp\`: build it again with \`scripts/dev.sh\`, then run "Clot: Restart Language Server".`)
    return
  }
  const changes = vscode.workspace.createFileSystemWatcher('**/{*.clot,*.ftl,package.blood,icons.json}')
  const started = new LanguageClient('clot', 'Clot', { command, args: ['lsp'] }, {
    documentSelector: [{ scheme: 'file', language: 'clot' }, { scheme: 'untitled', language: 'clot' }],
    synchronize: { fileEvents: changes },
    revealOutputChannelOn: RevealOutputChannelOn.Never,
    initializationFailedHandler: () => false,
  })
  started.onDidChangeState(({ newState }) => { if (newState === State.Stopped) changes.dispose() })
  client = started
  // It tells what went wrong by itself.
  await started.start().catch(() => { client = undefined })
}
async function stop() {
  const running = client
  client = undefined
  await running?.dispose()
}

async function say(message: string) {
  if (await vscode.window.showWarningMessage(`Clot: ${message}`, 'Open Settings')) {
    await vscode.commands.executeCommand('workbench.action.openSettings', 'clot.path')
  }
}

/** Without input a server ends and says nothing. A `clot` that doesn't know `clot lsp` prints how it's used. */
function is_server(command: string) {
  return new Promise<boolean>((done) => {
    const asked = execFile(command, ['lsp'], { timeout: 5000 }, (error, output) => done(output === '' && !error?.killed && typeof error?.code !== 'string'))
    asked.stdin?.on('error', () => {})
    asked.stdin?.end()
  })
}
function on_path(name: string) {
  const names = process.platform === 'win32' ? [`${name}.exe`] : [name]
  return (process.env.PATH ?? '').split(delimiter).flatMap((folder) => names.map((n) => join(folder, n))).find(runs)
}
function runs(path: string) {
  try {
    accessSync(path, constants.X_OK)
    return statSync(path).isFile()
  } catch {
    return false
  }
}
