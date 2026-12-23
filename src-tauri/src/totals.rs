//! Totals for the heads of Overview and History (spec 38, stage 3): the last 100 counted battles
//! against the 100 before, and every battle a filter of History matches, with the day headers and
//! the choices of the map filter. Existing metrics only (`metrics`, WN8); read only, nothing is
//! stored.

use std::collections::{BTreeMap, BTreeSet};

use chrono::TimeZone;
use serde::Serialize;

use crate::{
    baseline::vehicle_average,
    error::AppError,
    expected_values::LoadedExpectedSnapshot,
    history::safe_identity_value,
    models::{Battle, BattleOutcome, stats_eligibility},
    session_wn8_presentation,
    storage::{Database, metrics},
};

/// Battles in each half of the comparison on Overview.
const RECENT_BATTLES: usize = 100;
/// The battles behind the numbers of a tank's head, and its temperature (spec 38, stage 5).
pub(crate) const FORM_BATTLES: usize = 20;
/// The bars of the chart on Tanks.
const CHART_BATTLES: usize = 60;
/// The most played tanks Overview names.
const RECENT_TANKS: usize = 3;

#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct BattleTotals {
    /// Every stored battle of the selection, as many as History lists.
    pub battles: usize,
    /// The battles the averages are made of (full random battles, D4).
    pub counted_battles: usize,
    /// Sessions with at least one counted battle.
    pub sessions: usize,
    pub first_battle_at: Option<i64>,
    pub win_rate: Option<f64>,
    pub average_damage: Option<f64>,
    pub average_assist: Option<f64>,
    pub wn8: Option<f64>,
}

#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RecentTank {
    pub vehicle_id: i64,
    pub vehicle_key: Option<String>,
    pub tank_name: Option<String>,
    pub battles: usize,
    pub average_damage: Option<f64>,
}

#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RecentTotals {
    pub current: BattleTotals,
    pub previous: BattleTotals,
    /// The most played tanks of the current battles, at most three.
    pub tanks: Vec<RecentTank>,
}

#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct DayTotals {
    /// The local calendar day, "2026-12-20".
    pub day: String,
    pub battles: usize,
    pub average_damage: Option<f64>,
}

#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct MapChoice {
    pub map_key: String,
    pub map_name: Option<String>,
}

#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct HistoryTotals {
    /// The battles since the asked time.
    pub totals: BattleTotals,
    /// The highest damage of all matching battles: the full length of a row's bar.
    pub highest_damage: Option<i64>,
    /// Every day with a matching battle, newest first.
    pub days: Vec<DayTotals>,
    /// Every map ever played, for the map filter.
    pub maps: Vec<MapChoice>,
}

/// The averages of one tank's last battles.
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct VehicleRecent {
    pub battles: usize,
    pub win_rate: Option<f64>,
    pub average_damage: Option<f64>,
    pub average_assist: Option<f64>,
    pub survival_rate: Option<f64>,
}

/// One bar of the chart on Tanks.
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct VehicleBattle {
    pub battle_id: String,
    pub battle_time: i64,
    pub map_name: Option<String>,
    pub outcome: BattleOutcome,
    pub damage: i64,
}

#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct VehicleForm {
    /// The last 20 counted battles, those of the running session too.
    pub recent: VehicleRecent,
    /// The player's own average on this tank: the last 100 counted battles before the running
    /// session.
    pub average_damage: Option<f64>,
    /// The battles behind `average_damage`.
    pub average_battles: usize,
    /// The last 60 counted battles, the oldest first.
    pub battles: Vec<VehicleBattle>,
}

pub(crate) fn totals(
    battles: &[Battle],
    expected: Option<&LoadedExpectedSnapshot>,
) -> BattleTotals {
    let averages = metrics(battles);
    let sessions = battles
        .iter()
        .filter(|battle| stats_eligibility(battle))
        .filter_map(|battle| battle.session_id.as_deref())
        .collect::<BTreeSet<_>>();
    BattleTotals {
        battles: averages.battles,
        counted_battles: averages.analyzed_battles,
        sessions: sessions.len(),
        first_battle_at: battles.iter().map(|battle| battle.battle_time).min(),
        win_rate: averages.win_rate,
        average_damage: averages.average_damage,
        average_assist: averages.average_assist,
        wn8: session_wn8_presentation(battles, expected).value,
    }
}

