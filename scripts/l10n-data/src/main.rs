//! Prints the locale data as JSON. Run it through `scripts/l10n_tables.py`.
use icu_provider::IterableDataProvider;
use icu_provider::prelude::*;
use std::collections::BTreeSet;
struct D;
struct N;
struct C;
const _: () = {
    use icu_datetime_data::*;
    pub mod icu {
        pub use icu_datetime as datetime;
    }
    make_provider!(D);
    impl_datetime_patterns_date_gregorian_v1!(D, ITER);
    impl_datetime_patterns_date_buddhist_v1!(D, ITER);
    impl_datetime_patterns_date_persian_v1!(D, ITER);
    impl_datetime_patterns_time_v1!(D, ITER);
    impl_datetime_patterns_glue_v1!(D, ITER);
    impl_datetime_names_dayperiod_v1!(D, ITER);
    impl_datetime_names_weekday_v1!(D, ITER);
    impl_datetime_names_month_gregorian_v1!(D, ITER);
    impl_datetime_names_month_buddhist_v1!(D, ITER);
    impl_datetime_names_month_persian_v1!(D, ITER);
    impl_datetime_names_year_gregorian_v1!(D, ITER);
    impl_datetime_names_year_buddhist_v1!(D, ITER);
    impl_datetime_names_year_persian_v1!(D, ITER);
};
const _: () = {
    use icu_decimal_data::*;
    pub mod icu {
        pub use icu_decimal as decimal;
    }
    make_provider!(N);
    impl_decimal_symbols_v1!(N, ITER);
    impl_decimal_digits_v1!(N, ITER);
};
const _: () = {
    use icu_calendar_data::*;
    pub mod icu {
        pub use icu_calendar as calendar;
    }
    make_provider!(C);
    impl_calendar_preferred_v1!(C, ITER);
};

