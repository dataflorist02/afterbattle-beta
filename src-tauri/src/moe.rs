//! Marks of Excellence (spec 38, stage 6): the percent the game gives after every random battle and
//! the moving average that holds it, read from the player's own replays.
//!
//! Everything here is a pure function over the battles of one tank, except [`moe_overview`] and
//! its three neighbours, which read them. The percent is the game's own number; the average a
//! threshold needs and the number of battles to it are estimates and are named so on screen.

use std::collections::BTreeMap;

use serde::Serialize;

use crate::{
    error::AppError,
    history::safe_identity_value,
    storage::{Database, MoeRow},
};

/// The percents of the first, the second and the third mark.
pub(crate) const THRESHOLDS: [f64; 3] = [65.0, 85.0, 95.0];
/// The game's moving average: about 100 battles.
pub(crate) const SMOOTHING: f64 = 2.0 / 101.0;
/// Marks exist from this tier.
pub(crate) const FIRST_TIER: i64 = 5;
/// Whether the two fields of a battle are the state after it. The author's diagnosis
/// `golden_moe_fields` tells; `false` takes the state from the tank's next battle.
const STATE_AFTER_BATTLE: bool = true;
/// The pairs behind the estimate: the last 30 days, at most 100, at least 12.
const PAIR_DAYS: i64 = 30 * 86_400_000;
const PAIR_LIMIT: usize = 100;
const PAIR_MINIMUM: usize = 12;
/// The smallest spread of the average the slope is read from.
const PAIR_SPREAD: f64 = 0.04;
/// The next threshold is shown within this many points.
const REACH: f64 = 15.0;
/// The formula and the stored average agree within this share: no battle is missing between.
const TOLERANCE: f64 = 0.02;
/// The player's own result: the average of this many last battles.
const RESULT_BATTLES: usize = 20;
/// A result this much over the needed average gets there.
const HEADROOM: f64 = 1.005;
const MOST_BATTLES: f64 = 200.0;
/// The change shown next to the percent, and the chart.
const CHANGE_BATTLES: usize = 30;
const CHART_BATTLES: usize = 60;

/// One battle of a tank with the state of its mark.
#[derive(Debug, Clone, Copy, PartialEq)]
pub(crate) struct MoeState {
    pub time_ms: i64,
    /// Damage and the largest of the three assists.
    pub result: Option<f64>,
    pub average: f64,
    /// 0 to 100.
    pub percent: f64,
}

/// The moving average after a battle with `result`.
fn next_average(average: f64, result: f64) -> f64 {
    average + SMOOTHING * (result - average)
}

/// Marks at `percent`, for a tank whose number of marks is not stored.
pub(crate) fn marks(percent: f64) -> usize {
    THRESHOLDS
        .iter()
        .filter(|threshold| percent >= **threshold)
        .count()
}

/// The threshold of the mark after the `marks` a tank has, when it is within reach; none at it or
/// over it, where nothing is left to estimate.
fn next_threshold(marks: usize, percent: f64) -> Option<f64> {
    THRESHOLDS
        .get(marks)
        .copied()
        .filter(|threshold| percent < *threshold && threshold - percent <= REACH)
}

/// The stored value: a whole percent; nothing past the scale. (The hundredths a player sees in
/// some mods come from the profile, not from a replay.)
fn percent_of(raw: i64) -> Option<f64> {
    (0..=100).contains(&raw).then_some(raw as f64)
}

/// Whether `now` is the state one battle after `before`; no when the averages say that a battle
/// between the two is missing.
fn follows(before: &MoeState, now: &MoeState) -> bool {
    now.result.is_some_and(|result| {
        (next_average(before.average, result) - now.average).abs() <= TOLERANCE * now.average
    })
}

pub(crate) fn logit(percent: f64) -> f64 {
    (percent / (100.0 - percent)).ln()
}

/// The middle value (the lower one of two).
fn median(mut values: Vec<f64>) -> Option<f64> {
    values.sort_by(f64::total_cmp);
    values.get(values.len().checked_sub(1)? / 2).copied()
}

/// How steeply the logit of the percent grows with the average, from every two battles
/// (Theil–Sen); none from too few, too close or a falling line.
fn slope(battles: &[MoeState]) -> Option<f64> {
    let now = battles.last()?;
    let pairs = battles
        .iter()
        .rev()
        .take(PAIR_LIMIT)
        .filter(|battle| {
            now.time_ms - battle.time_ms <= PAIR_DAYS
                && battle.percent > 0.0
                && battle.percent < 100.0
        })
        .collect::<Vec<_>>();
    let averages = || pairs.iter().map(|pair| pair.average);
    let spread = averages().fold(f64::MIN, f64::max) - averages().fold(f64::MAX, f64::min);
    if pairs.len() < PAIR_MINIMUM || spread < PAIR_SPREAD * now.average {
        return None;
    }
    let mut slopes = Vec::new();
    for (index, first) in pairs.iter().enumerate() {
        for second in &pairs[index + 1..] {
            if first.average != second.average {
                slopes.push(
                    (logit(first.percent) - logit(second.percent))
                        / (first.average - second.average),
                );
            }
        }
    }
    median(slopes).filter(|slope| *slope > 0.0)
}