/// The most played tanks of `battles` (newest first); of equal ones the tank played last.
pub(crate) fn most_played(battles: &[Battle]) -> Vec<RecentTank> {
    let mut groups = Vec::<(i64, Vec<Battle>)>::new();
    for battle in battles {
        let Some(vehicle_id) = battle.wg_tank_id else {
            continue;
        };
        match groups.iter_mut().find(|(id, _)| *id == vehicle_id) {
            Some((_, group)) => group.push(battle.clone()),
            None => groups.push((vehicle_id, vec![battle.clone()])),
        }
    }
    // A stable sort keeps the tank played last first.
    groups.sort_by_key(|(_, group)| std::cmp::Reverse(group.len()));
    groups
        .into_iter()
        .take(RECENT_TANKS)
        .map(|(vehicle_id, group)| RecentTank {
            vehicle_id,
            vehicle_key: safe_identity_value(Some(&group[0].vehicle_key)),
            tank_name: safe_identity_value(group[0].tank_name.as_deref()),
            battles: group.len(),
            average_damage: metrics(&group).average_damage,
        })
        .collect()
}

pub(crate) fn recent_totals(
    database: &Database,
    expected: Option<&LoadedExpectedSnapshot>,
) -> Result<RecentTotals, AppError> {
    // The battles of the performance trends, newest first.
    let battles = database.performance_trend_battles(None, 2 * RECENT_BATTLES)?;
    let (current, previous) = battles.split_at(battles.len().min(RECENT_BATTLES));
    Ok(RecentTotals {
        current: totals(current, expected),
        previous: totals(previous, expected),
        tanks: most_played(current),
    })
}

/// Tanks (spec 38, stage 5): a tank's last battles against the player's own average on it.
/// `running` is the session that has not ended: its battles are in the last ones, never in the
/// average they are compared with.
pub(crate) fn vehicle_form(
    database: &Database,
    vehicle_id: i64,
    cutoff: i64,
    running: Option<&str>,
) -> Result<VehicleForm, AppError> {
    // The battles of the performance trends, newest first.
    let last = database.performance_trend_battles(Some(vehicle_id), CHART_BATTLES)?;
    let (average_damage, average_battles) = vehicle_average(database, vehicle_id, cutoff, running)?;
    let recent = metrics(&last[..last.len().min(FORM_BATTLES)]);
    Ok(VehicleForm {
        recent: VehicleRecent {
            battles: recent.analyzed_battles,
            win_rate: recent.win_rate,
            average_damage: recent.average_damage,
            average_assist: recent.average_assist,
            survival_rate: recent.survival_rate,
        },
        average_damage,
        average_battles,
        battles: last
            .into_iter()
            .rev()
            .filter_map(|battle| {
                Some(VehicleBattle {
                    damage: battle.damage?,
                    battle_id: battle.arena_id,
                    battle_time: battle.battle_time,
                    map_name: safe_identity_value(battle.map_name.as_deref()),
                    outcome: battle.outcome,
                })
            })
            .collect(),
    })
}

fn local_day<Tz: TimeZone>(at: i64, zone: &Tz) -> String {
    chrono::DateTime::from_timestamp_millis(at)
        .unwrap_or_default()
        .with_timezone(zone)
        .date_naive()
        .to_string()
}