struct P;
const _: () = {
    use icu_plurals_data::*;
    pub mod icu {
        pub use icu_plurals as plurals;
    }
    make_provider!(P);
    impl_plurals_cardinal_v1!(P, ITER);
    impl_plurals_ordinal_v1!(P, ITER);
};
/// The plural rules per language, in CLDR's own notation.
fn plurals<M>() -> Value
where
    M: DataMarker<DataStruct = icu_plurals::provider::PluralRulesData<'static>>,
    P: IterableDataProvider<M>,
{
    let mut o = Map::new();
    for id in IterableDataProvider::<M>::iter_ids(&P).unwrap() {
        let rules: DataResponse<M> = DataProvider::<M>::load(
            &P,
            DataRequest {
                id: id.as_borrowed(),
                metadata: Default::default(),
            },
        )
        .unwrap();
        o.insert(
            id.locale.to_string(),
            serde_json::to_value(rules.payload.get()).unwrap(),
        );
    }
    Value::Object(o)
}
fn ids<M: DataMarker, P: IterableDataProvider<M>>(p: &P, all: &mut BTreeSet<String>) {
    all.extend(p.iter_ids().unwrap().iter().map(|i| i.locale.to_string()));
}
use icu_datetime::{
    DateTimeFormatter, DateTimeFormatterPreferences,
    fieldsets::{
        builder::{DateFields, FieldSetBuilder},
        enums::CompositeDateTimeFieldSet,
    },
    input::{Date, DateTime, Time},
    options::{Length, TimePrecision},
};
use serde_json::{Map, Value, json};
fn formatter(
    tag: &str,
    date: Option<(Length, DateFields)>,
    time: Option<TimePrecision>,
) -> DateTimeFormatter<CompositeDateTimeFieldSet> {
    let locale: icu_locale_core::Locale = tag.parse().unwrap();
    let mut b = FieldSetBuilder::new();
    b.length = Some(date.map(|d| d.0).unwrap_or(Length::Medium));
    b.date_fields = date.map(|d| d.1);
    b.time_precision = time;
    DateTimeFormatter::try_new(
        DateTimeFormatterPreferences::from(&locale),
        b.build_composite_datetime().unwrap(),
    )
    .unwrap()
}
/// Collects each part of a formatted date: "July" is the month, "PM" the day period.
struct Parts {
    out: String,
    parts: Vec<(String, writeable::Part)>,
}
impl std::fmt::Write for Parts {
    fn write_str(&mut self, s: &str) -> std::fmt::Result {
        self.out.push_str(s);
        Ok(())
    }
}
impl writeable::PartsWrite for Parts {
    type SubPartsWrite = Self;
    fn with_part(
        &mut self,
        part: writeable::Part,
        mut f: impl FnMut(&mut Self) -> std::fmt::Result,
    ) -> std::fmt::Result {
        let at = self.out.len();
        f(self)?;
        self.parts.push((self.out[at..].to_string(), part));
        Ok(())
    }
}
fn parts(
    f: &DateTimeFormatter<CompositeDateTimeFieldSet>,
    d: &DateTime<icu_calendar::Iso>,
) -> Vec<(String, writeable::Part)> {
    use writeable::Writeable;
    let mut p = Parts {
        out: String::new(),
        parts: vec![],
    };
    f.format(d).write_to_parts(&mut p).unwrap();
    p.parts
}
/// What ICU knows about language tags: aliases, likely parts, parents, directions.
fn tags() -> Value {
    use icu_locale::provider::*;
    let mut o = Map::new();
    let a: DataResponse<LocaleAliasesV1> = Baked.load(Default::default()).unwrap();
    o.insert(
        "aliases".into(),
        serde_json::to_value(a.payload.get()).unwrap(),
    );
    let a: DataResponse<LocaleLikelySubtagsScriptRegionV1> =
        Baked.load(Default::default()).unwrap();
    o.insert("sr".into(), serde_json::to_value(a.payload.get()).unwrap());
    let a: DataResponse<LocaleLikelySubtagsExtendedV1> = Baked.load(Default::default()).unwrap();
    o.insert("ext".into(), serde_json::to_value(a.payload.get()).unwrap());
    let a: DataResponse<LocaleScriptDirectionV1> = Baked.load(Default::default()).unwrap();
    o.insert("dir".into(), serde_json::to_value(a.payload.get()).unwrap());
    use icu_locale_fallback::provider::{LocaleLikelySubtagsLanguageV1 as L, LocaleParentsV1 as P};
    let a: DataResponse<L> = icu_locale_fallback::provider::Baked
        .load(Default::default())
        .unwrap();
    o.insert("l".into(), serde_json::to_value(a.payload.get()).unwrap());
    let a: DataResponse<P> = icu_locale_fallback::provider::Baked
        .load(Default::default())
        .unwrap();
    o.insert(
        "parents".into(),
        serde_json::to_value(a.payload.get()).unwrap(),
    );
    Value::Object(o)
}
/// The locales ICU tries for `tag`, one after the other, ending with `und`.
fn chain(tag: &str) -> Vec<String> {
    use icu_locale::fallback::{LocaleFallbackConfig, LocaleFallbacker};
    let id: icu_locale_core::LanguageIdentifier = tag.parse().unwrap();
    let mut it = LocaleFallbacker::new()
        .for_config(LocaleFallbackConfig::default())
        .fallback_for((&id).into());
    let mut out = vec![it.get().to_string()];
    while !it.get().is_unknown() {
        it.step();
        out.push(it.get().to_string());
    }
    out
}
fn main() {
    use icu_datetime::parts;
    use icu_datetime::provider::{names::*, semantic_skeletons::*};
    let mut all = BTreeSet::new();
    ids::<DatetimePatternsDateGregorianV1, _>(&D, &mut all);
    ids::<DatetimePatternsDateBuddhistV1, _>(&D, &mut all);
    ids::<DatetimePatternsDatePersianV1, _>(&D, &mut all);
    ids::<DatetimePatternsTimeV1, _>(&D, &mut all);
    ids::<DatetimePatternsGlueV1, _>(&D, &mut all);
    ids::<DatetimeNamesDayperiodV1, _>(&D, &mut all);
    ids::<DatetimeNamesWeekdayV1, _>(&D, &mut all);
    ids::<DatetimeNamesMonthGregorianV1, _>(&D, &mut all);
    ids::<DatetimeNamesMonthBuddhistV1, _>(&D, &mut all);
    ids::<DatetimeNamesMonthPersianV1, _>(&D, &mut all);
    ids::<DatetimeNamesYearGregorianV1, _>(&D, &mut all);
    ids::<DatetimeNamesYearBuddhistV1, _>(&D, &mut all);
    ids::<DatetimeNamesYearPersianV1, _>(&D, &mut all);
    ids::<icu_decimal::provider::DecimalSymbolsV1, _>(&N, &mut all);
    let styles = [
        ("F", Length::Long, DateFields::YMDE),
        ("L", Length::Long, DateFields::YMD),
        ("M", Length::Medium, DateFields::YMD),
        ("S", Length::Short, DateFields::YMD),
    ];
    let precisions = [("m", TimePrecision::Minute), ("s", TimePrecision::Second)];
    let noon = Time::try_new(15, 4, 5, 0).unwrap();
    let mut o = Map::new();
    for loc in &all {
        let mut one = Map::new();
        for cal in ["gregory", "buddhist", "persian"] {
            let tag = format!("{loc}-u-ca-{cal}");
            let mut pats = Map::new();
            for (name, len, fields) in styles {
                // Which years look different: far apart samples, before and after the usual hundred years.
                let years: &[i32] = &[-500, 500, 1500, 1949, 1950, 2024, 2049, 2050, 2100, 9999];
                let f = formatter(&tag, Some((len, fields)), None);
                let v: Vec<String> = years
                    .iter()
                    .map(|y| {
                        f.format(&DateTime {
                            date: Date::try_new_iso(*y, 7, 5).unwrap(),
                            time: noon,
                        })
                        .pattern()
                        .to_string()
                    })
                    .collect();
                pats.insert(name.into(), json!(v));
                for (pn, p) in precisions {
                    let f = formatter(&tag, Some((len, fields)), Some(p));
                    let v: Vec<String> = [500, 1500, 2024]
                        .iter()
                        .map(|y| {
                            f.format(&DateTime {
                                date: Date::try_new_iso(*y, 7, 5).unwrap(),
                                time: noon,
                            })
                            .pattern()
                            .to_string()
                        })
                        .collect();
                    pats.insert(format!("{name}{pn}"), json!(v));
                }
            }
            for (pn, p) in precisions {
                let f = formatter(&tag, None, Some(p));
                pats.insert(
                    pn.into(),
                    json!(
                        f.format(&DateTime {
                            date: Date::try_new_iso(2024, 7, 5).unwrap(),
                            time: noon
                        })
                        .pattern()
                        .to_string()
                    ),
                );
            }
            // The names, taken from the text of each part.
            let mut names = Map::new();
            for (name, len, fields) in styles {
                let f = formatter(&tag, Some((len, fields)), None);
                let mut months = vec![];
                for i in 0..12 {
                    let d = if cal == "persian" {
                        Date::try_new_persian(1403, i + 1, 5)
                            .unwrap()
                            .to_calendar(icu_calendar::Iso)
                    } else {
                        Date::try_new_iso(2024, i + 1, 5).unwrap()
                    };
                    let p = parts(
                        &f,
                        &DateTime {
                            date: d,
                            time: noon,
                        },
                    );
                    months.push(
                        p.iter()
                            .find(|p| p.1 == parts::MONTH)
                            .map(|p| p.0.clone())
                            .unwrap_or_default(),
                    );
                }
                names.insert(format!("{name}month"), json!(months));
                let mut eras = vec![];
                for y in [-500, 500, 2024] {
                    let p = parts(
                        &f,
                        &DateTime {
                            date: Date::try_new_iso(y, 7, 5).unwrap(),
                            time: noon,
                        },
                    );
                    eras.push(
                        p.iter()
                            .find(|p| p.1 == parts::ERA)
                            .map(|p| p.0.clone())
                            .unwrap_or_default(),
                    );
                }
                names.insert(format!("{name}era"), json!(eras));
                if name == "F" {
                    let days: Vec<String> = (0..7)
                        .map(|i| {
                            let p = parts(
                                &f,
                                &DateTime {
                                    date: Date::try_new_iso(2024, 7, 1 + i).unwrap(),
                                    time: noon,
                                },
                            );
                            p.iter()
                                .find(|p| p.1 == parts::WEEKDAY)
                                .map(|p| p.0.clone())
                                .unwrap_or_default()
                        })
                        .collect();
                    names.insert("days".into(), json!(days));
                }
            }
            for (pn, p) in precisions {
                let f = formatter(&tag, None, Some(p));
                let v: Vec<String> = (0..24)
                    .map(|h| {
                        let p = parts(
                            &f,
                            &DateTime {
                                date: Date::try_new_iso(2024, 7, 5).unwrap(),
                                time: Time::try_new(h, 0, 0, 0).unwrap(),
                            },
                        );
                        p.iter()
                            .find(|p| p.1 == parts::DAY_PERIOD)
                            .map(|p| p.0.clone())
                            .unwrap_or_default()
                    })
                    .collect();
                names.insert(format!("{pn}period"), json!(v));
            }
            one.insert(
                cal.into(),
                json!({"pats": Value::Object(pats), "names": Value::Object(names)}),
            );
        }
        // Numbers.
        use icu_decimal::{DecimalFormatter, options::*};
        let id: icu_locale_core::Locale = loc.parse().unwrap();
        let f = DecimalFormatter::try_new((&id).into(), Default::default()).unwrap();
        let n = |s: &str| f.format(&s.parse().unwrap()).to_string();
        let mut opts = DecimalFormatterOptions::default();
        opts.grouping_strategy = Some(GroupingStrategy::Never);
        let g = DecimalFormatter::try_new((&id).into(), opts).unwrap();
        one.insert(
            "n".into(),
            json!([
                n("0123456789"),
                n("1234"),
                n("12345"),
                n("123456789012"),
                n("-1.5"),
                n("+1"),
                g.format(&"-1234567.25".parse().unwrap()).to_string()
            ]),
        );
        let kind = icu_calendar::AnyCalendarKind::try_new((&id).into()).unwrap();
        one.insert("chain".into(), json!(chain(loc)));
        one.insert("cal".into(), json!(format!("{kind:?}")));
        o.insert(loc.clone(), Value::Object(one));
    }
    println!(
        "{}",
        json!({"cardinal": plurals::<icu_plurals::provider::PluralsCardinalV1>(), "ordinal": plurals::<icu_plurals::provider::PluralsOrdinalV1>(), "tags": tags(), "locales": Value::Object(o)})
    );
}