/// The estimated average that gives `target` percent, from the battles so far (the last one is
/// now): along the tank's own line, or straight from zero through now when there is none.
pub(crate) fn average_for(battles: &[MoeState], target: f64) -> Option<f64> {
    let now = battles.last()?;
    if now.average <= 0.0 || now.percent <= 0.0 || now.percent >= 100.0 {
        return None;
    }
    Some(match slope(battles) {
        Some(slope) => now.average + (logit(target) - logit(now.percent)) / slope,
        None => now.average * target / now.percent,
    })
}

/// Battles until the average is `needed` when every battle gives `result`.
fn battles_to(needed: f64, average: f64, result: f64) -> Option<u32> {
    if average >= needed || result <= needed * HEADROOM {
        return None;
    }
    let count = (((result - needed) / (result - average)).ln() / (1.0 - SMOOTHING).ln()).ceil();
    (count <= MOST_BATTLES).then_some(count as u32)
}

/// The average result of the last battles that have one.
fn own_result(battles: &[MoeState]) -> Option<f64> {
    let results = battles
        .iter()
        .rev()
        .filter_map(|battle| battle.result)
        .take(RESULT_BATTLES)
        .collect::<Vec<_>>();
    (!results.is_empty()).then(|| results.iter().sum::<f64>() / results.len() as f64)
}

/// Where one tank stands on the way to its next mark.
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct MoeTank {
    pub vehicle_id: i64,
    pub vehicle_key: Option<String>,
    pub tank_name: Option<String>,
    pub percent: f64,
    /// The marks the tank has, 0 to 3: the game's number, else the thresholds under the percent.
    pub marks: usize,
    /// The moving average: a result above it raises the percent.
    pub average: f64,
    /// What the last battle did to the average, in damage; none when a battle before it is
    /// missing.
    pub average_change: Option<f64>,
    /// The change of the percent over the last 30 battles, in points.
    pub change_thirty: Option<f64>,
    /// The next threshold, when it is within reach, and what it is estimated to take.
    pub next: Option<f64>,
    pub needed_average: Option<f64>,
    pub battles_to_next: Option<u32>,
}

#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct MoeOverview {
    /// False while no stored battle has a percent: the replays have not been read yet.
    pub ready: bool,
    /// The closest to its next mark first; tanks with three marks last.
    pub tanks: Vec<MoeTank>,
}

/// One battle on the chart of a mark.
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct MoeBattle {
    pub battle_id: String,
    pub battle_time: i64,
    pub percent: f64,
    /// What the battle did to the average, in damage; none when a battle before it is missing.
    pub average_change: Option<f64>,
    /// Damage and the largest of the assists.
    pub result: Option<f64>,
}

/// The largest change of the percent of a mark in one session.
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct MoeSessionChange {
    pub vehicle_id: i64,
    pub vehicle_key: Option<String>,
    pub tank_name: Option<String>,
    /// Points, never 0.
    pub change: f64,
}

/// One tank's battles in order, each with the state after it.
#[derive(Debug, Clone, Default)]
struct History {
    rows: Vec<MoeRow>,
    states: Vec<MoeState>,
}

impl History {
    /// `after`: the fields of a battle are the state after it ([`STATE_AFTER_BATTLE`]).
    fn new(rows: Vec<MoeRow>, after: bool) -> Self {
        let fields = |row: &MoeRow| Some((row.average as f64, percent_of(row.rating)?));
        let kept = rows
            .iter()
            .enumerate()
            .filter_map(|(index, row)| {
                let (average, percent) = fields(if after { row } else { rows.get(index + 1)? })?;
                Some((
                    row.clone(),
                    MoeState {
                        time_ms: row.battle_time,
                        result: row.result.map(|result| result as f64),
                        average,
                        percent,
                    },
                ))
            })
            .unzip();
        Self {
            rows: kept.0,
            states: kept.1,
        }
    }

    /// The state before the battle at `index`, when no battle is missing between.
    fn before(&self, index: usize) -> Option<&MoeState> {
        self.states
            .get(index.checked_sub(1)?)
            .filter(|before| follows(before, &self.states[index]))
    }

    fn average_change(&self, index: usize) -> Option<f64> {
        Some(self.states[index].average - self.before(index)?.average)
    }

    fn percent_change(&self, index: usize) -> Option<f64> {
        Some(self.states[index].percent - self.before(index)?.percent)
    }

    fn battle(&self, index: usize) -> MoeBattle {
        MoeBattle {
            battle_id: self.rows[index].battle_id.clone(),
            battle_time: self.rows[index].battle_time,
            percent: self.states[index].percent,
            average_change: self.average_change(index),
            result: self.states[index].result,
        }
    }

    fn tank(&self) -> Option<MoeTank> {
        let last = self.states.len().checked_sub(1)?;
        let (row, now) = (&self.rows[last], self.states[last]);
        // A mark stays when the percent falls, so the game's number comes first.
        let marks = row
            .tank_marks
            .and_then(|marks| usize::try_from(marks).ok())
            .unwrap_or_else(|| marks(now.percent));
        let next = next_threshold(marks, now.percent);
        let needed = next.and_then(|target| average_for(&self.states, target));
        Some(MoeTank {
            vehicle_id: row.vehicle_id,
            vehicle_key: safe_identity_value(Some(&row.vehicle_key)),
            tank_name: safe_identity_value(row.tank_name.as_deref()),
            percent: now.percent,
            marks,
            average: now.average,
            average_change: self.average_change(last),
            change_thirty: last
                .checked_sub(CHANGE_BATTLES)
                .map(|index| now.percent - self.states[index].percent),
            next,
            needed_average: needed.map(|needed| (needed / 10.0).round() * 10.0),
            battles_to_next: needed
                .zip(own_result(&self.states))
                .and_then(|(needed, result)| battles_to(needed, now.average, result)),
        })
    }
}

