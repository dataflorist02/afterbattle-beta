//! The blade of a year (spec 38, stage 7): the weeks of a calendar year as the zones of a Damast
//! pattern, and the numbers under it. Read only, from battles the database already has; a week
//! and a year are the player's local ones. A battle's result is the one of its session's plate
//! (`src/features/damast/stats.ts`): against the last 100 battles before that session.

use std::collections::{BTreeMap, HashMap};

use chrono::{DateTime, Datelike, NaiveDate, TimeZone};
use serde::Serialize;

use crate::{
    baseline::{reference_candidates, reference_from},
    damast::battle_wn8,
    error::AppError,
    expected_values::LoadedExpectedSnapshot,
    models::{BattleOutcome, DamastReference, stats_eligibility},
    storage::Database,
    totals::{BattleTotals, RecentTank, most_played, totals},
    weekly::week_start,
};

/// A year has a blade from this many ended sessions.
pub(crate) const MIN_YEAR_SESSIONS: usize = 10;
/// The halves of a year are compared from this many battles in each.
pub(crate) const MIN_HALF_BATTLES: usize = 10;
/// The weights and the threshold of a battle's result, as in `stats.ts` (a test there reads them).
pub(crate) const WN8_WEIGHT: f64 = 0.6;
pub(crate) const DAMAGE_WEIGHT: f64 = 0.4;
pub(crate) const MIN_TIER_BATTLES: usize = 10;

/// A week with battles.
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct BladeWeek {
    /// The place in the year, from 0; a week starts on Monday, the first one on 1 January.
    pub week: usize,
    /// Its first day in this year, local midnight.
    pub starts_at: i64,
    /// Every stored battle, as in History.
    pub battles: usize,
    /// The battles the averages are made of, and how many of them were won.
    pub counted_battles: usize,
    pub wins: usize,
    /// The mean result against the own average; 1 is "as usual".
    pub result: Option<f64>,
    /// The mean damage against the own average on the tier.
    pub damage_ratio: Option<f64>,
    pub tier: Option<f64>,
    pub average_damage: Option<f64>,
}

#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct BladeBest {
    pub battle_time: i64,
    pub damage: i64,
}

#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct YearBlade {
    pub year: i32,
    /// The weeks of the whole year, and those that have begun: the rest is raw steel.
    pub year_weeks: usize,
    pub begun_weeks: usize,
    pub weeks: Vec<BladeWeek>,
    /// Battles in each month.
    pub months: [usize; 12],
    pub totals: BattleTotals,
    pub last_battle_at: Option<i64>,
    /// How long the player's tanks lived in all battles of the year, in seconds.
    pub life_seconds: Option<i64>,
    /// The highest damage; of equal ones the first.
    pub best: Option<BladeBest>,
    pub most_played: Option<RecentTank>,
    /// The average damage from July against the one before, in percent.
    pub second_half: Option<f64>,
}

fn local_date<Tz: TimeZone>(at: i64, zone: &Tz) -> NaiveDate {
    DateTime::from_timestamp_millis(at)
        .unwrap_or_default()
        .with_timezone(zone)
        .date_naive()
}

/// The first moment of a local day (a clock change at midnight: its first valid hour).
fn day_start<Tz: TimeZone>(day: NaiveDate, zone: &Tz) -> i64 {
    (0..24)
        .find_map(|hour| {
            zone.from_local_datetime(&day.and_hms_opt(hour, 0, 0)?)
                .earliest()
        })
        .map_or(0, |value| value.timestamp_millis())
}

/// The years with a blade, the newest first.
pub(crate) fn blade_years<Tz: TimeZone>(
    database: &Database,
    zone: &Tz,
) -> Result<Vec<i32>, AppError> {
    let mut sessions = BTreeMap::<i32, usize>::new();
    for session in database.ended_sessions_page(None, i64::MAX as usize)? {
        *sessions
            .entry(local_date(session.started_at, zone).year())
            .or_default() += 1;
    }
    Ok(sessions
        .into_iter()
        .rev()
        .filter(|&(_, count)| count >= MIN_YEAR_SESSIONS)
        .map(|(year, _)| year)
        .collect())
}