pub(crate) fn history_totals<Tz: TimeZone>(
    database: &Database,
    vehicle_id: Option<i64>,
    map_key: Option<&str>,
    since: Option<i64>,
    expected: Option<&LoadedExpectedSnapshot>,
    zone: &Tz,
) -> Result<HistoryTotals, AppError> {
    let mut maps = BTreeMap::<String, Option<String>>::new();
    let mut days = BTreeMap::<String, Vec<Battle>>::new();
    let mut selected = Vec::new();
    let mut highest_damage = None;
    for battle in database.all_history_battles()? {
        if let Some(key) = safe_identity_value(battle.map_key.as_deref()) {
            let name = maps.entry(key).or_default();
            if name.is_none() {
                *name = safe_identity_value(battle.map_name.as_deref());
            }
        }
        if vehicle_id.is_some_and(|id| battle.wg_tank_id != Some(id))
            || map_key.is_some_and(|key| battle.map_key.as_deref() != Some(key))
        {
            continue;
        }
        highest_damage = highest_damage.max(battle.damage);
        if since.is_none_or(|from| battle.battle_time >= from) {
            selected.push(battle.clone());
        }
        days.entry(local_day(battle.battle_time, zone))
            .or_default()
            .push(battle);
    }
    Ok(HistoryTotals {
        totals: totals(&selected, expected),
        highest_damage,
        days: days
            .into_iter()
            .rev()
            .map(|(day, battles)| DayTotals {
                day,
                battles: battles.len(),
                average_damage: metrics(&battles).average_damage,
            })
            .collect(),
        maps: maps
            .into_iter()
            .map(|(map_key, map_name)| MapChoice { map_key, map_name })
            .collect(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{models::DataQuality, storage::tests::full_replay_battle};
    use chrono::FixedOffset;
    use tempfile::{TempDir, tempdir};

    const HOUR: i64 = 60 * 60_000;
    /// 20 December 2026, 00:00 in UTC+1.
    const DAY_START: i64 = 1_797_721_200_000;

    fn zone() -> FixedOffset {
        FixedOffset::east_opt(3_600).unwrap()
    }

    fn database() -> (TempDir, Database) {
        let temp = tempdir().unwrap();
        let database = Database::initialize(temp.path().join("totals.sqlite3")).unwrap();
        (temp, database)
    }

    fn battle(id: &str, at: i64, vehicle: i64, map: &str, damage: i64) -> Battle {
        let mut value = full_replay_battle(id);
        value.battle_time = at;
        value.battle_time_source = Some("metadata".to_owned());
        value.wg_tank_id = Some(vehicle);
        value.map_key = Some(map.to_owned());
        value.map_name = Some(format!("Map {map}"));
        value.damage = Some(damage);
        value.assist = Some(damage / 10);
        value.outcome = BattleOutcome::Defeat;
        value
    }

    fn insert(database: &Database, mut value: Battle) {
        database.insert_battle(&mut value, false).unwrap();
    }

    #[test]
    fn recent_totals_split_the_last_hundred_battles_from_the_hundred_before() {
        let (_temp, database) = database();
        for index in 0..205_i64 {
            let damage = match index {
                0..5 => 9_000,
                5..105 => 1_000,
                _ => 2_000,
            };
            let mut value = battle(&format!("r-{index:03}"), DAY_START + index, 1, "a", damage);
            if index >= 155 {
                value.outcome = BattleOutcome::Victory;
            }
            insert(&database, value);
        }
        let recent = recent_totals(&database, None).unwrap();
        assert_eq!(recent.current.battles, 100);
        assert_eq!(recent.current.average_damage, Some(2_000.0));
        assert_eq!(recent.current.average_assist, Some(200.0));
        assert_eq!(recent.current.win_rate, Some(50.0));
        assert_eq!(recent.current.first_battle_at, Some(DAY_START + 105));
        assert_eq!(recent.previous.battles, 100);
        assert_eq!(recent.previous.average_damage, Some(1_000.0));
        assert_eq!(recent.previous.first_battle_at, Some(DAY_START + 5));
        assert_eq!(recent.current.wn8, None);
    }

    #[test]
    fn recent_totals_name_the_three_most_played_tanks_of_the_hundred() {
        let (_temp, database) = database();
        // Tank 5 leads only before the last hundred; tanks 3 and 4 are level, 4 played last.
        let mut order = vec![5_i64; 60];
        for (vehicle, count) in [(1, 40), (2, 30), (3, 15), (4, 15)] {
            order.extend(vec![vehicle; count]);
        }
        for (index, vehicle) in order.into_iter().enumerate() {
            let mut value = battle(
                &format!("t-{index:03}"),
                DAY_START + index as i64,
                vehicle,
                "a",
                vehicle * 1_000,
            );
            value.vehicle_key = format!("synth-v{vehicle}");
            value.tank_name = Some(format!("Synth {vehicle}"));
            insert(&database, value);
        }
        let tanks = recent_totals(&database, None).unwrap().tanks;
        let shown = tanks
            .iter()
            .map(|tank| (tank.vehicle_id, tank.battles, tank.average_damage))
            .collect::<Vec<_>>();
        assert_eq!(
            shown,
            [
                (1, 40, Some(1_000.0)),
                (2, 30, Some(2_000.0)),
                (4, 15, Some(4_000.0)),
            ]
        );
        assert_eq!(tanks[0].vehicle_key.as_deref(), Some("synth-v1"));
        assert_eq!(tanks[0].tank_name.as_deref(), Some("Synth 1"));
    }

    #[test]
    fn recent_totals_without_battles_have_no_averages() {
        let (_temp, database) = database();
        assert_eq!(
            recent_totals(&database, None).unwrap(),
            RecentTotals::default()
        );
    }

    #[test]
    fn history_totals_follow_the_filters_and_the_start_of_the_year() {
        let (_temp, database) = database();
        insert(
            &database,
            battle("old", DAY_START - 48 * HOUR, 1, "a", 5_000),
        );
        insert(&database, battle("one", DAY_START + HOUR, 1, "a", 1_000));
        insert(
            &database,
            battle("two", DAY_START + 2 * HOUR, 2, "a", 3_000),
        );
        insert(
            &database,
            battle("three", DAY_START + 3 * HOUR, 1, "b", 2_000),
        );
        let of = |vehicle, map, since| {
            history_totals(&database, vehicle, map, since, None, &zone()).unwrap()
        };
        let year = of(None, None, Some(DAY_START));
        assert_eq!(year.totals.battles, 3);
        assert_eq!(year.totals.average_damage, Some(2_000.0));
        // The list itself is not cut at the year: the bars and the days know the older battle.
        assert_eq!(year.highest_damage, Some(5_000));
        assert_eq!(
            year.days,
            [
                DayTotals {
                    day: "2026-12-20".to_owned(),
                    battles: 3,
                    average_damage: Some(2_000.0)
                },
                DayTotals {
                    day: "2026-12-18".to_owned(),
                    battles: 1,
                    average_damage: Some(5_000.0)
                },
            ]
        );
        let tank = of(Some(1), None, None);
        assert_eq!(tank.totals.battles, 3);
        assert_eq!(tank.highest_damage, Some(5_000));
        let both = of(Some(1), Some("b"), None);
        assert_eq!(both.totals.battles, 1);
        assert_eq!(both.highest_damage, Some(2_000));
        assert_eq!(both.days.len(), 1);
        // The map filter offers every map, whatever is chosen now.
        let choices = both.maps.iter().map(|map| map.map_key.as_str());
        assert_eq!(choices.collect::<Vec<_>>(), ["a", "b"]);
        assert_eq!(both.maps[0].map_name.as_deref(), Some("Map a"));
        assert_eq!(of(Some(9), None, None).totals, BattleTotals::default());
    }

    #[test]
    fn vehicle_form_takes_the_last_twenty_and_the_last_sixty_of_one_tank() {
        let (_temp, database) = database();
        for index in 0..70_i64 {
            let mut value = battle(
                &format!("f-{index:03}"),
                DAY_START + index,
                1,
                "a",
                if index < 50 { 1_000 } else { 2_000 },
            );
            value.survived = Some(index % 4 == 0);
            if index >= 65 {
                value.outcome = BattleOutcome::Victory;
            }
            insert(&database, value);
        }
        insert(&database, battle("other", DAY_START + 99, 2, "a", 9_000));
        let form = vehicle_form(&database, 1, DAY_START + 1_000, None).unwrap();
        assert_eq!(
            form.recent,
            VehicleRecent {
                battles: 20,
                win_rate: Some(25.0),
                average_damage: Some(2_000.0),
                average_assist: Some(200.0),
                survival_rate: Some(25.0),
            }
        );
        assert_eq!(form.average_battles, 70);
        assert_eq!(form.average_damage, Some(90_000.0 / 70.0));
        assert_eq!(form.battles.len(), 60);
        assert_eq!(
            form.battles[0],
            VehicleBattle {
                battle_id: "f-010".to_owned(),
                battle_time: DAY_START + 10,
                map_name: Some("Map a".to_owned()),
                outcome: BattleOutcome::Defeat,
                damage: 1_000,
            }
        );
        assert_eq!(form.battles[59].battle_id, "f-069");
    }

    #[test]
    fn vehicle_form_compares_the_running_session_with_the_battles_before_it() {
        let (_temp, database) = database();
        for index in 0..10_i64 {
            insert(
                &database,
                battle(&format!("b-{index}"), DAY_START + index, 1, "a", 1_000),
            );
        }
        let mut running = battle("now", DAY_START + HOUR, 1, "a", 12_000);
        database.insert_battle(&mut running, true).unwrap();
        let session = running.session_id.unwrap();
        let form = vehicle_form(&database, 1, DAY_START + HOUR, Some(&session)).unwrap();
        assert_eq!(form.recent.battles, 11);
        assert_eq!(form.recent.average_damage, Some(2_000.0));
        assert_eq!(form.average_battles, 10);
        assert_eq!(form.average_damage, Some(1_000.0));
        assert_eq!(form.battles.last().unwrap().battle_id, "now");
    }

    #[test]
    fn vehicle_form_leaves_out_battles_that_do_not_count() {
        let (_temp, database) = database();
        let mut partial = battle("partial", DAY_START, 1, "a", 9_000);
        partial.data_quality = DataQuality::Partial;
        insert(&database, partial);
        let form = vehicle_form(&database, 1, DAY_START + HOUR, None).unwrap();
        assert_eq!(form, VehicleForm::default());
        insert(&database, battle("one", DAY_START + 1, 1, "a", 1_000));
        let form = vehicle_form(&database, 1, DAY_START + HOUR, None).unwrap();
        assert_eq!(form.recent.battles, 1);
        assert_eq!(form.battles.len(), 1);
        assert_eq!(form.average_battles, 1);
        // A tank that was never played is no error: the screen says it has no battles.
        assert_eq!(
            vehicle_form(&database, 7, DAY_START + HOUR, None).unwrap(),
            VehicleForm::default()
        );
    }

    #[test]
    fn history_totals_put_a_battle_on_its_local_day() {
        let (_temp, database) = database();
        insert(&database, battle("before", DAY_START - 1, 1, "a", 1_000));
        insert(&database, battle("after", DAY_START, 1, "a", 1_000));
        let days = history_totals(&database, None, None, None, None, &zone())
            .unwrap()
            .days;
        let names = days.iter().map(|day| day.day.as_str()).collect::<Vec<_>>();
        assert_eq!(names, ["2026-12-20", "2026-12-19"]);
    }

    /// History lists every stored battle, the averages count full random battles only (D4).
    #[test]
    fn battles_that_do_not_count_are_listed_but_never_averaged() {
        let (_temp, database) = database();
        insert(&database, battle("full", DAY_START, 1, "a", 1_000));
        let mut partial = battle("partial", DAY_START + 1, 1, "a", 9_000);
        partial.data_quality = DataQuality::Partial;
        insert(&database, partial);
        let all = history_totals(&database, None, None, None, None, &zone()).unwrap();
        assert_eq!(all.totals.battles, 2);
        assert_eq!(all.totals.counted_battles, 1);
        assert_eq!(all.totals.average_damage, Some(1_000.0));
        assert_eq!(all.days[0].battles, 2);
        assert_eq!(all.days[0].average_damage, Some(1_000.0));
    }

    #[test]
    fn sessions_are_counted_once_and_only_with_a_counted_battle() {
        let mut battles = Vec::new();
        for (id, session) in [("a", "s1"), ("b", "s1"), ("c", "s2"), ("d", "s3")] {
            let mut value = battle(id, DAY_START, 1, "a", 1_000);
            value.session_id = Some(session.to_owned());
            if session == "s3" {
                value.data_quality = DataQuality::Partial;
            }
            battles.push(value);
        }
        assert_eq!(totals(&battles, None).sessions, 2);
    }
}
