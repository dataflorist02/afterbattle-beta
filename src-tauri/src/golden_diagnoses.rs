//! Two diagnoses of the author's real replays (spec 37), decided on before the features that
//! use the same fields are switched on: the Marks of Excellence and the course of a battle.
//!
//! Both only read, and print numbers only: no tank, file, nick, account or battle id. The same
//! code runs always on synthetic replays. Run manually:
//!
//! ```text
//! $env:AFTERBATTLE_GOLDEN_DIR = "<replays folder>"
//! cargo test --manifest-path src-tauri/Cargo.toml --lib golden_moe_fields -- --ignored --nocapture
//! cargo test --manifest-path src-tauri/Cargo.toml --lib golden_battle_timeline -- --ignored --nocapture
//! ```

use std::{
    collections::{BTreeMap, HashSet},
    fs,
    path::{Path, PathBuf},
};

use serde_json::{Value, json};
use tempfile::tempdir;

use super::{
    parse_replay_time,
    tests::{census_blocks, completed_replay_bytes, golden_replay_paths, replay_bytes},
    text,
};
use crate::{
    foundations::{BattleRoster, Side, extract_battle_roster},
    moe::{MoeState, SMOOTHING, THRESHOLDS, average_for, logit},
};

fn golden_root() -> PathBuf {
    let root = std::env::var_os("AFTERBATTLE_GOLDEN_DIR")
        .map(PathBuf::from)
        .expect("set AFTERBATTLE_GOLDEN_DIR to the replays folder");
    assert!(root.is_dir(), "AFTERBATTLE_GOLDEN_DIR is not a directory");
    root
}

/// The value at `share` of the sorted values (nearest rank).
fn quantile(values: &mut [f64], share: f64) -> Option<f64> {
    values.sort_by(f64::total_cmp);
    let rank = (share * values.len() as f64).ceil() as usize;
    values.get(rank.max(1) - 1).copied()
}

fn number(value: Option<f64>, digits: usize) -> String {
    value.map_or_else(|| "none".to_owned(), |value| format!("{value:.digits$}"))
}

fn share(part: usize, whole: usize) -> String {
    if whole == 0 {
        return format!("{part} of 0");
    }
    format!(
        "{part} of {whole} ({:.1}%)",
        part as f64 * 100.0 / whole as f64
    )
}

/// The two JSON blocks of every replay with results, each battle once.
fn result_blocks(root: &Path) -> (usize, Vec<(Value, Value)>) {
    let mut paths = Vec::new();
    golden_replay_paths(root, 0, &mut paths);
    let mut seen = HashSet::new();
    let mut battles = Vec::new();
    for path in &paths {
        let Some(mut blocks) = census_blocks(path) else {
            continue;
        };
        if blocks.len() < 2 {
            continue;
        }
        let results = blocks.remove(1);
        let arena = results.pointer("/0/arenaUniqueID").and_then(Value::as_i64);
        if arena.is_some_and(|arena| seen.insert(arena)) {
            battles.push((blocks.remove(0), results));
        }
    }
    (paths.len(), battles)
}

fn own_stats(results: &Value) -> Option<&serde_json::Map<String, Value>> {
    results
        .pointer("/0/personal")?
        .as_object()?
        .iter()
        .find(|(key, value)| key.as_str() != "avatar" && value.is_object())?
        .1
        .as_object()
}

fn strict_random(metadata: &Value, results: &Value) -> bool {
    metadata.get("battleType").and_then(Value::as_i64) == Some(1)
        && results
            .pointer("/0/common/bonusType")
            .and_then(Value::as_i64)
            == Some(1)
}

