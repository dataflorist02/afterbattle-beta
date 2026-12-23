//! One battle as the life of its 30 tanks (spec 38, stage 4), read from `battle_roster`; nothing
//! is stored. D17 as changed by the author on 21.12.2026: an anonymous timeline and nothing
//! more. The DTO has no vehicle, no `slot`, no platoon and no exact damage of another player;
//! class and tier only of the tank that destroyed the player and of the tanks they destroyed.
//!
//! The second half counts, over the player's own battles, how often a battle that came to "so
//! many alive on each side" was won. Plain counting, no model.

use std::{
    collections::{BTreeSet, HashMap},
    sync::{Arc, Mutex, PoisonError},
};

use serde::Serialize;

use crate::{
    error::AppError,
    foundations::Side,
    models::{BattleOutcome, VehicleClass},
    storage::Database,
};

const TANKS: usize = 30;
const TEAM: usize = 15;
/// `finishReason` of a battle that ended with a team destroyed.
const TEAM_DESTROYED: i64 = 1;
/// The last tank of a destroyed team falls at the end of the battle, give or take this much.
const END_TOLERANCE_SECONDS: i64 = 10;
/// The turning point: the longest window and the fewest tanks the losing side loses in it.
const TURNING_WINDOW_SECONDS: i64 = 60;
const TURNING_LOSSES: usize = 3;
/// Own battles a share of wins needs.
const ENOUGH_BATTLES: usize = 10;

/// What the timeline needs of one battle, as stored.
#[derive(Debug, Clone, PartialEq)]
pub(crate) struct StoredTimeline {
    pub battle_id: String,
    pub duration_seconds: Option<i64>,
    pub outcome: BattleOutcome,
    pub finish_reason: Option<i64>,
    pub rows: Vec<StoredTank>,
}

#[derive(Debug, Clone, PartialEq)]
pub(crate) struct StoredTank {
    pub slot: u8,
    pub side: Side,
    pub is_player: bool,
    pub tier: Option<u8>,
    pub class: Option<VehicleClass>,
    pub damage: Option<i64>,
    pub kills: Option<i64>,
    pub life_time: Option<i64>,
    /// −1: survived.
    pub death_reason: Option<i64>,
    pub killer_slot: Option<u8>,
}

/// One line of the timeline.
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct TimelineTank {
    /// The second the tank was destroyed, or the end of the battle.
    pub end_seconds: i64,
    pub survived: bool,
    /// 1–3: the third of this battle's 30 results the tank's damage belongs to.
    pub weight: u8,
    pub is_player: bool,
    pub destroyed_by_player: bool,
    pub destroyed_player: bool,
    /// Only of a tank the player destroyed or was destroyed by.
    pub vehicle_class: Option<VehicleClass>,
    pub tier: Option<u8>,
}

/// The shortest stretch in which the losing side lost the most tanks.
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct TurningPoint {
    pub from_seconds: i64,
    pub to_seconds: i64,
}

/// How the player's tank was lost.
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct PlayerLoss {
    /// Alive on each side right after it.
    pub own_alive: u8,
    pub enemy_alive: u8,
    /// Which of the own team it was, from 1.
    pub order: u8,
    /// From it to the end of the tank that did it; none when that tank survived or is not known.
    pub revenge_seconds: Option<i64>,
}

#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct BattleTimeline {
    pub duration_seconds: i64,
    /// The player's team, first destroyed first.
    pub own: Vec<TimelineTank>,
    /// The other team, first destroyed last.
    pub enemy: Vec<TimelineTank>,
    pub turning_point: Option<TurningPoint>,
    pub loss: Option<PlayerLoss>,
    /// Whether the tanks marked as destroyed by the player are as many as the result says; when
    /// they are not, none is marked.
    pub victims_known: bool,
}

/// How the player's own battles that came to this state ended.
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct StateOdds {
    pub own_alive: u8,
    pub enemy_alive: u8,
    pub battles: usize,
    pub wins: usize,
    /// Percent; none below ten battles.
    pub win_share: Option<f64>,
}

#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct BattleStateOdds {
    /// Every state of this battle, from 15 against 15 on.
    pub states: Vec<StateOdds>,
    /// How many points the share fell when the player's tank was lost, from 1 up.
    pub loss_points: Option<i64>,
}

/// Alive on the player's side and on the other one.
type State = (u8, u8);

impl StoredTank {
    fn survived(&self) -> bool {
        self.death_reason == Some(-1)
    }
}