/// The week of a day in its year, from 0: weeks start on Mondays, the first one on 1 January.
fn week_of(day: NaiveDate) -> usize {
    let first = day.with_ordinal(1).unwrap_or(day);
    (day.ordinal0() + first.weekday().num_days_from_monday()) as usize / 7
}

/// A battle against the player's own averages: its result and its damage on the tier. None
/// without an average to compare with, as on a plate (`damastStats`).
fn result_of(
    damage: Option<i64>,
    wn8: Option<f64>,
    tier: Option<u8>,
    reference: &DamastReference,
) -> Option<(f64, Option<f64>)> {
    let positive = |value: &f64| value.is_finite() && *value > 0.0;
    let own_damage = reference
        .tiers
        .iter()
        .find(|own| Some(own.tier) == tier && own.battles >= MIN_TIER_BATTLES)
        .map(|own| own.average_damage)
        .filter(positive)
        .or(reference.average_damage.filter(positive));
    let damage_ratio = damage
        .zip(own_damage)
        .map(|(value, own)| value as f64 / own);
    let wn8_ratio = wn8
        .zip(reference.wn8.filter(positive))
        .map(|(value, own)| value / own);
    let result = match (wn8_ratio, damage_ratio) {
        (Some(wn8), Some(damage)) => WN8_WEIGHT * wn8 + DAMAGE_WEIGHT * damage,
        (Some(only), None) | (None, Some(only)) => only,
        (None, None) => return None,
    };
    Some((result, damage_ratio))
}

fn mean(values: impl Iterator<Item = f64>) -> Option<f64> {
    let (sum, count) = values.fold((0.0, 0_usize), |(sum, count), value| {
        (sum + value, count + 1)
    });
    (count > 0).then(|| sum / count as f64)
}

/// The change from the first half of the year to the second, in percent.
fn half_change(first: &[i64], second: &[i64]) -> Option<f64> {
    let average = |half: &[i64]| {
        (half.len() >= MIN_HALF_BATTLES)
            .then(|| half.iter().sum::<i64>() as f64 / half.len() as f64)
            .filter(|value| *value > 0.0)
    };
    let (before, after) = average(first).zip(average(second))?;
    Some((after - before) / before * 100.0)
}

/// What a week adds up from.
#[derive(Default)]
struct WeekSum {
    starts_at: i64,
    battles: usize,
    wins: usize,
    counted: usize,
    results: Vec<(f64, Option<f64>)>,
    tiers: Vec<u8>,
    damage: Vec<i64>,
}