fn moe_report(root: &Path) -> String {
    let (files, battles) = result_blocks(root);
    let mut ratings = Vec::new();
    let mut averages = Vec::new();
    let mut tanks = BTreeMap::<i64, Vec<MoeState>>::new();
    let mut random = 0;
    // The marks (0 to 3) against the percent: below 65, 65 to 84, 85 to 94, 95 and more.
    let mut table = [[0_usize; 4]; 4];
    for (metadata, results) in &battles {
        let Some(own) = own_stats(results) else {
            continue;
        };
        let field = |name: &str| own.get(name).and_then(Value::as_f64);
        let (rating, average) = (field("damageRating"), field("movingAvgDamage"));
        ratings.extend(rating);
        averages.extend(average);
        if !strict_random(metadata, results) {
            continue;
        }
        random += 1;
        let marks = own.get("marksOnGun").and_then(Value::as_u64);
        if let Some((row, rating)) = marks
            .and_then(|marks| table.get_mut(marks as usize))
            .zip(rating)
        {
            row[THRESHOLDS.iter().filter(|limit| rating >= **limit).count()] += 1;
        }
        let time = text(metadata, &["dateTime"]).and_then(|time| parse_replay_time(&time));
        let assist = [
            "damageAssistedRadio",
            "damageAssistedTrack",
            "damageAssistedStun",
        ]
        .iter()
        .filter_map(|name| field(name))
        .fold(0.0, f64::max);
        if let (Some(tank), Some(time_ms), Some(damage), Some(rating), Some(average)) = (
            own.get("typeCompDescr").and_then(Value::as_i64),
            time,
            field("damageDealt"),
            rating,
            average,
        ) {
            tanks.entry(tank).or_default().push(MoeState {
                time_ms,
                result: Some(damage + assist),
                average,
                percent: rating,
            });
        }
    }
    let above_100 = ratings.iter().filter(|rating| **rating > 100.0).count();

    // The formula, for two meanings of the field: the state after this battle or before it.
    let mut after = (Vec::new(), Vec::new());
    let mut before = (Vec::new(), Vec::new());
    for battles in tanks.values_mut() {
        battles.sort_by_key(|battle| battle.time_ms);
        for pair in battles.windows(2) {
            let (first, second) = (pair[0], pair[1]);
            for (result, errors) in [(second.result, &mut after), (first.result, &mut before)] {
                let Some(result) = result else { continue };
                let expected = first.average + SMOOTHING * (result - first.average);
                let error = (expected - second.average).abs();
                errors.0.push(error);
                if second.average > 0.0 {
                    errors.1.push(error * 100.0 / second.average);
                }
            }
        }
    }

    let mut lines = vec![
        "=== golden_moe_fields (numbers only) ===".to_owned(),
        format!(
            "replay files: {files}, battles with results: {}",
            battles.len()
        ),
        format!("random battles: {random}, tanks: {}", tanks.len()),
        format!(
            "damageRating: {}, movingAvgDamage: {}",
            share(ratings.len(), battles.len()),
            share(averages.len(), battles.len())
        ),
    ];
    for (name, values) in [
        ("damageRating", &mut ratings),
        ("movingAvgDamage", &mut averages),
    ] {
        lines.push(format!(
            "{name} min {}, median {}, max {}",
            number(quantile(values, 0.0), 0),
            number(quantile(values, 0.5), 0),
            number(quantile(values, 1.0), 0)
        ));
    }
    lines.push(format!("damageRating above 100: {above_100}"));
    let counted = table.iter().flatten().sum::<usize>();
    lines.push(format!(
        "marksOnGun: {} random battles",
        share(counted, random)
    ));
    lines.push("marksOnGun | below 65 | 65-84 | 85-94 | 95 and more".to_owned());
    for (marks, row) in table.iter().enumerate() {
        lines.push(format!(
            "{marks} | {} | {} | {} | {}",
            row[0], row[1], row[2], row[3]
        ));
    }
    let fewer = table
        .iter()
        .enumerate()
        .flat_map(|(marks, row)| &row[marks + 1..])
        .sum::<usize>();
    lines.push(format!(
        "at a threshold or over it with fewer marks: {}",
        share(fewer, counted)
    ));
    for (name, errors) in [("after", &mut after), ("before", &mut before)] {
        lines.push(format!(
            "field is the state {name} this battle: {} pairs, error median {} (p95 {}), in % median {} (p95 {})",
            errors.0.len(),
            number(quantile(&mut errors.0, 0.5), 1),
            number(quantile(&mut errors.0, 0.95), 1),
            number(quantile(&mut errors.1, 0.5), 2),
            number(quantile(&mut errors.1, 0.95), 2)
        ));
    }
    for (index, threshold) in THRESHOLDS.into_iter().enumerate() {
        let floor = index.checked_sub(1).map_or(0.0, |index| THRESHOLDS[index]);
        let (mut crossed, mut errors) = (0, Vec::new());
        for battles in tanks.values() {
            let crossing = battles
                .windows(2)
                .position(|pair| pair[0].percent < threshold && pair[1].percent >= threshold);
            let Some(crossing) = crossing else {
                continue;
            };
            crossed += 1;
            let truth = battles[crossing + 1].average;
            for now in 0..=crossing {
                // Stage 6 shows the next threshold only, and only within 15 points.
                let percent = battles[now].percent;
                if percent < floor || threshold - percent > 15.0 {
                    continue;
                }
                if let Some(estimate) = average_for(&battles[..=now], threshold) {
                    errors.push((estimate - truth).abs() * 100.0 / truth);
                }
            }
        }
        lines.push(format!(
            "threshold {threshold:.0}%: {crossed} tanks crossed it, {} estimates before, error median {}%, p90 {}%",
            errors.len(),
            number(quantile(&mut errors, 0.5), 1),
            number(quantile(&mut errors, 0.9), 1)
        ));
    }
    lines.push("=== end ===".to_owned());
    lines.join("\n")
}