/// The second each tank ends at, in the order of the rows; `None` when the battle cannot be
/// shown: not 15 against 15 with one player, a destroyed tank without a time inside the battle,
/// or a destroyed team whose last tank fell too long before the end.
fn ends(battle: &StoredTimeline) -> Option<Vec<i64>> {
    let duration = battle.duration_seconds.filter(|duration| *duration > 0)?;
    let own = battle.rows.iter().filter(|row| row.side == Side::Own);
    if battle.rows.len() != TANKS
        || own.count() != TEAM
        || battle.rows.iter().filter(|row| row.is_player).count() != 1
    {
        return None;
    }
    let ends = battle
        .rows
        .iter()
        .map(|row| {
            row.death_reason?;
            if row.survived() {
                return Some(duration);
            }
            row.life_time.filter(|time| (1..=duration).contains(time))
        })
        .collect::<Option<Vec<_>>>()?;
    if battle.finish_reason == Some(TEAM_DESTROYED) {
        let last = losses(battle, &ends, lost_side(battle.outcome)?).max()?;
        if duration - last > END_TOLERANCE_SECONDS {
            return None;
        }
    }
    Some(ends)
}

fn lost_side(outcome: BattleOutcome) -> Option<Side> {
    match outcome {
        BattleOutcome::Victory => Some(Side::Enemy),
        BattleOutcome::Defeat => Some(Side::Own),
        BattleOutcome::Draw | BattleOutcome::Unknown => None,
    }
}

/// The seconds `side` lost its tanks at.
fn losses<'a>(
    battle: &'a StoredTimeline,
    ends: &'a [i64],
    side: Side,
) -> impl Iterator<Item = i64> + 'a {
    battle
        .rows
        .iter()
        .zip(ends)
        .filter(move |(row, _)| row.side == side && !row.survived())
        .map(|(_, end)| *end)
}

/// Alive on `side` right after `second`.
fn alive_after(battle: &StoredTimeline, ends: &[i64], side: Side, second: i64) -> u8 {
    let lost = losses(battle, ends, side).filter(|end| *end <= second);
    (TEAM - lost.count()) as u8
}

pub(crate) fn build(battle: &StoredTimeline) -> Option<BattleTimeline> {
    let ends = ends(battle)?;
    let (player, player_end) = battle
        .rows
        .iter()
        .zip(&ends)
        .find(|(row, _)| row.is_player)
        .map(|(row, end)| (row, *end))?;
    let is_victim =
        |row: &StoredTank| row.side == Side::Enemy && row.killer_slot == Some(player.slot);
    let victims = battle.rows.iter().filter(|row| is_victim(row)).count();
    let victims_known = player.kills == i64::try_from(victims).ok();
    let is_killer = |row: &StoredTank| {
        !player.survived() && !row.is_player && player.killer_slot == Some(row.slot)
    };
    let tank = |(row, end): (&StoredTank, &i64)| {
        let destroyed_by_player = victims_known && is_victim(row);
        let destroyed_player = is_killer(row);
        let named = destroyed_by_player || destroyed_player;
        let below = battle.rows.iter().filter(|other| other.damage < row.damage);
        TimelineTank {
            end_seconds: *end,
            survived: row.survived(),
            weight: (below.count() * 3 / TANKS) as u8 + 1,
            is_player: row.is_player,
            destroyed_by_player,
            destroyed_player,
            vehicle_class: row.class.filter(|_| named),
            tier: row.tier.filter(|_| named),
        }
    };
    let side = |side: Side| {
        let mut tanks = battle
            .rows
            .iter()
            .zip(&ends)
            .filter(|(row, _)| row.side == side)
            .map(tank)
            .collect::<Vec<_>>();
        // Only what the lines show decides their order, never the slot (it follows the damage).
        tanks.sort_by_key(|tank| {
            (
                match side {
                    Side::Own => tank.end_seconds,
                    Side::Enemy => -tank.end_seconds,
                },
                tank.weight,
                tank.is_player,
                tank.destroyed_by_player,
                tank.destroyed_player,
                tank.vehicle_class,
                tank.tier,
            )
        });
        tanks
    };
    let loss = (!player.survived()).then(|| PlayerLoss {
        own_alive: alive_after(battle, &ends, Side::Own, player_end),
        enemy_alive: alive_after(battle, &ends, Side::Enemy, player_end),
        order: losses(battle, &ends, Side::Own)
            .filter(|end| *end < player_end)
            .count() as u8
            + 1,
        revenge_seconds: battle
            .rows
            .iter()
            .zip(&ends)
            .find(|(row, _)| is_killer(row) && !row.survived())
            .map(|(_, end)| end - player_end)
            .filter(|seconds| *seconds >= 0),
    });
    Some(BattleTimeline {
        duration_seconds: battle.duration_seconds?,
        own: side(Side::Own),
        enemy: side(Side::Enemy),
        turning_point: lost_side(battle.outcome)
            .and_then(|lost| turning_point(&losses(battle, &ends, lost).collect::<Vec<_>>())),
        loss,
        victims_known,
    })
}