/// The battles with a mark, by tank; none while no stored battle has a percent.
fn histories(database: &Database) -> Result<Option<BTreeMap<i64, History>>, AppError> {
    let (stored, rows) = database.moe_rows(FIRST_TIER)?;
    if !stored {
        return Ok(None);
    }
    let mut tanks = BTreeMap::<i64, Vec<MoeRow>>::new();
    for row in rows {
        tanks.entry(row.vehicle_id).or_default().push(row);
    }
    Ok(Some(
        tanks
            .into_iter()
            .map(|(id, rows)| (id, History::new(rows, STATE_AFTER_BATTLE)))
            .collect(),
    ))
}

/// Every tank with a mark to follow.
pub(crate) fn moe_overview(database: &Database) -> Result<MoeOverview, AppError> {
    let Some(tanks) = histories(database)? else {
        return Ok(MoeOverview::default());
    };
    let mut tanks = tanks.values().filter_map(History::tank).collect::<Vec<_>>();
    let missing = |tank: &MoeTank| {
        THRESHOLDS
            .get(tank.marks)
            .map_or(f64::MAX, |threshold| threshold - tank.percent)
    };
    tanks.sort_by(|a, b| missing(a).total_cmp(&missing(b)));
    Ok(MoeOverview { ready: true, tanks })
}

/// The last 60 battles of one tank with the state of its mark, the oldest first.
pub(crate) fn moe_vehicle(
    database: &Database,
    vehicle_id: i64,
) -> Result<Vec<MoeBattle>, AppError> {
    let history = histories(database)?
        .and_then(|mut tanks| tanks.remove(&vehicle_id))
        .unwrap_or_default();
    let count = history.states.len();
    Ok((count.saturating_sub(CHART_BATTLES)..count)
        .map(|index| history.battle(index))
        .collect())
}

/// The mark after one battle and its change.
pub(crate) fn moe_battle(
    database: &Database,
    battle_id: &str,
) -> Result<Option<MoeBattle>, AppError> {
    Ok(histories(database)?.and_then(|tanks| {
        tanks.values().find_map(|history| {
            let index = history
                .rows
                .iter()
                .position(|row| row.battle_id == battle_id)?;
            Some(history.battle(index))
        })
    }))
}