/// Whether the lost side of a battle that ended with a team destroyed is the player's.
fn lost_side(results: &Value) -> Option<Side> {
    let winner = results
        .pointer("/0/common/winnerTeam")
        .and_then(Value::as_i64)
        .filter(|team| matches!(team, 1 | 2))?;
    let own = own_stats(results)?.get("team").and_then(Value::as_i64)?;
    Some(if own == winner {
        Side::Enemy
    } else {
        Side::Own
    })
}

/// Seconds from the last tank destroyed on the lost side to the end of the battle.
fn seconds_to_end(roster: &BattleRoster, lost: Side, duration: i64) -> Option<i64> {
    roster
        .rows
        .iter()
        .filter(|row| row.side == lost && row.death_reason_raw != Some(-1))
        .filter_map(|row| row.life_time)
        .max()
        .map(|last| duration - last)
}

fn timeline_report(root: &Path) -> String {
    let (files, battles) = result_blocks(root);
    let (mut random, mut rosters) = (0, 0);
    let (mut destroyed, mut empty, mut zero, mut late) = (0, 0, 0, 0);
    let (mut unknown_reason, mut killers, mut living_killers) = (0, 0, 0);
    let (mut own_agrees, mut shown) = (0, 0);
    let mut to_end = Vec::new();
    for (metadata, results) in &battles {
        if !strict_random(metadata, results) {
            continue;
        }
        random += 1;
        let Ok(roster) = extract_battle_roster(metadata, results, &|_| None) else {
            continue;
        };
        rosters += 1;
        let common = |name: &str| {
            results
                .pointer(&format!("/0/common/{name}"))
                .and_then(Value::as_i64)
        };
        let duration = common("duration").filter(|duration| *duration > 0);
        let mut complete = duration.is_some();
        for row in &roster.rows {
            match row.death_reason_raw {
                Some(-1) => continue,
                Some(_) => {}
                None => {
                    unknown_reason += 1;
                    complete = false;
                    continue;
                }
            }
            destroyed += 1;
            match row.life_time {
                None => empty += 1,
                Some(0) => zero += 1,
                Some(time) if duration.is_some_and(|duration| time > duration) => late += 1,
                Some(_) => {}
            }
            complete &= row
                .life_time
                .zip(duration)
                .is_some_and(|(time, duration)| (1..=duration).contains(&time));
            if let Some(killer) = row.killer_slot {
                killers += 1;
                let killer = &roster.rows[usize::from(killer)];
                let alive = killer.death_reason_raw == Some(-1)
                    || killer
                        .life_time
                        .zip(row.life_time)
                        .is_some_and(|(killer, victim)| killer >= victim);
                living_killers += usize::from(alive);
            }
        }
        if let Some(own) = roster.rows.iter().find(|row| row.is_own_player) {
            let victims = roster
                .rows
                .iter()
                .filter(|row| row.side == Side::Enemy && row.killer_slot == Some(own.slot))
                .count();
            own_agrees += usize::from(own.kills == i64::try_from(victims).ok());
        }
        if common("finishReason") == Some(1) {
            let gap = lost_side(results)
                .zip(duration)
                .and_then(|(lost, duration)| seconds_to_end(&roster, lost, duration));
            to_end.extend(gap.map(|gap| gap as f64));
            complete &= gap.is_some_and(|gap| gap <= 10);
        }
        shown += usize::from(complete);
    }
    [
        "=== golden_battle_timeline (numbers only) ===".to_owned(),
        format!(
            "replay files: {files}, battles with results: {}",
            battles.len()
        ),
        format!("full roster: {} random battles", share(rosters, random)),
        format!("rows without a death reason: {unknown_reason}"),
        format!(
            "destroyed tanks: {destroyed}; life time empty: {}, 0: {}, past the end: {}",
            share(empty, destroyed),
            share(zero, destroyed),
            share(late, destroyed)
        ),
        format!(
            "team destroyed (finish reason 1): {} battles; seconds from the last destroyed to the end: median {}, p95 {}, max {}",
            to_end.len(),
            number(quantile(&mut to_end, 0.5), 0),
            number(quantile(&mut to_end, 0.95), 0),
            number(quantile(&mut to_end, 1.0), 0)
        ),
        format!("destroyed with a known killer: {}", share(killers, destroyed)),
        format!(
            "killers alive when their victim was destroyed: {}",
            share(living_killers, killers)
        ),
        format!(
            "battles where the player's victims equal the player's kills: {}",
            share(own_agrees, rosters)
        ),
        format!("battles that can show the timeline: {}", share(shown, rosters)),
        "=== end ===".to_owned(),
    ]
    .join("\n")
}