/// The window with the most `losses`; of equal ones the shortest, then the earliest.
pub(crate) fn turning_point(losses: &[i64]) -> Option<TurningPoint> {
    let mut losses = losses.to_vec();
    losses.sort_unstable();
    losses
        .iter()
        .enumerate()
        .filter_map(|(index, from)| {
            let inside = losses[index..]
                .iter()
                .take_while(|second| *second - from <= TURNING_WINDOW_SECONDS);
            let count = inside.clone().count();
            let to = inside.last()?;
            (count >= TURNING_LOSSES).then_some((count, *from, *to))
        })
        .min_by_key(|(count, from, to)| (std::cmp::Reverse(*count), to - from, *from))
        .map(|(_, from_seconds, to_seconds)| TurningPoint {
            from_seconds,
            to_seconds,
        })
}

/// The states a battle comes through: 15 against 15, then one after every second in which a
/// tank was lost.
fn states(battle: &StoredTimeline, ends: &[i64]) -> Vec<State> {
    let seconds = [Side::Own, Side::Enemy]
        .into_iter()
        .flat_map(|side| losses(battle, ends, side))
        .collect::<BTreeSet<_>>();
    std::iter::once(0)
        .chain(seconds)
        .map(|second| {
            (
                alive_after(battle, ends, Side::Own, second),
                alive_after(battle, ends, Side::Enemy, second),
            )
        })
        .collect()
}

/// Every own battle that counts, by the states it came through.
#[derive(Debug, Default)]
pub(crate) struct OddsTable {
    /// Won or lost, by the id.
    battles: Vec<(String, bool)>,
    /// Indexes into `battles`.
    states: HashMap<State, Vec<usize>>,
}

impl OddsTable {
    /// Battles with a timeline and a winner.
    pub(crate) fn of(battles: &[StoredTimeline]) -> Self {
        let mut table = Self::default();
        for battle in battles {
            let (Some(lost), Some(ends)) = (lost_side(battle.outcome), ends(battle)) else {
                continue;
            };
            for state in states(battle, &ends) {
                table
                    .states
                    .entry(state)
                    .or_default()
                    .push(table.battles.len());
            }
            table
                .battles
                .push((battle.battle_id.clone(), lost == Side::Enemy));
        }
        table
    }

    /// The share of wins from a state, without the battle on the screen. Below ten battles the
    /// two states with the same difference join in; a battle that came through more of them
    /// counts once.
    pub(crate) fn odds(&self, (own_alive, enemy_alive): State, without: &str) -> StateOdds {
        let through = |state: State| {
            self.states
                .get(&state)
                .into_iter()
                .flatten()
                .copied()
                .filter(|index| self.battles[*index].0 != without)
        };
        let mut found = through((own_alive, enemy_alive)).collect::<BTreeSet<_>>();
        if found.len() < ENOUGH_BATTLES {
            found.extend(through((own_alive + 1, enemy_alive + 1)));
            if let Some(below) = own_alive.checked_sub(1).zip(enemy_alive.checked_sub(1)) {
                found.extend(through(below));
            }
        }
        let battles = found.len();
        let wins = found.iter().filter(|index| self.battles[**index].1).count();
        StateOdds {
            own_alive,
            enemy_alive,
            battles,
            wins,
            win_share: (battles >= ENOUGH_BATTLES).then(|| wins as f64 * 100.0 / battles as f64),
        }
    }

    pub(crate) fn report(&self, battle: &StoredTimeline) -> BattleStateOdds {
        let (Some(ends), Some(timeline)) = (ends(battle), build(battle)) else {
            return BattleStateOdds::default();
        };
        let loss_points = timeline.loss.and_then(|loss| {
            let share = |own_alive| {
                self.odds((own_alive, loss.enemy_alive), &battle.battle_id)
                    .win_share
            };
            let fall = share(loss.own_alive + 1)? - share(loss.own_alive)?;
            Some(fall.round() as i64).filter(|points| *points >= 1)
        });
        BattleStateOdds {
            states: states(battle, &ends)
                .into_iter()
                .map(|state| self.odds(state, &battle.battle_id))
                .collect(),
            loss_points,
        }
    }
}

/// The table in memory, counted again after the data changed.
#[derive(Debug, Default)]
pub(crate) struct OddsCache(Mutex<Option<(u64, Arc<OddsTable>)>>);

impl OddsCache {
    /// `generation` is read before the battles are, so a change in between is never missed.
    pub(crate) fn table(
        &self,
        generation: u64,
        load: impl FnOnce() -> Result<Vec<StoredTimeline>, AppError>,
    ) -> Result<Arc<OddsTable>, AppError> {
        let mut kept = self.0.lock().unwrap_or_else(PoisonError::into_inner);
        if let Some((of, table)) = kept.as_ref()
            && *of == generation
        {
            return Ok(Arc::clone(table));
        }
        let table = Arc::new(OddsTable::of(&load()?));
        *kept = Some((generation, Arc::clone(&table)));
        Ok(table)
    }
}