/// The largest change of the percent of a mark in a session, in points; none when no percent
/// moved. A tank with a missing battle is left out.
pub(crate) fn moe_session(
    database: &Database,
    session_id: &str,
) -> Result<Option<MoeSessionChange>, AppError> {
    let mut largest: Option<MoeSessionChange> = None;
    for history in histories(database)?.unwrap_or_default().values() {
        let played = (0..history.rows.len())
            .filter(|index| history.rows[*index].session_id.as_deref() == Some(session_id));
        let Some(last) = played.clone().next_back() else {
            continue;
        };
        let Some(change) = played
            .map(|index| history.percent_change(index))
            .sum::<Option<f64>>()
        else {
            continue;
        };
        if change.abs() > largest.as_ref().map_or(0.0, |other| other.change.abs()) {
            let row = &history.rows[last];
            largest = Some(MoeSessionChange {
                vehicle_id: row.vehicle_id,
                vehicle_key: safe_identity_value(Some(&row.vehicle_key)),
                tank_name: safe_identity_value(row.tank_name.as_deref()),
                change,
            });
        }
    }
    Ok(largest)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{
        models::{Battle, DataQuality},
        storage::tests::full_replay_battle,
    };
    use rusqlite::Connection;
    use tempfile::{TempDir, tempdir};

    const HOUR: i64 = 60 * 60_000;
    const DAY: i64 = 24 * HOUR;
    /// 1 December 2026.
    const START: i64 = 1_796_083_200_000;

    fn close(value: Option<f64>, expected: f64) {
        let value = value.expect("a value");
        assert!((value - expected).abs() < 1e-6, "{value} is not {expected}");
    }

    fn state(time_ms: i64, average: f64, percent: f64) -> MoeState {
        MoeState {
            time_ms,
            result: Some(average),
            average,
            percent,
        }
    }

    /// Battles whose percent lies on one logit line: 60% at 2000 and `slope` a point of damage.
    fn on_line(averages: impl IntoIterator<Item = f64>, slope: f64) -> Vec<MoeState> {
        averages
            .into_iter()
            .enumerate()
            .map(|(index, average)| {
                let odds = (logit(60.0) + slope * (average - 2_000.0)).exp();
                state(
                    START + index as i64 * HOUR,
                    average,
                    100.0 * odds / (1.0 + odds),
                )
            })
            .collect()
    }

    #[test]
    fn the_average_moves_by_two_parts_in_a_hundred_and_one() {
        for (average, result, expected) in [
            (2_000.0, 2_000.0, 2_000.0),
            (2_000.0, 4_020.0, 2_040.0),
            (2_000.0, 0.0, 2_000.0 - 4_000.0 / 101.0),
            (0.0, 1_010.0, 20.0),
        ] {
            close(Some(next_average(average, result)), expected);
        }
    }

    #[test]
    fn a_mark_starts_exactly_at_its_threshold() {
        for (raw, count, next) in [
            (0, 0, None),
            (49, 0, None),
            (50, 0, Some(65.0)),
            (64, 0, Some(65.0)),
            (65, 1, None),
            (69, 1, None),
            (70, 1, Some(85.0)),
            (84, 1, Some(85.0)),
            (85, 2, Some(95.0)),
            (94, 2, Some(95.0)),
            (95, 3, None),
            (100, 3, None),
        ] {
            let percent = percent_of(raw).unwrap();
            assert_eq!(marks(percent), count, "{raw}");
            assert_eq!(next_threshold(count, percent), next, "{raw}");
        }
    }

    #[test]
    fn the_stored_value_is_a_whole_percent() {
        for (raw, percent) in [
            (-1, None),
            (0, Some(0.0)),
            (1, Some(1.0)),
            (79, Some(79.0)),
            (100, Some(100.0)),
            (101, None),
            (7_921, None),
        ] {
            assert_eq!(percent_of(raw), percent, "{raw}");
        }
    }

    #[test]
    fn a_battle_follows_another_when_their_averages_agree() {
        let before = state(START, 2_000.0, 80.0);
        let after = |average: f64, percent: f64, result: Option<f64>| {
            follows(
                &before,
                &MoeState {
                    time_ms: START + HOUR,
                    result,
                    average,
                    percent,
                },
            )
        };
        assert!(after(2_040.0, 81.0, Some(4_020.0)));
        // The percent may fall although the average grew: others played better.
        assert!(after(2_040.0, 79.0, Some(4_020.0)));
        // 2% either way still belongs together, more means a missing battle.
        assert!(after(2_000.0, 80.0, Some(4_020.0)));
        assert!(after(2_081.0, 80.0, Some(4_020.0)));
        assert!(!after(1_999.0, 80.0, Some(4_020.0)));
        assert!(!after(2_082.0, 80.0, Some(4_020.0)));
        assert!(!after(2_040.0, 81.0, None));
    }

    #[test]
    fn the_estimate_follows_the_tanks_own_line_from_twelve_battles() {
        let line =
            |count: usize| on_line((0..count).map(|index| 2_000.0 + index as f64 * 20.0), 0.002);
        let twelve = line(12);
        let expected = 2_000.0 + (logit(85.0) - logit(60.0)) / 0.002;
        close(average_for(&twelve, 85.0), expected);
        // Eleven: straight from zero through the last battle.
        let eleven = line(11);
        let last = eleven.last().unwrap();
        close(
            average_for(&eleven, 85.0),
            last.average * 85.0 / last.percent,
        );
    }

    #[test]
    fn the_estimate_leaves_the_line_when_it_says_nothing() {
        let straight = |battles: &[MoeState]| {
            let last = battles.last().unwrap();
            last.average * 85.0 / last.percent
        };
        // The spread is just under 4% of the last average, then just over it.
        let narrow = on_line((0..12).map(|index| 2_000.0 + index as f64 * 7.5), 0.002);
        close(average_for(&narrow, 85.0), straight(&narrow));
        let wide = on_line((0..12).map(|index| 2_000.0 + index as f64 * 7.7), 0.002);
        assert!(slope(&wide).is_some());
        // A percent that falls while the average grows.
        let falling = on_line((0..12).map(|index| 2_000.0 + index as f64 * 20.0), -0.002);
        close(average_for(&falling, 85.0), straight(&falling));
        // One average: no slope to read.
        let flat = on_line([2_000.0; 12], 0.002);
        close(average_for(&flat, 85.0), straight(&flat));
    }

    #[test]
    fn one_odd_battle_does_not_move_the_estimate() {
        let mut battles = on_line((0..30).map(|index| 2_000.0 + index as f64 * 20.0), 0.002);
        battles[3].percent = 99.0;
        close(
            average_for(&battles, 85.0),
            2_000.0 + (logit(85.0) - logit(60.0)) / 0.002,
        );
    }

    /// The game writes the percent and the average whole: a hundred battles of a known line whose
    /// averages spread over 10% or more still lead to its true average within 2%.
    #[test]
    fn whole_percents_lead_to_the_average_of_their_line() {
        // The average swings between two values, or climbs from one to the other.
        let swinging = |low: f64, high: f64| -> Vec<f64> {
            (0..100)
                .map(|index| {
                    let turn = f64::from(index) * std::f64::consts::TAU / 40.0;
                    (low + high) / 2.0 + (high - low) / 2.0 * turn.sin()
                })
                .collect()
        };
        let climbing = |low: f64, high: f64| -> Vec<f64> {
            (0..100)
                .map(|index| low + (high - low) * f64::from(index) / 99.0)
                .collect()
        };
        for (averages, target) in [
            (climbing(2_000.0, 2_500.0), 85.0),
            (climbing(2_300.0, 2_600.0), 85.0),
            (climbing(2_750.0, 3_100.0), 95.0),
            (swinging(2_050.0, 2_450.0), 85.0),
            (swinging(1_800.0, 2_000.0), 65.0),
            (swinging(2_800.0, 3_100.0), 95.0),
        ] {
            let slope = 0.002;
            let mut battles = on_line(averages, slope);
            for battle in &mut battles {
                battle.average = battle.average.round();
                battle.percent = battle.percent.round();
            }
            let truth = 2_000.0 + (logit(target) - logit(60.0)) / slope;
            let estimate = average_for(&battles, target).unwrap();
            let error = (estimate - truth).abs() * 100.0 / truth;
            assert!(error <= 2.0, "{target}: {estimate} for {truth}, {error}%");
        }
    }

    #[test]
    fn the_estimate_reads_thirty_days_and_a_hundred_battles() {
        let recent = on_line((0..12).map(|index| 2_000.0 + index as f64 * 20.0), 0.002);
        let now = recent.last().unwrap().time_ms;
        let with_old = |time_ms: i64| {
            // Eleven recent battles and one older: together they are twelve.
            let mut battles = recent[1..].to_vec();
            battles.insert(
                0,
                MoeState {
                    time_ms,
                    ..recent[0]
                },
            );
            slope(&battles)
        };
        assert!(with_old(now - 30 * DAY).is_some());
        assert_eq!(with_old(now - 30 * DAY - 1), None);
        // A hundred battles of one line hide the falling line before them.
        let mut battles = on_line((0..150).map(|index| 1_000.0 + index as f64), -0.01);
        let start = battles.last().unwrap().time_ms;
        battles.extend(
            on_line((0..100).map(|index| 2_000.0 + index as f64 * 5.0), 0.002)
                .into_iter()
                .map(|battle| MoeState {
                    time_ms: battle.time_ms - START + start,
                    ..battle
                }),
        );
        close(slope(&battles), 0.002);
    }

    #[test]
    fn there_is_no_estimate_from_an_empty_mark() {
        assert_eq!(average_for(&[], 65.0), None);
        for (average, percent) in [(0.0, 50.0), (2_000.0, 0.0), (2_000.0, 100.0)] {
            assert_eq!(average_for(&[state(START, average, percent)], 65.0), None);
        }
        // The two ends of the scale have no logit: such pairs are left out.
        let mut battles = on_line((0..14).map(|index| 2_000.0 + index as f64 * 20.0), 0.002);
        battles[0].percent = 0.0;
        battles[1].percent = 100.0;
        close(slope(&battles), 0.002);
    }

    #[test]
    fn the_number_of_battles_needs_a_result_above_the_needed_average() {
        // ln((3000 − 2500) / (3000 − 2400)) / ln(1 − 2/101) = 9.1
        assert_eq!(battles_to(2_500.0, 2_400.0, 3_000.0), Some(10));
        // Half a percent over the needed average is not enough, a little more is.
        assert_eq!(battles_to(2_000.0, 1_990.0, 2_009.9), None);
        assert_eq!(battles_to(2_000.0, 1_990.0, 2_010.1), Some(35));
        assert_eq!(battles_to(2_000.0, 1_990.0, 1_900.0), None);
        // Already there.
        assert_eq!(battles_to(2_000.0, 2_000.0, 3_000.0), None);
        // 200 at most: the result that needs exactly 200 and one that needs 201.
        let result = |battles: i32| {
            let share = (1.0 - SMOOTHING).powi(battles);
            (2_000.0 - share * 1_000.0) / (1.0 - share)
        };
        assert_eq!(battles_to(2_000.0, 1_000.0, result(200) + 0.01), Some(200));
        assert_eq!(battles_to(2_000.0, 1_000.0, result(200) - 0.01), None);
    }

    #[test]
    fn the_own_result_is_the_average_of_the_last_twenty() {
        let mut battles = (0..25)
            .map(|index| {
                state(
                    START + index,
                    if index < 5 { 9_000.0 } else { 2_000.0 },
                    50.0,
                )
            })
            .collect::<Vec<_>>();
        close(own_result(&battles), 2_000.0);
        // One without a result does not count, the one before the twenty does.
        battles[24].result = None;
        close(own_result(&battles), 2_350.0);
        assert_eq!(own_result(&[]), None);
    }

    fn database() -> (TempDir, Database) {
        let temp = tempdir().unwrap();
        let database = Database::initialize(temp.path().join("moe.sqlite3")).unwrap();
        (temp, database)
    }

    /// The percent and the average are whole, as the game writes them.
    fn battle(id: &str, at: i64, vehicle: i64, damage: i64, average: i64, rating: i64) -> Battle {
        let mut value = full_replay_battle(id);
        value.battle_time = at;
        value.battle_time_source = Some("metadata".to_owned());
        value.wg_tank_id = Some(vehicle);
        value.vehicle_key = format!("synth-v{vehicle}");
        value.tank_name = Some(format!("Synth {vehicle}"));
        value.damage = Some(damage);
        value.assist_spotting = Some(300);
        value.assist_tracking = Some(200);
        value.assist_stun = None;
        value.moving_avg_damage = Some(average);
        value.damage_rating = Some(rating);
        value
    }

    fn insert(temp: &TempDir, database: &Database, mut value: Battle, tier: Option<i64>) {
        database.insert_battle(&mut value, false).unwrap();
        Connection::open(temp.path().join("moe.sqlite3"))
            .unwrap()
            .execute(
                "UPDATE battles SET vehicle_tier=?2 WHERE arena_id=?1",
                rusqlite::params![value.arena_id, tier],
            )
            .unwrap();
    }

    /// The whole average after `battles` of [`play`].
    fn played_average(battles: i32) -> f64 {
        (4_000.0 - 2_000.0 * (1.0 - SMOOTHING).powi(battles)).round()
    }

    /// `count` battles of one tank whose average follows the game's formula from 2000, each with
    /// 3700 damage and 300 of assist, and a percent that grows by a point every ten battles from `rating`.
    fn play(temp: &TempDir, database: &Database, vehicle: i64, count: i64, rating: i64) {
        let mut average = 2_000.0;
        for index in 0..count {
            average = next_average(average, 4_000.0);
            insert(
                temp,
                database,
                battle(
                    &format!("v{vehicle}-{index:03}"),
                    START + index * HOUR + vehicle,
                    vehicle,
                    3_700,
                    average.round() as i64,
                    rating + index / 10,
                ),
                Some(10),
            );
        }
    }

    #[test]
    fn a_tank_tells_its_percent_its_average_and_the_way_to_the_next_mark() {
        let (temp, database) = database();
        play(&temp, &database, 7, 40, 75);
        let overview = moe_overview(&database).unwrap();
        assert!(overview.ready);
        let [tank] = &overview.tanks[..] else {
            panic!("one tank: {overview:?}");
        };
        assert_eq!((tank.vehicle_id, tank.marks), (7, 1));
        assert_eq!(tank.vehicle_key.as_deref(), Some("synth-v7"));
        assert_eq!(tank.tank_name.as_deref(), Some("Synth 7"));
        assert_eq!(tank.percent, 78.0);
        assert_eq!(tank.next, Some(85.0));
        assert_eq!(tank.average, played_average(40));
        assert_eq!(
            tank.average_change,
            Some(played_average(40) - played_average(39))
        );
        close(tank.change_thirty, 3.0);
    }

    #[test]
    fn the_way_to_the_next_mark_is_an_average_in_tens_and_a_number_of_battles() {
        let (temp, database) = database();
        let mut average = 2_000.0;
        for index in 0..40 {
            average = next_average(average, 4_000.0);
            // The percent on a logit line, whole: 60% at 2000 damage, 85% at 3661.
            let percent = on_line([average], 0.000_8)[0].percent;
            let value = battle(
                &format!("w{index:02}"),
                START + index * HOUR,
                7,
                3_700,
                average.round() as i64,
                percent.round() as i64,
            );
            insert(&temp, &database, value, Some(10));
        }
        let tanks = moe_overview(&database).unwrap().tanks;
        assert_eq!(tanks[0].next, Some(85.0));
        // The whole percents move the estimate by less than 1%.
        assert_eq!(tanks[0].needed_average, Some(3_690.0));
        // ln((4000 − 3688) / (4000 − 3101)) / ln(1 − 2/101) = 52.9
        assert_eq!(tanks[0].battles_to_next, Some(53));
    }

    fn set_marks(temp: &TempDir, id: &str, marks: i64) {
        let changed = Connection::open(temp.path().join("moe.sqlite3"))
            .unwrap()
            .execute(
                "UPDATE battles SET marks_on_gun=?2 WHERE arena_id=?1",
                rusqlite::params![id, marks],
            )
            .unwrap();
        assert_eq!(changed, 1);
    }

    /// A mark stays on the gun when the percent falls: the next threshold follows from the marks
    /// the game counts, the percent only when it counts none.
    #[test]
    fn the_next_threshold_follows_from_the_marks_of_the_game() {
        for (percent, marks, told, next) in [
            // Two marks at 80%: 95% is next, not 85%.
            (80, Some(2), 2, Some(95.0)),
            (79, Some(2), 2, None),
            (91, Some(3), 3, None),
            (60, Some(0), 0, Some(65.0)),
            (40, Some(1), 1, None),
            // At a threshold or over it without its mark: nothing to estimate.
            (65, Some(0), 0, None),
            (86, Some(1), 1, None),
            (100, Some(2), 2, None),
            // An old battle without the number: the marks of the percent.
            (80, None, 1, Some(85.0)),
            (91, None, 2, Some(95.0)),
        ] {
            let (temp, database) = database();
            play(&temp, &database, 7, 1, percent);
            if let Some(marks) = marks {
                set_marks(&temp, "v7-000", marks);
            }
            let tank = moe_overview(&database).unwrap().tanks.remove(0);
            let name = format!("{percent}% with {marks:?}");
            assert_eq!((tank.marks, tank.next), (told, next), "{name}");
            assert_eq!(tank.needed_average.is_some(), next.is_some(), "{name}");
            assert!(tank.battles_to_next.is_none() || next.is_some(), "{name}");
        }
    }

    #[test]
    fn a_tank_has_the_most_marks_of_all_its_battles() {
        let (temp, database) = database();
        play(&temp, &database, 7, 3, 82);
        play(&temp, &database, 8, 1, 82);
        // The newest battle has no number, the one before it has fewer.
        set_marks(&temp, "v7-000", 2);
        set_marks(&temp, "v7-001", 1);
        let marks = || {
            moe_overview(&database)
                .unwrap()
                .tanks
                .iter()
                .map(|tank| (tank.vehicle_id, tank.marks))
                .collect::<Vec<_>>()
        };
        assert_eq!(marks(), [(8, 1), (7, 2)]);
        // Also of a battle that is not counted.
        let mut training = battle("training", START + 9, 7, 3_000, 2_500, 82);
        training.battle_pace.bonus_type_raw = Some(2);
        insert(&temp, &database, training, Some(10));
        set_marks(&temp, "training", 3);
        assert_eq!(marks(), [(8, 1), (7, 3)]);
    }

    /// Over the threshold without its mark is closer than any tank below one.
    #[test]
    fn the_list_counts_the_points_to_the_next_mark_of_the_game() {
        let (temp, database) = database();
        for (vehicle, percent, marks) in [(1, 91, 3), (2, 80, 2), (3, 84, 1), (4, 86, 1)] {
            play(&temp, &database, vehicle, 1, percent);
            set_marks(&temp, &format!("v{vehicle}-000"), marks);
        }
        let order = moe_overview(&database)
            .unwrap()
            .tanks
            .iter()
            .map(|tank| tank.vehicle_id)
            .collect::<Vec<_>>();
        assert_eq!(order, [4, 3, 2, 1]);
    }

    #[test]
    fn thirty_battles_back_need_thirty_one() {
        let (temp, database) = database();
        play(&temp, &database, 7, 30, 75);
        play(&temp, &database, 8, 31, 75);
        let tanks = moe_overview(&database).unwrap().tanks;
        let change = |id: i64| {
            tanks
                .iter()
                .find(|tank| tank.vehicle_id == id)
                .unwrap()
                .change_thirty
        };
        assert_eq!(change(7), None);
        close(change(8), 3.0);
    }

    #[test]
    fn the_list_starts_with_the_closest_mark_and_ends_with_three() {
        let (temp, database) = database();
        for (vehicle, rating) in [(1, 96), (2, 66), (3, 84), (4, 93), (5, 10)] {
            play(&temp, &database, vehicle, 1, rating);
        }
        let overview = moe_overview(&database).unwrap();
        let order = overview
            .tanks
            .iter()
            .map(|tank| (tank.vehicle_id, tank.marks, tank.next))
            .collect::<Vec<_>>();
        assert_eq!(
            order,
            [
                (3, 1, Some(85.0)),
                (4, 2, Some(95.0)),
                (2, 1, None),
                (5, 0, None),
                (1, 3, None),
            ]
        );
        // One battle: no change to tell.
        assert!(
            overview
                .tanks
                .iter()
                .all(|tank| tank.average_change.is_none())
        );
    }

    /// Version 1.0 already stored the percent; its rows are right without another reading.
    #[test]
    fn a_percent_stored_by_an_older_parser_is_told_at_once() {
        let (temp, database) = database();
        assert_eq!(moe_overview(&database).unwrap(), MoeOverview::default());
        for (index, rating) in [0, 79, 100].into_iter().enumerate() {
            let vehicle = index as i64 + 1;
            let mut value = battle(
                &format!("old-{vehicle}"),
                START,
                vehicle,
                3_000,
                2_500,
                rating,
            );
            value.parser_version = Some(9);
            insert(&temp, &database, value, Some(10));
        }
        let overview = moe_overview(&database).unwrap();
        assert!(overview.ready);
        let mut told = overview
            .tanks
            .iter()
            .map(|tank| (tank.vehicle_id, tank.percent, tank.marks))
            .collect::<Vec<_>>();
        told.sort_by_key(|tank| tank.0);
        assert_eq!(told, [(1, 0.0, 0), (2, 79.0, 1), (3, 100.0, 3)]);
        assert_eq!(moe_vehicle(&database, 2).unwrap().len(), 1);
        assert_eq!(
            moe_battle(&database, "old-2").unwrap().unwrap().percent,
            79.0
        );
    }

    /// One stored percent is enough, also of a battle that is not counted.
    #[test]
    fn the_marks_are_ready_with_any_stored_percent() {
        let (temp, database) = database();
        let mut empty = battle("empty", START, 7, 3_000, 2_500, 50);
        empty.damage_rating = None;
        insert(&temp, &database, empty, Some(10));
        assert!(!moe_overview(&database).unwrap().ready);
        let mut training = battle("training", START + 1, 7, 3_000, 2_500, 50);
        training.battle_pace.bonus_type_raw = Some(2);
        insert(&temp, &database, training, Some(10));
        let overview = moe_overview(&database).unwrap();
        assert!(overview.ready);
        assert_eq!(overview.tanks, []);
    }

    #[test]
    fn only_random_battles_from_tier_five_have_a_mark() {
        let (temp, database) = database();
        let mut training = battle("training", START, 1, 3_000, 2_500, 70);
        training.battle_pace.bonus_type_raw = Some(2);
        insert(&temp, &database, training, Some(10));
        insert(
            &temp,
            &database,
            battle("four", START, 4, 900, 800, 70),
            Some(4),
        );
        insert(
            &temp,
            &database,
            battle("five", START, 5, 900, 800, 70),
            Some(5),
        );
        insert(
            &temp,
            &database,
            battle("unknown", START, 6, 900, 800, 70),
            None,
        );
        let mut partial = battle("partial", START, 7, 3_000, 2_500, 70);
        partial.data_quality = DataQuality::Partial;
        insert(&temp, &database, partial, Some(10));
        let mut empty = battle("empty", START, 8, 3_000, 2_500, 70);
        empty.damage_rating = None;
        insert(&temp, &database, empty, Some(10));
        let tanks = moe_overview(&database).unwrap().tanks;
        assert_eq!(
            tanks.iter().map(|tank| tank.vehicle_id).collect::<Vec<_>>(),
            [5]
        );
        // A battle without a tier takes it from the tank's other battles.
        insert(
            &temp,
            &database,
            battle("five-old", START - 1, 5, 900, 790, 69),
            None,
        );
        assert_eq!(moe_vehicle(&database, 5).unwrap().len(), 2);
    }

    #[test]
    fn the_chart_has_the_last_sixty_battles_with_their_changes() {
        let (temp, database) = database();
        play(&temp, &database, 7, 70, 70);
        play(&temp, &database, 8, 3, 70);
        let battles = moe_vehicle(&database, 7).unwrap();
        assert_eq!(battles.len(), 60);
        assert_eq!(battles[0].battle_id, "v7-010");
        assert_eq!(
            battles[0].average_change,
            Some(played_average(11) - played_average(10))
        );
        assert_eq!(battles[59].battle_id, "v7-069");
        assert_eq!(battles[59].percent, 76.0);
        assert_eq!(battles[59].result, Some(4_000.0));
        assert_eq!(moe_vehicle(&database, 9).unwrap(), []);
        assert_eq!(
            moe_battle(&database, "v7-069").unwrap().as_ref(),
            battles.last()
        );
        assert_eq!(
            moe_battle(&database, "v7-000")
                .unwrap()
                .unwrap()
                .average_change,
            None
        );
    }

    #[test]
    fn a_missing_battle_takes_the_change_away() {
        let (temp, database) = database();
        // The average jumps by more than one battle can move it.
        for (index, average) in [2_500, 2_530, 2_700, 2_726].into_iter().enumerate() {
            let value = battle(
                &format!("g{index}"),
                START + index as i64,
                7,
                3_700,
                average,
                70 + index as i64,
            );
            insert(&temp, &database, value, Some(10));
        }
        let changes = moe_vehicle(&database, 7)
            .unwrap()
            .iter()
            .map(|battle| battle.average_change)
            .collect::<Vec<_>>();
        assert_eq!(changes, [None, Some(30.0), None, Some(26.0)]);
    }

    #[test]
    fn a_session_names_the_largest_change_of_a_tank_with_all_its_battles() {
        let (temp, database) = database();
        for vehicle in 1..=4 {
            play(&temp, &database, vehicle, 5, 70);
        }
        let set = |sql: &str| {
            let connection = Connection::open(temp.path().join("moe.sqlite3")).unwrap();
            connection.execute_batch(sql).unwrap();
        };
        assert_eq!(moe_session(&database, "s1").unwrap(), None);
        set("INSERT INTO sessions(id,started_at,status) VALUES('s1',1,'ended');
             UPDATE battles SET session_id='s1' WHERE arena_id IN('v1-003','v1-004','v2-004','v4-000','v4-001');
             UPDATE battles SET damage_rating=71 WHERE arena_id='v1-004';
             UPDATE battles SET damage_rating=68 WHERE arena_id='v2-004';");
        // Tank 1: from 70 to 71; tank 2: from 70 to 68; tank 4 starts with its first battle.
        let largest = moe_session(&database, "s1").unwrap().unwrap();
        assert_eq!(largest.vehicle_id, 2);
        assert_eq!(largest.vehicle_key.as_deref(), Some("synth-v2"));
        assert_eq!(largest.tank_name.as_deref(), Some("Synth 2"));
        close(Some(largest.change), -2.0);
        // Whole points that did not move: nothing to tell, the damage stays in its place.
        set(
            "UPDATE battles SET damage_rating=70 WHERE arena_id IN('v1-003','v1-004','v2-003','v2-004');",
        );
        assert_eq!(moe_session(&database, "s1").unwrap(), None);
        // A battle missing before the session's takes the tank away.
        set(
            "UPDATE battles SET damage_rating=75 WHERE arena_id='v1-004';
             UPDATE battles SET moving_avg_damage=3000 WHERE arena_id='v1-002';",
        );
        assert_eq!(moe_session(&database, "s1").unwrap(), None);
    }

    #[test]
    fn the_direction_of_the_fields_is_one_switch() {
        let rows = [(2_000, 70), (2_040, 71), (2_079, 73)]
            .into_iter()
            .enumerate()
            .map(|(index, (average, rating))| MoeRow {
                battle_id: format!("d{index}"),
                battle_time: START + index as i64,
                session_id: None,
                vehicle_id: 7,
                vehicle_key: "synth-v7".to_owned(),
                tank_name: None,
                result: Some(4_000 + index as i64),
                average,
                rating,
                tank_marks: None,
            })
            .collect::<Vec<_>>();
        let told = |after: bool| {
            let history = History::new(rows.clone(), after);
            (0..history.states.len())
                .map(|index| {
                    let battle = history.battle(index);
                    (battle.battle_id, battle.percent, battle.result)
                })
                .collect::<Vec<_>>()
        };
        let line = |id: &str, percent: f64, result: f64| (id.to_owned(), percent, Some(result));
        assert_eq!(
            told(true),
            [
                line("d0", 70.0, 4_000.0),
                line("d1", 71.0, 4_001.0),
                line("d2", 73.0, 4_002.0)
            ]
        );
        // The state before a battle is the state after the one before it.
        assert_eq!(
            told(false),
            [line("d0", 71.0, 4_000.0), line("d1", 73.0, 4_001.0)]
        );
    }
}