pub(crate) fn year_blade<Tz: TimeZone>(
    database: &Database,
    year: i32,
    now: i64,
    tiers: &HashMap<i64, u8>,
    expected: Option<&LoadedExpectedSnapshot>,
    zone: &Tz,
) -> Result<YearBlade, AppError> {
    let first_day = NaiveDate::from_ymd_opt(year, 1, 1).ok_or(AppError::InvalidApiResponse)?;
    let last_day = NaiveDate::from_ymd_opt(year, 12, 31).ok_or(AppError::InvalidApiResponse)?;
    let today = local_date(now, zone);
    let year_weeks = week_of(last_day) + 1;
    let begun_weeks = if today < first_day {
        0
    } else {
        week_of(today.min(last_day)) + 1
    };

    // The newest first.
    let history = database.all_history_battles()?;
    let mut started = HashMap::<&str, i64>::new();
    for battle in &history {
        if let Some(id) = battle.session_id.as_deref() {
            // The oldest battle of the session is the last one here.
            started.insert(id, battle.battle_time);
        }
    }
    let year_battles = history
        .iter()
        .filter(|battle| local_date(battle.battle_time, zone).year() == year)
        .cloned()
        .collect::<Vec<_>>();

    let mut references = HashMap::<&str, DamastReference>::new();
    let mut weeks = BTreeMap::<usize, WeekSum>::new();
    let mut months = [0; 12];
    let (mut first_half, mut second_half) = (Vec::new(), Vec::new());
    let mut best = None::<BladeBest>;
    // The oldest first, so the first of equal battles stays the best one.
    for battle in year_battles.iter().rev() {
        let day = local_date(battle.battle_time, zone);
        months[day.month0() as usize] += 1;
        let week = weeks.entry(week_of(day)).or_insert_with(|| WeekSum {
            // The week of New Year's Day starts in this year, not on its Monday in the last one.
            starts_at: week_start(battle.battle_time, zone).max(day_start(first_day, zone)),
            ..WeekSum::default()
        });
        week.battles += 1;
        if !stats_eligibility(battle) {
            continue;
        }
        week.counted += 1;
        week.wins += usize::from(battle.outcome == BattleOutcome::Victory);
        let tier = battle.wg_tank_id.and_then(|id| tiers.get(&id).copied());
        week.tiers.extend(tier);
        if let Some(damage) = battle.damage {
            week.damage.push(damage);
            if day.month() < 7 {
                first_half.push(damage);
            } else {
                second_half.push(damage);
            }
            if best.as_ref().is_none_or(|best| damage > best.damage) {
                best = Some(BladeBest {
                    battle_time: battle.battle_time,
                    damage,
                });
            }
        }
        // A battle outside sessions is compared as a session of its own.
        let session = battle.session_id.as_deref();
        let reference = references
            .entry(session.unwrap_or(&battle.arena_id))
            .or_insert_with(|| {
                let cutoff = session
                    .and_then(|id| started.get(id).copied())
                    .unwrap_or(battle.battle_time);
                let earlier = history.iter().filter(|other| {
                    other.battle_time < cutoff
                        && (session.is_none() || other.session_id.as_deref() != session)
                });
                reference_from(&reference_candidates(earlier), cutoff, tiers, expected)
            });
        week.results.extend(result_of(
            battle.damage,
            battle_wn8(battle, expected),
            tier,
            reference,
        ));
    }

    Ok(YearBlade {
        year,
        year_weeks,
        begun_weeks,
        weeks: weeks
            .into_iter()
            .map(|(week, sum)| BladeWeek {
                week,
                starts_at: sum.starts_at,
                battles: sum.battles,
                counted_battles: sum.counted,
                wins: sum.wins,
                result: mean(sum.results.iter().map(|(result, _)| *result)),
                damage_ratio: mean(sum.results.iter().filter_map(|(_, damage)| *damage)),
                tier: mean(sum.tiers.iter().map(|tier| f64::from(*tier))),
                average_damage: mean(sum.damage.iter().map(|damage| *damage as f64)),
            })
            .collect(),
        months,
        totals: totals(&year_battles, expected),
        last_battle_at: year_battles.first().map(|battle| battle.battle_time),
        life_seconds: database.life_seconds(
            day_start(first_day, zone),
            last_day
                .succ_opt()
                .map_or(i64::MAX, |next| day_start(next, zone)),
        )?,
        best,
        most_played: most_played(&year_battles).into_iter().next(),
        second_half: half_change(&first_half, &second_half),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{
        damast::damast_session, models::DamastTierDamage, storage::tests::full_replay_battle,
    };
    use chrono::FixedOffset;
    use tempfile::{TempDir, tempdir};

    const HOUR: i64 = 60 * 60_000;

    fn zone() -> FixedOffset {
        FixedOffset::east_opt(3_600).unwrap()
    }

    /// A moment in local time (UTC+1).
    fn at(year: i32, month: u32, day: u32, hour: u32, minute: u32) -> i64 {
        zone()
            .with_ymd_and_hms(year, month, day, hour, minute, 0)
            .unwrap()
            .timestamp_millis()
    }

    fn day(year: i32, month: u32, day: u32) -> NaiveDate {
        NaiveDate::from_ymd_opt(year, month, day).unwrap()
    }

    fn database() -> (TempDir, Database) {
        let temp = tempdir().unwrap();
        let database = Database::initialize(temp.path().join("blade.sqlite3")).unwrap();
        (temp, database)
    }

    /// Inserted in the order of time, a battle an hour or more after the last one opens a session.
    fn play(database: &Database, id: &str, time: i64, vehicle: i64, damage: i64, win: bool) {
        let mut value = full_replay_battle(id);
        value.battle_time = time;
        value.battle_time_source = Some("metadata".to_owned());
        value.wg_tank_id = Some(vehicle);
        value.vehicle_key = format!("synth-v{vehicle}");
        value.tank_name = Some(format!("Synth {vehicle}"));
        value.damage = Some(damage);
        value.outcome = if win {
            BattleOutcome::Victory
        } else {
            BattleOutcome::Defeat
        };
        database.insert_battle(&mut value, true).unwrap();
    }

    fn blade(database: &Database, year: i32, now: i64) -> YearBlade {
        let tiers = HashMap::from([(1, 10), (2, 8)]);
        year_blade(database, year, now, &tiers, None, &zone()).unwrap()
    }

    fn reference(
        wn8: Option<f64>,
        damage: Option<f64>,
        tiers: &[(u8, usize, f64)],
    ) -> DamastReference {
        DamastReference {
            cutoff: 0,
            wn8,
            wn8_battles: 100,
            average_damage: damage,
            damage_battles: 100,
            tiers: tiers
                .iter()
                .map(|&(tier, battles, average_damage)| DamastTierDamage {
                    tier,
                    battles,
                    average_damage,
                })
                .collect(),
        }
    }

    #[test]
    fn weeks_start_on_mondays_and_the_first_one_on_new_years_day() {
        // 1 January 2026 is a Thursday, 5 January a Monday, 31 December a Thursday.
        assert_eq!(week_of(day(2026, 1, 1)), 0);
        assert_eq!(week_of(day(2026, 1, 4)), 0);
        assert_eq!(week_of(day(2026, 1, 5)), 1);
        assert_eq!(week_of(day(2026, 1, 11)), 1);
        assert_eq!(week_of(day(2026, 12, 27)), 51);
        assert_eq!(week_of(day(2026, 12, 31)), 52);
        // 1 January 2024 is a Monday.
        assert_eq!(week_of(day(2024, 1, 7)), 0);
        assert_eq!(week_of(day(2024, 1, 8)), 1);
        assert_eq!(week_of(day(2024, 12, 31)), 52);
        // A leap year from a Sunday has 54.
        assert_eq!(week_of(day(2012, 1, 1)), 0);
        assert_eq!(week_of(day(2012, 12, 31)), 53);
    }

    #[test]
    fn a_battle_is_compared_with_the_own_averages_as_on_a_plate() {
        let own = reference(
            Some(2_000.0),
            Some(1_500.0),
            &[(10, 10, 3_000.0), (8, 9, 1_000.0)],
        );
        // 0.6 × 1.5 + 0.4 × 2 on tier X; fewer than ten battles on tier VIII: all tiers.
        let close = |got: Option<(f64, Option<f64>)>, result: f64, ratio: Option<f64>| {
            let (value, damage) = got.expect("a result");
            assert!((value - result).abs() < 1e-9, "{value} != {result}");
            assert_eq!(damage, ratio);
        };
        close(
            result_of(Some(6_000), Some(3_000.0), Some(10), &own),
            1.7,
            Some(2.0),
        );
        close(
            result_of(Some(3_000), Some(2_000.0), Some(8), &own),
            1.4,
            Some(2.0),
        );
        close(
            result_of(Some(3_000), Some(2_000.0), None, &own),
            1.4,
            Some(2.0),
        );
        close(result_of(Some(3_000), None, Some(10), &own), 1.0, Some(1.0));
        close(result_of(None, Some(1_000.0), Some(10), &own), 0.5, None);
        assert_eq!(result_of(None, None, Some(10), &own), None);
        // Nothing to compare with: the first session ever.
        assert_eq!(
            result_of(
                Some(3_000),
                Some(2_000.0),
                Some(10),
                &reference(None, None, &[])
            ),
            None
        );
        assert_eq!(
            result_of(
                Some(3_000),
                None,
                None,
                &reference(Some(0.0), Some(0.0), &[])
            ),
            None
        );
    }

    #[test]
    fn halves_are_compared_from_ten_battles_in_each() {
        assert_eq!(half_change(&[1_000; 10], &[1_100; 10]), Some(10.0));
        assert_eq!(half_change(&[2_000; 12], &[1_000; 30]), Some(-50.0));
        assert_eq!(half_change(&[1_000; 9], &[1_100; 10]), None);
        assert_eq!(half_change(&[1_000; 10], &[1_100; 9]), None);
        assert_eq!(half_change(&[0; 10], &[1_100; 10]), None);
    }

    #[test]
    fn a_year_has_a_blade_from_ten_ended_sessions() {
        let (_temp, database) = database();
        for (year, sessions) in [(2024, 10), (2025, 9), (2026, 11)] {
            for index in 0..sessions {
                play(
                    &database,
                    &format!("{year}-{index}"),
                    at(year, 3, 1 + index, 20, 0),
                    1,
                    1_000,
                    true,
                );
            }
        }
        assert_eq!(blade_years(&database, &zone()).unwrap(), [2026, 2024]);
    }

    #[test]
    fn the_running_session_and_the_local_new_year_decide_the_year_of_a_session() {
        let (_temp, database) = database();
        for index in 0..9 {
            play(
                &database,
                &format!("a-{index}"),
                at(2025, 11, 1 + index, 20, 0),
                1,
                1_000,
                true,
            );
        }
        // 00:30 local time on 1 January 2026 is still 2025 in UTC; the tenth session of 2025 is
        // the one of 23:30 on New Year's Eve only when the zone is asked.
        play(&database, "late", at(2025, 12, 30, 23, 30), 1, 1_000, true);
        for index in 0..9 {
            play(
                &database,
                &format!("b-{index}"),
                at(2026, 1, 1 + index, 0, 30),
                1,
                1_000,
                true,
            );
        }
        assert_eq!(blade_years(&database, &zone()).unwrap(), [2025]);
        // The tenth of 2026 is still running until the eleventh begins.
        play(&database, "tenth", at(2026, 2, 1, 20, 0), 1, 1_000, true);
        assert_eq!(blade_years(&database, &zone()).unwrap(), [2025]);
        play(&database, "eleventh", at(2026, 2, 2, 20, 0), 1, 1_000, true);
        assert_eq!(blade_years(&database, &zone()).unwrap(), [2026, 2025]);
    }

    #[test]
    fn a_blade_holds_the_weeks_and_the_months_of_its_local_year() {
        let (_temp, database) = database();
        play(
            &database,
            "before",
            at(2025, 12, 31, 23, 50),
            1,
            9_000,
            true,
        );
        play(&database, "first", at(2026, 1, 1, 0, 10), 1, 1_000, true);
        play(&database, "second", at(2026, 1, 4, 23, 0), 2, 2_000, false);
        play(&database, "third", at(2026, 1, 5, 0, 30), 1, 3_000, true);
        play(&database, "march", at(2026, 3, 10, 20, 0), 1, 3_000, true);
        let got = blade(&database, 2026, at(2026, 3, 12, 12, 0));
        assert_eq!((got.year, got.year_weeks, got.begun_weeks), (2026, 53, 11));
        let weeks = got
            .weeks
            .iter()
            .map(|week| {
                (
                    week.week,
                    week.starts_at,
                    week.battles,
                    week.wins,
                    week.tier,
                    week.average_damage,
                )
            })
            .collect::<Vec<_>>();
        assert_eq!(
            weeks,
            [
                (0, at(2026, 1, 1, 0, 0), 2, 1, Some(9.0), Some(1_500.0)),
                (1, at(2026, 1, 5, 0, 0), 1, 1, Some(10.0), Some(3_000.0)),
                (10, at(2026, 3, 9, 0, 0), 1, 1, Some(10.0), Some(3_000.0)),
            ]
        );
        assert_eq!(got.months, [3, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
        assert_eq!(got.totals.battles, 4);
        assert_eq!(got.totals.average_damage, Some(2_250.0));
        assert_eq!(got.last_battle_at, Some(at(2026, 3, 10, 20, 0)));
        // Of equal ones the first.
        assert_eq!(
            got.best,
            Some(BladeBest {
                battle_time: at(2026, 1, 5, 0, 30),
                damage: 3_000
            })
        );
        let tank = got.most_played.unwrap();
        assert_eq!((tank.vehicle_id, tank.battles), (1, 3));
        // The older year is whole, whatever the day is now.
        let old = blade(&database, 2025, at(2026, 3, 12, 12, 0));
        assert_eq!((old.year_weeks, old.begun_weeks), (53, 53));
        assert_eq!(old.weeks.len(), 1);
        assert_eq!(old.weeks[0].week, 52);
        assert_eq!(old.months[11], 1);
    }

    #[test]
    fn blades_of_ten_fifty_two_and_fifty_three_weeks() {
        for weeks in [10_i64, 52, 53] {
            let (_temp, database) = database();
            for week in 0..weeks {
                // Thursdays from 1 January: one in each of the 53 weeks of 2026.
                let time = at(2026, 1, 1, 20, 0) + week * 7 * 24 * HOUR;
                play(
                    &database,
                    &format!("w-{week:02}"),
                    time,
                    1,
                    1_000 + week,
                    week % 2 == 0,
                );
            }
            let got = blade(&database, 2026, at(2026, 12, 31, 23, 0));
            assert_eq!(got.weeks.len(), weeks as usize);
            assert_eq!(got.weeks.last().unwrap().week, weeks as usize - 1);
            assert_eq!((got.year_weeks, got.begun_weeks), (53, 53));
        }
    }

    #[test]
    fn a_weeks_result_is_the_mean_of_its_battles_on_their_plates() {
        let (_temp, database) = database();
        for index in 0..120_i64 {
            let vehicle = 1 + index % 2;
            play(
                &database,
                &format!("h-{index:03}"),
                at(2025, 12, 1, 12, 0) + index * 60_000,
                vehicle,
                1_000 + index * 10,
                true,
            );
        }
        // Two sessions of one week; the second one is compared with the first one's battles too.
        for (id, hour, vehicle, damage) in [
            ("s1", 0, 1, 3_000),
            ("s2", 0, 2, 900),
            ("s3", 48, 1, 2_000),
            ("s4", 48, 2, 2_500),
        ] {
            let minute = i64::from(id == "s2" || id == "s4") * 60_000;
            play(
                &database,
                id,
                at(2026, 1, 6, 18, 0) + hour * HOUR + minute,
                vehicle,
                damage,
                false,
            );
        }
        let tiers = HashMap::from([(1, 10), (2, 8)]);
        let got = blade(&database, 2026, at(2026, 1, 20, 0, 0));
        assert_eq!(got.weeks.len(), 1);
        // The same numbers by the way of the plates.
        let mut results = Vec::new();
        let mut ids = database
            .all_history_battles()
            .unwrap()
            .into_iter()
            .filter(|battle| battle.arena_id.starts_with('s'))
            .filter_map(|battle| battle.session_id)
            .collect::<Vec<_>>();
        ids.sort();
        ids.dedup();
        assert_eq!(ids.len(), 2);
        for id in ids {
            let session = database.session(&id).unwrap();
            let plate = damast_session(&database, session, &tiers, None).unwrap();
            assert_eq!(plate.reference.damage_battles, 100);
            for item in &plate.battles {
                let own = plate
                    .reference
                    .tiers
                    .iter()
                    .find(|tier| Some(tier.tier) == item.tier)
                    .unwrap();
                assert!(own.battles >= MIN_TIER_BATTLES);
                results.push(item.damage.unwrap() as f64 / own.average_damage);
            }
        }
        let mean = results.iter().sum::<f64>() / 4.0;
        let week = &got.weeks[0];
        assert!((week.result.unwrap() - mean).abs() < 1e-9);
        assert!((week.damage_ratio.unwrap() - mean).abs() < 1e-9);
        assert_eq!((week.counted_battles, week.wins), (4, 0));
    }

    #[test]
    fn the_first_battles_ever_have_no_result_and_a_training_battle_counts_for_nothing() {
        let (_temp, database) = database();
        play(&database, "one", at(2026, 5, 4, 20, 0), 1, 1_000, true);
        let mut training = full_replay_battle("training");
        training.battle_time = at(2026, 5, 4, 20, 5);
        training.battle_time_source = Some("metadata".to_owned());
        training.damage = Some(9_000);
        training.wg_tank_id = Some(1);
        training.battle_type = Some("training".to_owned());
        training.battle_pace.battle_type_raw = Some(2);
        training.battle_pace.bonus_type_raw = Some(2);
        database.insert_battle(&mut training, true).unwrap();
        let got = blade(&database, 2026, at(2026, 5, 5, 0, 0));
        let week = &got.weeks[0];
        assert_eq!((week.battles, week.counted_battles), (2, 1));
        assert_eq!((week.result, week.damage_ratio), (None, None));
        assert_eq!(week.average_damage, Some(1_000.0));
        assert_eq!(got.best.unwrap().damage, 1_000);
        assert_eq!(got.second_half, None);
    }

    #[test]
    fn the_second_half_starts_in_july_local_time() {
        let (_temp, database) = database();
        for index in 0..10_i64 {
            play(
                &database,
                &format!("a-{index}"),
                at(2026, 6, 30, 22, 0) + index * 60_000,
                1,
                1_000,
                true,
            );
        }
        for index in 0..10_i64 {
            play(
                &database,
                &format!("b-{index}"),
                at(2026, 7, 1, 0, 5) + index * 60_000,
                1,
                1_200,
                true,
            );
        }
        let got = blade(&database, 2026, at(2026, 7, 2, 0, 0));
        assert_eq!(got.second_half, Some(20.0));
        assert_eq!((got.months[5], got.months[6]), (10, 10));
    }

    #[test]
    fn the_time_in_battles_adds_up_only_this_year() {
        let (temp, database) = database();
        play(&database, "before", at(2025, 12, 31, 23, 0), 1, 1_000, true);
        play(&database, "first", at(2026, 1, 1, 0, 0), 1, 1_000, true);
        play(&database, "last", at(2026, 12, 31, 23, 59), 1, 1_000, true);
        play(&database, "after", at(2027, 1, 1, 0, 0), 1, 1_000, true);
        let connection = rusqlite::Connection::open(temp.path().join("blade.sqlite3")).unwrap();
        for (id, seconds) in [
            ("before", 1),
            ("first", 20),
            ("last", 300),
            ("after", 4_000),
        ] {
            connection
                .execute(
                    "UPDATE battles SET life_time_seconds=?2 WHERE arena_id=?1",
                    rusqlite::params![id, seconds],
                )
                .unwrap();
        }
        assert_eq!(
            blade(&database, 2026, at(2027, 1, 1, 0, 0)).life_seconds,
            Some(320)
        );
    }

    #[test]
    fn a_year_without_battles_is_raw_steel() {
        let (_temp, database) = database();
        let got = blade(&database, 2026, at(2026, 1, 1, 0, 0));
        assert_eq!((got.year_weeks, got.begun_weeks), (53, 1));
        assert!(got.weeks.is_empty());
        assert_eq!(
            (got.best, got.most_played, got.life_seconds),
            (None, None, None)
        );
    }
}