pub(crate) fn battle_timeline(
    database: &Database,
    battle_id: &str,
) -> Result<Option<BattleTimeline>, AppError> {
    Ok(database
        .stored_timeline(battle_id)?
        .as_ref()
        .and_then(build))
}

pub(crate) fn state_odds(
    database: &Database,
    cache: &OddsCache,
    generation: u64,
    battle_id: &str,
) -> Result<BattleStateOdds, AppError> {
    let Some(battle) = database.stored_timeline(battle_id)? else {
        return Ok(BattleStateOdds::default());
    };
    let table = cache.table(generation, || database.random_timelines())?;
    Ok(table.report(&battle))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::storage::tests::full_replay_battle;
    use tempfile::tempdir;

    const END: i64 = 600;

    fn tank(slot: u8, end: Option<i64>) -> StoredTank {
        StoredTank {
            slot,
            side: if slot < 15 { Side::Own } else { Side::Enemy },
            is_player: slot == 0,
            tier: Some(8 + slot % 3),
            class: Some(VehicleClass::HeavyTank),
            damage: Some(i64::from(slot) * 100),
            kills: Some(0),
            life_time: end,
            death_reason: Some(if end.is_none() { -1 } else { 0 }),
            killer_slot: None,
        }
    }

    /// `own` and `enemy`: the seconds of the destroyed tanks, the player's first of their own
    /// when `player` is set. The rest survived.
    fn battle(
        id: &str,
        outcome: BattleOutcome,
        player: Option<i64>,
        own: &[i64],
        enemy: &[i64],
    ) -> StoredTimeline {
        let mut rows = vec![tank(0, player)];
        rows.extend((1..15).map(|slot| tank(slot, own.get(usize::from(slot) - 1).copied())));
        rows.extend((15..30).map(|slot| tank(slot, enemy.get(usize::from(slot) - 15).copied())));
        StoredTimeline {
            battle_id: id.to_owned(),
            duration_seconds: Some(END),
            outcome,
            finish_reason: Some(3),
            rows,
        }
    }

    /// Won by destroying the other team; the last of it falls 4 s before the end.
    fn won() -> StoredTimeline {
        let enemy: Vec<i64> = (0..15).map(|index| 36 + index * 40).collect();
        let mut value = battle(
            "won",
            BattleOutcome::Victory,
            Some(300),
            &[100, 200, 400],
            &enemy,
        );
        value.finish_reason = Some(1);
        value
    }

    fn seconds(tanks: &[TimelineTank]) -> Vec<i64> {
        tanks.iter().map(|tank| tank.end_seconds).collect()
    }

    #[test]
    fn a_destroyed_tank_ends_at_its_life_time_and_a_survivor_at_the_end() {
        let mut stored = won();
        // The game writes other times for survivors; they are not used.
        stored.rows[5].life_time = Some(77);
        let timeline = build(&stored).unwrap();
        assert_eq!(timeline.duration_seconds, END);
        let mut own = vec![100, 200, 300, 400];
        own.extend([END; 11]);
        assert_eq!(seconds(&timeline.own), own);
        assert_eq!(seconds(&timeline.enemy)[..3], [596, 556, 516]);
        assert_eq!(timeline.own.iter().filter(|tank| tank.survived).count(), 11);
        assert_eq!(
            timeline.enemy.iter().filter(|tank| tank.survived).count(),
            0
        );
        let players = timeline.own.iter().position(|tank| tank.is_player);
        assert_eq!(players, Some(2));
        assert_eq!(timeline.own.iter().filter(|tank| tank.is_player).count(), 1);
    }

    #[test]
    fn the_thickness_is_the_third_of_the_thirty_results() {
        let mut stored = won();
        for (index, row) in stored.rows.iter_mut().enumerate() {
            row.life_time = Some(index as i64 + 1);
            row.death_reason = Some(0);
            row.damage = Some(index as i64 * 10);
        }
        stored.finish_reason = Some(3);
        let timeline = build(&stored).unwrap();
        let weights = |tanks: &[TimelineTank]| tanks.iter().map(|t| t.weight).collect::<Vec<_>>();
        assert_eq!(
            weights(&timeline.own),
            [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2]
        );
        assert_eq!(
            weights(&timeline.enemy),
            [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 2, 2, 2, 2, 2]
        );
        // The same damage has the same thickness; none known is the thinnest.
        for row in &mut stored.rows {
            row.damage = Some(500);
        }
        stored.rows[29].damage = None;
        let level = build(&stored).unwrap();
        assert!(level.own.iter().chain(&level.enemy).all(|t| t.weight == 1));
    }

    #[test]
    fn a_battle_is_shown_only_with_thirty_tanks_and_one_player() {
        let mut short = won();
        short.rows.pop();
        assert_eq!(build(&short), None);
        let mut uneven = won();
        uneven.rows[14].side = Side::Enemy;
        assert_eq!(build(&uneven), None);
        let mut nobody = won();
        nobody.rows[0].is_player = false;
        assert_eq!(build(&nobody), None);
        assert!(build(&won()).is_some());
    }

    #[test]
    fn a_battle_is_shown_only_with_every_life_time_inside_it() {
        let with = |change: &dyn Fn(&mut StoredTimeline)| {
            let mut stored = won();
            stored.finish_reason = Some(3);
            change(&mut stored);
            build(&stored).is_some()
        };
        assert!(with(&|_| {}));
        assert!(with(&|b| b.rows[1].life_time = Some(1)));
        assert!(with(&|b| b.rows[1].life_time = Some(END)));
        assert!(!with(&|b| b.rows[1].life_time = Some(0)));
        assert!(!with(&|b| b.rows[1].life_time = Some(END + 1)));
        assert!(!with(&|b| b.rows[1].life_time = None));
        assert!(!with(&|b| b.rows[1].death_reason = None));
        assert!(!with(&|b| b.duration_seconds = None));
        assert!(!with(&|b| b.duration_seconds = Some(0)));
        // Nobody fell and no time passed: still nothing to show.
        assert!(!with(&|b| {
            b.finish_reason = None;
            b.duration_seconds = Some(0);
            b.rows
                .iter_mut()
                .for_each(|row| row.death_reason = Some(-1));
        }));
    }

    #[test]
    fn a_destroyed_team_must_fall_at_the_end_of_the_battle() {
        let last = |second: i64| {
            let mut stored = won();
            stored.rows[29].life_time = Some(second);
            stored.rows[28].life_time = Some(second);
            stored
        };
        assert!(build(&last(END - 10)).is_some());
        assert!(build(&last(END - 11)).is_none());
        // Only the lost side is asked, and only when a team was destroyed.
        let mut time_out = last(END - 11);
        time_out.finish_reason = Some(3);
        assert!(build(&time_out).is_some());
        time_out.finish_reason = None;
        assert!(build(&time_out).is_some());
        let mut lost = last(END - 4);
        lost.outcome = BattleOutcome::Defeat;
        assert!(build(&lost).is_none(), "the own team did not fall");
        let mut unknown = last(END - 4);
        unknown.outcome = BattleOutcome::Unknown;
        assert!(build(&unknown).is_none());
    }

    #[test]
    fn the_turning_point_is_the_window_with_the_most_losses() {
        let at = |losses: &[i64]| {
            turning_point(losses).map(|point| (point.from_seconds, point.to_seconds))
        };
        assert_eq!(at(&[100, 110, 159]), Some((100, 159)));
        assert_eq!(at(&[100, 110, 160]), Some((100, 160)));
        assert_eq!(
            at(&[100, 110, 161]),
            None,
            "61 s is too long, two are too few"
        );
        assert_eq!(at(&[100, 110]), None);
        assert_eq!(at(&[]), None);
        // More losses win over a shorter window.
        assert_eq!(at(&[10, 11, 12, 200, 220, 240, 255]), Some((200, 255)));
        // As many: the shorter one, then the earlier one.
        assert_eq!(at(&[10, 20, 40, 200, 210, 220]), Some((200, 220)));
        assert_eq!(at(&[10, 20, 30, 200, 210, 220]), Some((10, 30)));
        // The order of the rows does not matter; one second can hold them all.
        assert_eq!(at(&[159, 100, 110]), Some((100, 159)));
        assert_eq!(at(&[50, 50, 50]), Some((50, 50)));
    }

    #[test]
    fn the_turning_point_belongs_to_the_side_that_lost() {
        let mut stored = battle(
            "t",
            BattleOutcome::Victory,
            None,
            &[10, 11, 12, 13],
            &[300, 310, 320],
        );
        let point = |stored: &StoredTimeline| {
            build(stored)
                .unwrap()
                .turning_point
                .map(|point| (point.from_seconds, point.to_seconds))
        };
        assert_eq!(point(&stored), Some((300, 320)));
        stored.outcome = BattleOutcome::Defeat;
        assert_eq!(point(&stored), Some((10, 13)));
        stored.outcome = BattleOutcome::Draw;
        assert_eq!(point(&stored), None);
    }

    #[test]
    fn the_loss_tells_who_was_left_and_how_long_the_revenge_took() {
        // At 300 s: the own team lost two before the player and one in the same second.
        let mut stored = battle(
            "l",
            BattleOutcome::Victory,
            Some(300),
            &[100, 200, 300, 301],
            &[50, 300, 372],
        );
        stored.rows[0].killer_slot = Some(17);
        let loss = build(&stored).unwrap().loss.unwrap();
        assert_eq!((loss.own_alive, loss.enemy_alive), (11, 13));
        assert_eq!(loss.order, 3);
        assert_eq!(loss.revenge_seconds, Some(72));
        // The tank that did it survived, fell before, or is not known.
        for killer in [Some(18), Some(15), None] {
            stored.rows[0].killer_slot = killer;
            let loss = build(&stored).unwrap().loss.unwrap();
            assert_eq!(loss.revenge_seconds, None, "{killer:?}");
        }
        stored.rows[0] = tank(0, None);
        assert_eq!(build(&stored).unwrap().loss, None);
    }

    #[test]
    fn victims_and_the_killer_are_marked_with_their_class_and_tier() {
        let mut stored = won();
        stored.rows[0].kills = Some(2);
        stored.rows[0].killer_slot = Some(25);
        stored.rows[16].killer_slot = Some(0);
        stored.rows[17].killer_slot = Some(0);
        // A tank of the own team is never a victim, whoever destroyed it.
        stored.rows[1].killer_slot = Some(0);
        let timeline = build(&stored).unwrap();
        assert!(timeline.victims_known);
        let marked = |tanks: &[TimelineTank]| {
            tanks
                .iter()
                .filter(|tank| tank.vehicle_class.is_some() || tank.tier.is_some())
                .map(|t| (t.end_seconds, t.destroyed_by_player, t.destroyed_player))
                .collect::<Vec<_>>()
        };
        assert_eq!(marked(&timeline.own), []);
        assert_eq!(
            marked(&timeline.enemy),
            [(436, false, true), (116, true, false), (76, true, false)]
        );
        assert_eq!(timeline.enemy[4].tier, Some(9));
        assert_eq!(
            timeline.enemy[4].vehicle_class,
            Some(VehicleClass::HeavyTank)
        );
        // The result says three: no victim is marked, the killer still is.
        stored.rows[0].kills = Some(3);
        let unknown = build(&stored).unwrap();
        assert!(!unknown.victims_known);
        assert_eq!(marked(&unknown.enemy), [(436, false, true)]);
        stored.rows[0].kills = None;
        assert!(!build(&stored).unwrap().victims_known);
        // Destroyed by oneself: nobody to name.
        stored.rows[0].killer_slot = Some(0);
        assert_eq!(marked(&build(&stored).unwrap().enemy), []);
        assert_eq!(marked(&build(&stored).unwrap().own), []);
    }

    /// D17 (changed 21.12.2026): exactly these fields leave the backend.
    #[test]
    fn the_dto_has_no_vehicle_slot_platoon_or_damage() {
        let mut stored = won();
        stored.rows[0].killer_slot = Some(25);
        stored.rows[15].life_time = Some(80);
        let value = serde_json::to_value(build(&stored).unwrap()).unwrap();
        let keys = |value: &serde_json::Value| {
            let mut keys = value
                .as_object()
                .unwrap()
                .keys()
                .cloned()
                .collect::<Vec<_>>();
            keys.sort();
            keys
        };
        assert_eq!(
            keys(&value),
            [
                "durationSeconds",
                "enemy",
                "loss",
                "own",
                "turningPoint",
                "victimsKnown"
            ]
        );
        for tank in value["own"]
            .as_array()
            .unwrap()
            .iter()
            .chain(value["enemy"].as_array().unwrap())
        {
            assert_eq!(
                keys(tank),
                [
                    "destroyedByPlayer",
                    "destroyedPlayer",
                    "endSeconds",
                    "isPlayer",
                    "survived",
                    "tier",
                    "vehicleClass",
                    "weight"
                ]
            );
        }
        assert_eq!(
            keys(&value["loss"]),
            ["enemyAlive", "order", "ownAlive", "revengeSeconds"]
        );
        assert_eq!(keys(&value["turningPoint"]), ["fromSeconds", "toSeconds"]);
    }

    /// Two tanks that end together never tell by their order who dealt more damage.
    #[test]
    fn the_order_of_the_lines_does_not_depend_on_the_slots() {
        let mut stored = won();
        for row in &mut stored.rows[5..10] {
            row.damage = Some(i64::from(row.slot) * 300);
        }
        let mut turned = stored.clone();
        turned.rows.reverse();
        assert_eq!(build(&stored), build(&turned));
        let survivors = build(&stored).unwrap().own[4..]
            .iter()
            .map(|tank| tank.weight)
            .collect::<Vec<_>>();
        assert!(survivors.is_sorted(), "{survivors:?}");
    }

    /// `count` battles that go 15:15, 14:15, 14:14; the first `wins` are won.
    fn plain(count: usize, wins: usize) -> Vec<StoredTimeline> {
        (0..count)
            .map(|index| {
                battle(
                    &format!("b-{index:03}"),
                    if index < wins {
                        BattleOutcome::Victory
                    } else {
                        BattleOutcome::Defeat
                    },
                    None,
                    &[100],
                    &[200],
                )
            })
            .collect()
    }

    fn told(odds: &StateOdds) -> (usize, usize, Option<f64>) {
        (odds.battles, odds.wins, odds.win_share)
    }

    #[test]
    fn a_state_counts_each_own_battle_that_came_through_it() {
        let table = OddsTable::of(&plain(20, 15));
        assert_eq!(told(&table.odds((14, 15), "-")), (20, 15, Some(75.0)));
        assert_eq!(told(&table.odds((15, 14), "-")), (0, 0, None));
    }

    #[test]
    fn the_battle_on_the_screen_does_not_count_for_itself() {
        let table = OddsTable::of(&plain(20, 15));
        assert_eq!(
            told(&table.odds((14, 15), "b-000")),
            (19, 14, Some(1400.0 / 19.0))
        );
        assert_eq!(
            told(&table.odds((14, 15), "b-019")),
            (19, 15, Some(1500.0 / 19.0))
        );
    }

    #[test]
    fn draws_unknown_results_and_battles_without_a_timeline_do_not_count() {
        let mut battles = plain(12, 6);
        battles[0].outcome = BattleOutcome::Draw;
        battles[1].outcome = BattleOutcome::Unknown;
        battles[11].rows[1].life_time = None;
        let table = OddsTable::of(&battles);
        assert_eq!(told(&table.odds((14, 15), "-")), (9, 4, None));
    }

    #[test]
    fn tanks_lost_in_the_same_second_are_one_step() {
        let same = battle(
            "same",
            BattleOutcome::Victory,
            None,
            &[100, 100],
            &[100, 200],
        );
        let report = OddsTable::of(&[]).report(&same);
        let states = report
            .states
            .iter()
            .map(|odds| (odds.own_alive, odds.enemy_alive))
            .collect::<Vec<_>>();
        assert_eq!(states, [(15, 15), (13, 14), (13, 13)]);
    }

    #[test]
    fn below_ten_battles_the_neighbouring_states_are_added() {
        // Ten through 14:14 itself: nothing is added.
        let mut battles = plain(10, 4);
        let far = |id: &str, own: &[i64], enemy: &[i64]| {
            battle(id, BattleOutcome::Victory, None, own, enemy)
        };
        battles.push(far("lower", &[10, 10], &[10, 10]));
        assert_eq!(
            told(&OddsTable::of(&battles).odds((14, 14), "-")),
            (10, 4, Some(40.0))
        );
        // Nine: 15:15 and 13:13 are added, a battle that came through more of them once.
        battles.remove(9);
        assert_eq!(
            told(&OddsTable::of(&battles).odds((14, 14), "-")),
            (10, 5, Some(50.0))
        );
        // Still nine with them: too few.
        battles.pop();
        assert_eq!(
            told(&OddsTable::of(&battles).odds((14, 14), "-")),
            (9, 4, None)
        );
        // Only the same difference is near: 14:15 and 15:14 are not added.
        let near = OddsTable::of(&plain(9, 9));
        assert_eq!(told(&near.odds((13, 15), "-")), (0, 0, None));
        assert_eq!(told(&near.odds((0, 0), "-")), (0, 0, None));
    }

    /// `kept` of 100 battles that come to 15:14 are won, `lost` of 100 that come to 14:14.
    fn loss_points(kept: usize, lost: usize) -> Option<i64> {
        let mut battles = Vec::new();
        for (name, wins, own) in [("kept", kept, &[][..]), ("lost", lost, &[50][..])] {
            for index in 0..100 {
                battles.push(battle(
                    &format!("{name}-{index}"),
                    if index < wins {
                        BattleOutcome::Victory
                    } else {
                        BattleOutcome::Defeat
                    },
                    None,
                    own,
                    &[50],
                ));
            }
        }
        // The player falls second: 15:14, then 14:14.
        let mut mine = battle("mine", BattleOutcome::Victory, Some(300), &[], &[200]);
        mine.finish_reason = Some(3);
        OddsTable::of(&battles).report(&mine).loss_points
    }

    #[test]
    fn the_loss_tells_how_far_the_share_of_wins_fell() {
        assert_eq!(loss_points(60, 55), Some(5));
        assert_eq!(loss_points(60, 59), Some(1));
        assert_eq!(loss_points(60, 60), None);
        assert_eq!(loss_points(50, 60), None);
    }

    #[test]
    fn the_loss_has_no_points_without_enough_battles_or_a_loss() {
        let mine = battle("mine", BattleOutcome::Victory, Some(300), &[], &[200]);
        assert_eq!(OddsTable::of(&[]).report(&mine).loss_points, None);
        let survived = battle("mine", BattleOutcome::Victory, None, &[100], &[200]);
        assert_eq!(
            OddsTable::of(&plain(30, 30)).report(&survived).loss_points,
            None
        );
    }

    #[test]
    fn a_battle_without_a_timeline_has_no_states() {
        let mut broken = battle("x", BattleOutcome::Victory, None, &[100], &[200]);
        broken.rows[1].life_time = None;
        assert_eq!(
            OddsTable::of(&plain(20, 15)).report(&broken),
            BattleStateOdds::default()
        );
    }

    #[test]
    fn the_table_is_counted_once_until_the_data_change() {
        let cache = OddsCache::default();
        let loads = std::cell::Cell::new(0);
        let load = |count: usize| {
            loads.set(loads.get() + 1);
            Ok(plain(count, count))
        };
        let battles = |table: Arc<OddsTable>| table.odds((14, 15), "-").battles;
        assert_eq!(battles(cache.table(1, || load(12)).unwrap()), 12);
        assert_eq!(battles(cache.table(1, || load(13)).unwrap()), 12);
        assert_eq!(battles(cache.table(2, || load(13)).unwrap()), 13);
        assert_eq!(loads.get(), 2);
        // An error is not kept.
        assert!(cache.table(3, || Err(AppError::BattleNotFound)).is_err());
        assert_eq!(battles(cache.table(3, || load(14)).unwrap()), 14);
    }

    #[test]
    fn the_stored_roster_is_read_back_and_only_counted_battles_make_the_table() {
        let directory = tempdir().unwrap();
        let database = Database::initialize(directory.path().join("timeline.sqlite3")).unwrap();
        for index in 0..12 {
            let mut value = full_replay_battle(&format!("stored-{index:02}"));
            value.battle_time += index;
            value.duration_seconds = Some(END);
            value.outcome = BattleOutcome::Victory;
            value.battle_pace.finish_reason_raw = Some(3);
            if index == 11 {
                value.data_quality = crate::models::DataQuality::Partial;
            }
            database.insert_battle(&mut value, false).unwrap();
            let stored = battle(
                &value.arena_id,
                BattleOutcome::Victory,
                Some(300),
                &[100],
                &[200],
            );
            database.insert_timeline_rows(&stored).unwrap();
        }
        let read = database.stored_timeline("stored-03").unwrap().unwrap();
        assert_eq!(
            read,
            battle(
                "stored-03",
                BattleOutcome::Victory,
                Some(300),
                &[100],
                &[200]
            )
        );
        assert_eq!(database.random_timelines().unwrap().len(), 11);
        assert_eq!(database.stored_timeline("missing").unwrap(), None);
        assert_eq!(battle_timeline(&database, "missing").unwrap(), None);
        let timeline = battle_timeline(&database, "stored-03").unwrap().unwrap();
        assert_eq!(seconds(&timeline.own)[..2], [100, 300]);
        let cache = OddsCache::default();
        let odds = state_odds(&database, &cache, 1, "stored-03").unwrap();
        assert_eq!(odds.states.len(), 4);
        assert_eq!(told(&odds.states[0]), (10, 10, Some(100.0)));
        assert_eq!(
            state_odds(&database, &cache, 1, "missing").unwrap(),
            BattleStateOdds::default()
        );
    }

    /// The target of the spec: below 150 ms for 2 000 battles (release build).
    #[test]
    #[ignore = "a measurement; run with --release --ignored --nocapture"]
    fn state_odds_of_two_thousand_battles_are_fast() {
        let directory = tempdir().unwrap();
        let database = Database::initialize(directory.path().join("speed.sqlite3")).unwrap();
        for index in 0..2_000_i64 {
            let mut value = full_replay_battle(&format!("speed-{index:04}"));
            value.battle_time += index;
            value.duration_seconds = Some(END);
            value.outcome = BattleOutcome::Victory;
            value.battle_pace.finish_reason_raw = Some(3);
            database.insert_battle(&mut value, false).unwrap();
            let own: Vec<i64> = (0..10).map(|step| 40 + step * 50 + index % 37).collect();
            let enemy: Vec<i64> = (0..13).map(|step| 20 + step * 40 + index % 41).collect();
            let stored = battle(
                &value.arena_id,
                BattleOutcome::Victory,
                Some(310),
                &own,
                &enemy,
            );
            database.insert_timeline_rows(&stored).unwrap();
        }
        let start = std::time::Instant::now();
        let odds = state_odds(&database, &OddsCache::default(), 1, "speed-0100").unwrap();
        println!(
            "state odds of 2000 battles: {} ms, {} states",
            start.elapsed().as_millis(),
            odds.states.len()
        );
    }
}