/// Spec 37: does the game write the percent of a mark and the moving average, on which scale,
/// and does the public formula reproduce them. For the author, on real replays; see the top of
/// this file.
#[test]
#[ignore = "reads the author's real replays; set AFTERBATTLE_GOLDEN_DIR and run with --ignored --nocapture"]
fn golden_moe_fields() {
    println!("{}", moe_report(&golden_root()));
}

/// Spec 37: are the life times and killers of the 30 tanks good enough to draw a battle.
#[test]
#[ignore = "reads the author's real replays; set AFTERBATTLE_GOLDEN_DIR and run with --ignored --nocapture"]
fn golden_battle_timeline() {
    println!("{}", timeline_report(&golden_root()));
}

fn assert_numbers_only(report: &str, forbidden: &[&str]) {
    for text in forbidden {
        assert!(!report.contains(text), "leaked {text}:\n{report}");
    }
}

fn moe_replay(index: i64, tank: i64, damage: i64, average: f64, rating: f64) -> Vec<u8> {
    marked_replay(index, tank, damage, average, rating, None)
}

fn marked_replay(
    index: i64,
    tank: i64,
    damage: i64,
    average: f64,
    rating: f64,
    marks: Option<i64>,
) -> Vec<u8> {
    let metadata = json!({
        "battleType": 1,
        "playerName": "Synthetic_Nick",
        "playerVehicle": "synthetic-Vehicle_A",
        "dateTime": format!("{:02}.07.2026 {:02}:16:00", 1 + index / 20, index % 20)
    });
    let mut results = json!([{
        "arenaUniqueID": 7_770_000 + index + tank * 1_000,
        "personal": {"avatar": {}, "33345": {
            "typeCompDescr": tank,
            "damageDealt": damage,
            "damageAssistedRadio": 100,
            "damageAssistedTrack": 300,
            "damageAssistedStun": 0,
            "movingAvgDamage": average.round(),
            "damageRating": rating.round(),
            "team": 1
        }},
        "common": {"bonusType": 1}
    }]);
    if let Some(marks) = marks {
        results[0]["personal"]["33345"]["marksOnGun"] = json!(marks);
    }
    completed_replay_bytes(metadata, results)
}

