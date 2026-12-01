import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { NBSP } from "./format";
import { dateInWords, dateWithYear, dayPart, relativeDay, sessionDay } from "./dates";

// Spec 35 §4d: "dziś", "wczoraj", "przedwczoraj", then "17 listopada" (the month in the
// genitive), the year only when it is not this year; the day ends at local midnight. The tests
// run in Warsaw time, whatever the machine's zone, so midnight and the clock changes are real.
let zone: string | undefined;
beforeAll(() => {
  zone = process.env.TZ;
  process.env.TZ = "Europe/Warsaw";
});
afterAll(() => {
  if (zone === undefined) delete process.env.TZ;
  else process.env.TZ = zone;
});

/** A local time in Warsaw. */
const at = (year: number, month: number, day: number, hour = 12, minute = 0) =>
  new Date(year, month - 1, day, hour, minute).getTime();

describe("relative days (spec 35 §4d)", () => {
  const now = at(2026, 11, 25, 20);

  it("says today, yesterday and the day before, then the date", () => {
    expect(relativeDay(at(2026, 11, 25, 9), now, "pl")).toBe("dziś");
    expect(relativeDay(at(2026, 11, 24, 9), now, "pl")).toBe("wczoraj");
    expect(relativeDay(at(2026, 11, 23, 9), now, "pl")).toBe("przedwczoraj");
    expect(relativeDay(at(2026, 11, 17, 9), now, "pl")).toBe(`17${NBSP}listopada`);
    expect(relativeDay(at(2026, 1, 3, 9), now, "pl")).toBe(`3${NBSP}stycznia`);
    expect(relativeDay(at(2026, 11, 25, 9), now, "en")).toBe("today");
    expect(relativeDay(at(2026, 11, 24, 9), now, "en")).toBe("yesterday");
    expect(relativeDay(at(2026, 11, 23, 9), now, "en")).toBe(`23${NBSP}November`);
  });

  it("adds the year only when it is not this year", () => {
    const january = at(2027, 1, 2, 10);
    expect(relativeDay(at(2026, 12, 31, 22), january, "pl")).toBe("przedwczoraj");
    expect(relativeDay(at(2026, 12, 30, 22), january, "pl")).toBe(`30${NBSP}grudnia${NBSP}2026`);
    expect(relativeDay(at(2026, 12, 30, 22), january, "en")).toBe(`30${NBSP}December${NBSP}2026`);
  });

  it("turns the day at local midnight", () => {
    expect(relativeDay(at(2026, 11, 24, 23, 59), at(2026, 11, 25, 0, 1), "pl")).toBe("wczoraj");
    expect(relativeDay(at(2026, 11, 25, 0, 0), at(2026, 11, 25, 23, 59), "pl")).toBe("dziś");
  });

  it("counts calendar days across the clock changes", () => {
    // 29.03.2026: 02:00 → 03:00, the day has 23 hours.
    expect(relativeDay(at(2026, 3, 28, 12), at(2026, 3, 29, 12), "pl")).toBe("wczoraj");
    expect(relativeDay(at(2026, 3, 28, 1), at(2026, 3, 29, 23, 30), "pl")).toBe("wczoraj");
    expect(relativeDay(at(2026, 3, 29, 0, 30), at(2026, 3, 29, 23, 30), "pl")).toBe("dziś");
    // 25.10.2026: 03:00 → 02:00, the day has 25 hours.
    expect(relativeDay(at(2026, 10, 25, 0, 30), at(2026, 10, 25, 23, 59), "pl")).toBe("dziś");
    expect(relativeDay(at(2026, 10, 24, 23, 30), at(2026, 10, 25, 23, 30), "pl")).toBe("wczoraj");
    expect(relativeDay(at(2026, 10, 24, 0, 10), at(2026, 10, 25, 23, 50), "pl")).toBe("wczoraj");
    expect(relativeDay(at(2026, 10, 23, 23, 50), at(2026, 10, 25, 0, 10), "pl")).toBe(
      "przedwczoraj",
    );
  });
});

describe("dates in words (author, 25.11: the year only when it is not this year)", () => {
  const now = at(2026, 11, 25, 20);

  it("leaves out this year's number and writes any other year", () => {
    expect(dateInWords(at(2026, 11, 19, 18), now, "pl")).toBe(`19${NBSP}listopada`);
    expect(dateInWords(at(2026, 1, 1, 0, 30), now, "pl")).toBe(`1${NBSP}stycznia`);
    expect(dateInWords(at(2025, 11, 19, 18), now, "pl")).toBe(`19${NBSP}listopada${NBSP}2025`);
    expect(dateInWords(at(2025, 12, 31, 23, 30), now, "pl")).toBe(`31${NBSP}grudnia${NBSP}2025`);
    expect(dateInWords(at(2026, 11, 19, 18), now, "en")).toBe(`19${NBSP}November`);
    expect(dateInWords(at(2025, 11, 19, 18), now, "en")).toBe(`19${NBSP}November${NBSP}2025`);
  });

  it("takes the year from the local calendar, not from UTC", () => {
    // 1 January 2026, 00:30 in Warsaw is still 2025 in UTC.
    expect(dateInWords(at(2026, 1, 1, 0, 30), at(2026, 6, 1), "pl")).toBe(`1${NBSP}stycznia`);
    expect(dateInWords(at(2025, 12, 31, 23, 30), at(2026, 1, 1, 0, 10), "pl")).toBe(
      `31${NBSP}grudnia${NBSP}2025`,
    );
  });

  it("always writes the year for the card: a saved picture outlives the year", () => {
    expect(dateWithYear(at(2026, 11, 21, 18), "pl")).toBe(`21${NBSP}listopada${NBSP}2026`);
    expect(dateWithYear(at(2025, 11, 21, 18), "pl")).toBe(`21${NBSP}listopada${NBSP}2025`);
    expect(dateWithYear(at(2026, 11, 21, 18), "en")).toBe(`21${NBSP}November${NBSP}2026`);
  });
});

describe("the day of a session (spec 35 §4d)", () => {
  const now = at(2026, 11, 25, 20);

  it("says today's and yesterday's session, else the session of a date", () => {
    expect(sessionDay(at(2026, 11, 25, 18), now, "pl")).toBe("dzisiejsza sesja");
    expect(sessionDay(at(2026, 11, 24, 18), now, "pl")).toBe("wczorajsza sesja");
    expect(sessionDay(at(2026, 11, 23, 18), now, "pl")).toBe("przedwczorajsza sesja");
    expect(sessionDay(at(2026, 11, 17, 18), now, "pl")).toBe(`sesja z${NBSP}17${NBSP}listopada`);
    expect(sessionDay(at(2026, 11, 25, 18), now, "en")).toBe("today's session");
    expect(sessionDay(at(2026, 11, 24, 18), now, "en")).toBe("yesterday's session");
    expect(sessionDay(at(2026, 11, 17, 18), now, "en")).toBe(`the session of 17${NBSP}November`);
  });
});

describe("the part of the day (spec 35 P9)", () => {
  it("names the morning, the afternoon, the evening and the night by the local hour", () => {
    expect(
      [5, 11, 12, 17, 18, 22, 23, 4].map((hour) => dayPart(at(2026, 11, 25, hour), "pl")),
    ).toEqual([
      "rano",
      "rano",
      "po południu",
      "po południu",
      "wieczorem",
      "wieczorem",
      "w nocy",
      "w nocy",
    ]);
    expect(dayPart(at(2026, 11, 25, 20), "en")).toBe("in the evening");
  });
});
