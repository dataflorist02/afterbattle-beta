//! How long the database works for the first look at every screen (spec 38, stage 8), with 2 000
//! synthetic battles in about 220 sessions. A measurement, not a check: run it with
//! `cargo test --release first_display -- --ignored --nocapture`, here and in the version to
//! compare with.

use std::time::Instant;

use tempfile::tempdir;

use crate::{
    models::{BattleHistoryFilter, BattleOutcome, HistoryDataQualityFilter, HistoryWn8Filter},
    storage::{Database, tests::full_replay_battle},
    *,
};

const HOUR: i64 = 60 * 60_000;
const BATTLES: i64 = 2_000;
const ROUNDS: usize = 9;

/// The median of the rounds, in milliseconds.
fn measure(screen: &str, mut look: impl FnMut()) {
    let mut times = (0..ROUNDS)
        .map(|_| {
            let start = Instant::now();
            look();
            start.elapsed().as_secs_f64() * 1_000.0
        })
        .collect::<Vec<_>>();
    times.sort_by(f64::total_cmp);
    println!("{screen}: {:.1} ms", times[ROUNDS / 2]);
}

#[test]
#[ignore = "a measurement; run with --release --ignored --nocapture"]
fn first_display_of_every_screen_with_two_thousand_battles() {
    let folder = tempdir().unwrap();
    let path = folder.path().join("display.sqlite3");
    let database = Database::initialize(path.clone()).unwrap();
    let now = Utc::now().timestamp_millis();
    // Nine battles an evening, an evening every day, the last one a day ago.
    let evenings = BATTLES / 9;
    for index in 0..BATTLES {
        let mut value = full_replay_battle(&format!("display-{index:04}"));
        value.battle_time = now - (evenings - index / 9 + 1) * 24 * HOUR + (index % 9) * HOUR / 6;
        value.battle_time_source = Some("metadata".to_owned());
        let vehicle = 1 + (index * 7) % 12;
        value.wg_tank_id = Some(vehicle);
        value.vehicle_key = format!("synth-v{vehicle}");
        value.tank_name = Some(format!("Synth {vehicle}"));
        let map = 1 + (index * 11) % 20;
        value.map_key = Some(format!("{map:02}_synthetic"));
        value.map_name = Some(format!("Synthetic {map}"));
        value.damage = Some(1_000 + (index * 37) % 3_000);
        value.moving_avg_damage = Some(2_000 + (index * 13) % 900);
        value.damage_rating = Some(40 + (index * 11) % 40);
        value.outcome = if index % 2 == 0 {
            BattleOutcome::Victory
        } else {
            BattleOutcome::Defeat
        };
        database.insert_battle(&mut value, true).unwrap();
    }
    let connection = rusqlite::Connection::open(&path).unwrap();
    connection
        .execute_batch(
            "UPDATE battles SET vehicle_tier=8+(wg_tank_id%3);
             UPDATE sessions SET status='ended', ended_at=started_at+7200000;",
        )
        .unwrap();
    let last: String = connection
        .query_row(
            "SELECT id FROM sessions ORDER BY started_at DESC LIMIT 1",
            [],
            |row| row.get(0),
        )
        .unwrap();
    let page = BattleHistoryFilter {
        vehicle_id: None,
        data_quality: HistoryDataQualityFilter::All,
        wn8_availability: HistoryWn8Filter::All,
        date_from: None,
        date_to: None,
        map_key: None,
        cursor: None,
        page_size: 50,
    };
    let battle_id = format!("display-{:04}", BATTLES - 1);
    let plate = |id: &str| {
        let session = database.session(id).unwrap();
        let tiers = database.vehicle_tiers().unwrap();
        damast::damast_session(&database, session, &tiers, None).unwrap()
    };
    let weekly = || weekly_report_view(&database, None, now, &chrono::Local).unwrap();
    let session = || {
        let row = database.session(&last).unwrap();
        summary(&database, row, None).unwrap();
        session_baseline_comparison(&database, &last, None).unwrap();
        attempts_conversion_session_report(&database, None, &last).unwrap();
        plate(&last);
    };

    measure("Overview", || {
        let row = database.session(&last).unwrap();
        summary(&database, row, None).unwrap();
        vehicle_temperatures(&database, now, None).unwrap();
        totals::recent_totals(&database, None).unwrap();
        weekly();
        vehicle_history_overview(&database, None, None).unwrap();
        plate(&last);
    });
    measure("Session", || {
        session();
        moe::moe_overview(&database).unwrap();
        moe::moe_session(&database, &last).unwrap();
    });
    measure("Tanks", || {
        vehicle_history_overview(&database, None, None).unwrap();
        totals::vehicle_form(&database, 1, now, None).unwrap();
        vehicle_history_report(&database, 1, None, None).unwrap();
    });
    measure("Tanks, Mark", || {
        moe::moe_overview(&database).unwrap();
        moe::moe_vehicle(&database, 1).unwrap();
    });
    measure("Goals", || {
        weekly();
    });
    measure("History, Sessions", || {
        damast::damast_sessions_page(&database, None, 60, None).unwrap();
        totals::history_totals(&database, None, None, None, None, &chrono::Local).unwrap();
        year_blade::blade_years(&database, &chrono::Local).unwrap();
    });
    measure("History, Battles", || {
        battle_history_page(&database, &page, None).unwrap();
        vehicle_history_overview(&database, None, None).unwrap();
        totals::history_totals(&database, None, None, None, None, &chrono::Local).unwrap();
    });
    let tiers = database.vehicle_tiers().unwrap();
    let year = chrono::Datelike::year(&Utc::now());
    measure("History, Year", || {
        year_blade::year_blade(&database, year, now, &tiers, None, &chrono::Local).unwrap();
    });
    measure("Battle", || {
        battle_detail(&database, &battle_id, None).unwrap();
        vehicle_history_overview(&database, None, None).unwrap();
        battle_timeline::battle_timeline(&database, &battle_id).unwrap();
        moe::moe_battle(&database, &battle_id).unwrap();
    });
}