#[test]
fn moe_fields_report_sets_the_marks_against_the_percent() {
    let directory = tempdir().unwrap();
    for (index, (rating, marks)) in [
        (64.0, Some(0)),
        (64.0, Some(1)),
        // At a threshold without its mark: three battles.
        (65.0, Some(0)),
        (84.0, Some(1)),
        (80.0, Some(2)),
        (85.0, Some(1)),
        (94.0, Some(2)),
        (91.0, Some(3)),
        (95.0, Some(3)),
        (100.0, Some(2)),
        (70.0, None),
        (70.0, Some(4)),
    ]
    .into_iter()
    .enumerate()
    {
        fs::write(
            directory.path().join(format!("{index}.wotreplay")),
            marked_replay(index as i64, 1, 2_000, 2_000.0, rating, marks),
        )
        .unwrap();
    }
    let report = moe_report(directory.path());
    let table = [
        "marksOnGun: 10 of 12 (83.3%) random battles",
        "marksOnGun | below 65 | 65-84 | 85-94 | 95 and more",
        "0 | 1 | 1 | 0 | 0",
        "1 | 1 | 1 | 1 | 0",
        "2 | 0 | 1 | 1 | 1",
        "3 | 0 | 0 | 1 | 1",
        "at a threshold or over it with fewer marks: 3 of 10 (30.0%)",
    ]
    .join("\n");
    assert!(report.contains(&table), "{report}");
}

#[test]
fn moe_fields_report_tells_the_scale_the_formula_and_the_estimate() {
    let directory = tempdir().unwrap();
    // One tank whose average climbs by the game's formula, the percent on a logit line through
    // 60% at 2000 and 90% at 3000 damage; every battle at 4000 damage and 300 of assist.
    let mut average = 2_000.0;
    let slope = (logit(90.0) - logit(60.0)) / 1_000.0;
    for index in 0..40 {
        average += 2.0 / 101.0 * (4_300.0 - average);
        let odds = (logit(60.0) + slope * (average - 2_000.0)).exp();
        let rating = 100.0 * odds / (1.0 + odds);
        fs::write(
            directory
                .path()
                .join(format!("secret-file-{index}.wotreplay")),
            moe_replay(index, 33_345, 4_000, average, rating),
        )
        .unwrap();
    }
    // The same battle twice counts once; a replay without results only as a file.
    fs::copy(
        directory.path().join("secret-file-1.wotreplay"),
        directory.path().join("copy.wotreplay"),
    )
    .unwrap();
    fs::write(
        directory.path().join("left.wotreplay"),
        replay_bytes(json!({"battleType": 1})),
    )
    .unwrap();

    let report = moe_report(directory.path());

    for line in [
        "replay files: 42, battles with results: 40",
        "random battles: 40, tanks: 1",
        "damageRating: 40 of 40 (100.0%), movingAvgDamage: 40 of 40 (100.0%)",
        "damageRating above 100: 0",
        "field is the state after this battle: 39 pairs, error median 0.",
        "threshold 65%: 1 tanks crossed it",
        "threshold 85%: 1 tanks crossed it",
        "threshold 95%: 0 tanks crossed it, 0 estimates before, error median none%",
    ] {
        assert!(report.contains(line), "no `{line}` in\n{report}");
    }
    assert_numbers_only(
        &report,
        &[
            "Synthetic",
            "synthetic",
            "secret",
            "wotreplay",
            "33345",
            "777",
        ],
    );
}

#[test]
fn moe_fields_report_tells_a_field_from_before_the_battle_apart() {
    let directory = tempdir().unwrap();
    let mut average = 2_000.0;
    for index in 0..30 {
        // The damage alternates, so the wrong meaning of the field misses by 2/101 × 2000.
        let damage = if index % 2 == 0 { 1_000 } else { 3_000 };
        fs::write(
            directory.path().join(format!("{index}.wotreplay")),
            moe_replay(index, 1, damage, average, 60.0),
        )
        .unwrap();
        average += 2.0 / 101.0 * (damage as f64 + 300.0 - average);
    }
    let report = moe_report(directory.path());
    let error = |name: &str| {
        let start = format!("field is the state {name} this battle: 29 pairs, error median ");
        let rest = report.split_once(&start).expect(&report).1;
        rest.split(' ').next().unwrap().parse::<f64>().unwrap()
    };
    assert!(error("before") <= 1.0, "{report}");
    assert!((error("after") - 39.6).abs() <= 1.0, "{report}");
}

/// The roster of a synthetic battle of 300 s: five of the player's team are left, the other
/// team is destroyed, its last tank 4 s before the end. The player (vehicle 777000) destroys
/// two and is destroyed by vehicle 777016.
fn timeline_battle(index: i64) -> (Value, Value) {
    let (mut metadata, mut results) = crate::foundations::tests::synthetic_battle();
    metadata["playerName"] = json!("Synthetic_Nick");
    metadata["dateTime"] = json!("11.07.2026 11:16:00");
    results[0]["arenaUniqueID"] = json!(9_990_000 + index);
    results[0]["common"] = json!({
        "bonusType": 1, "winnerTeam": 1, "duration": 300, "finishReason": 1
    });
    for vehicle in 0..30_i64 {
        let row = &mut results[0]["vehicles"][(777_000 + vehicle).to_string()][0];
        let alive = (10..15).contains(&vehicle);
        row["deathReason"] = json!(if alive { -1 } else { 0 });
        row["lifeTime"] = json!(if alive { 300 } else { 267 + vehicle });
        // The own team is destroyed by vehicle 16, the other one by vehicle 14, two of them by
        // the player.
        row["killerID"] = json!(match vehicle {
            _ if alive => 0,
            0..15 => 777_016,
            17 | 18 => 777_000,
            _ => 777_014,
        });
        // Damage tells the rows apart, so every slot has its own vehicle.
        row["damageDealt"] = json!(5_000 - vehicle);
        row["kills"] = json!(if vehicle == 0 { 2 } else { 0 });
    }
    results[0]["vehicles"]["777017"][0]["lifeTime"] = json!(100);
    results[0]["vehicles"]["777018"][0]["lifeTime"] = json!(120);
    (metadata, results)
}

#[test]
fn battle_timeline_report_counts_the_rosters_that_can_be_drawn() {
    let directory = tempdir().unwrap();
    let write = |name: &str, (metadata, results): (Value, Value)| {
        fs::write(
            directory.path().join(format!("{name}.wotreplay")),
            completed_replay_bytes(metadata, results),
        )
        .unwrap();
    };
    write("secret-file-good", timeline_battle(1));
    // The last tank of the lost side falls 11 s before the end.
    let mut early = timeline_battle(2);
    for vehicle in 15..30 {
        early.1[0]["vehicles"][(777_000 + vehicle).to_string()][0]["lifeTime"] = json!(289);
    }
    write("secret-file-early", early);
    // One life time missing, one 0, one past the end; the player's kills do not agree.
    let mut broken = timeline_battle(3);
    broken.1[0]["vehicles"]["777020"][0]["lifeTime"] = json!(null);
    broken.1[0]["vehicles"]["777021"][0]["lifeTime"] = json!(0);
    broken.1[0]["vehicles"]["777022"][0]["lifeTime"] = json!(301);
    broken.1[0]["vehicles"]["777000"][0]["kills"] = json!(3);
    broken.1[0]["common"]["finishReason"] = json!(2);
    write("secret-file-broken", broken);
    // Not 30 tanks.
    let mut small = timeline_battle(4);
    small.1[0]["vehicles"]
        .as_object_mut()
        .unwrap()
        .remove("777029");
    write("secret-file-small", small);

    let report = timeline_report(directory.path());

    for line in [
        "replay files: 4, battles with results: 4",
        "full roster: 3 of 4 (75.0%) random battles",
        "destroyed tanks: 75; life time empty: 1 of 75 (1.3%), 0: 1 of 75 (1.3%), past the end: 1 of 75 (1.3%)",
        "team destroyed (finish reason 1): 2 battles; seconds from the last destroyed to the end: median 4, p95 11, max 11",
        "destroyed with a known killer: 75 of 75 (100.0%)",
        "battles where the player's victims equal the player's kills: 2 of 3 (66.7%)",
        "battles that can show the timeline: 1 of 3 (33.3%)",
    ] {
        assert!(report.contains(line), "no `{line}` in\n{report}");
    }
    assert_numbers_only(
        &report,
        &[
            "Synthetic",
            "synthetic",
            "secret",
            "wotreplay",
            "777",
            "999",
        ],
    );
}
