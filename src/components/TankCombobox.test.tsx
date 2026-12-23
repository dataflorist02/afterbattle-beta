import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "../i18n/language";
import { fitList } from "./Combobox";
import { TankCombobox, type TankChoice } from "./TankCombobox";

// Spec 35 D17: the tank filter as an ARIA combobox (History and Tanks).
const HOUR = 3_600_000;
const tanks: TankChoice[] = [
  { vehicleId: 1, vehicleKey: "synthetic-Alpha", tankName: "Alpha", lastBattleAt: 10 * HOUR },
  { vehicleId: 2, vehicleKey: "synthetic-Bravo", tankName: "Bravo", lastBattleAt: 30 * HOUR },
  { vehicleId: 3, vehicleKey: "synthetic-Lowe", tankName: "Löwe", lastBattleAt: 20 * HOUR },
  { vehicleId: 4, vehicleKey: "synthetic-Brick", tankName: "Brick", lastBattleAt: null },
];

/** The combobox in a parent that keeps the choice, as History and Tanks do. */
function Harness({
  initial,
  all,
  onChange,
}: {
  initial: number | null;
  all: boolean;
  onChange: (id: number | null) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <TankCombobox
      label="Czołg"
      tanks={tanks}
      value={value}
      onChange={(id) => {
        onChange(id);
        setValue(id);
      }}
      allLabel={all ? "Wszystkie" : undefined}
    />
  );
}

function setup(value: number | null = null, all = true) {
  const onChange = vi.fn();
  const view = render(
    <LanguageProvider initial="pl">
      <Harness initial={value} all={all} onChange={onChange} />
    </LanguageProvider>,
  );
  const input = screen.getByRole("combobox", { name: "Czołg" });
  return { input, onChange, view };
}

const names = () => screen.queryAllByRole("option").map((option) => option.textContent);
const press = (input: HTMLElement, key: string) => fireEvent.keyDown(input, { key });

afterEach(cleanup);

describe("TankCombobox (spec 35 D17)", () => {
  it("is a closed combobox with a list popup and the current choice as its text", () => {
    const { input } = setup(3);
    expect(input).toHaveAttribute("aria-expanded", "false");
    expect(input).toHaveAttribute("aria-autocomplete", "list");
    expect(input).toHaveAttribute("aria-haspopup", "listbox");
    expect(input).toHaveValue("Löwe");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("opens on the arrow with the last played tanks on top, never played last", () => {
    const { input } = setup();
    press(input, "ArrowDown");
    expect(input).toHaveAttribute("aria-expanded", "true");
    expect(input).toHaveAttribute("aria-controls", screen.getByRole("listbox").id);
    expect(names()).toEqual(["Wszystkie", "Bravo", "Löwe", "Alpha", "Brick"]);
  });

  it("narrows the list while typing, without regard to case or Polish and German marks", () => {
    const { input } = setup();
    fireEvent.change(input, { target: { value: "br" } });
    expect(input).toHaveAttribute("aria-expanded", "true");
    expect(names()).toEqual(["Bravo", "Brick"]);
    fireEvent.change(input, { target: { value: "LOWE" } });
    expect(names()).toEqual(["Löwe"]);
    fireEvent.change(input, { target: { value: "zzz" } });
    expect(names()).toEqual([]);
    expect(screen.getByRole("listbox")).toHaveTextContent("Brak czołgu o tej nazwie");
  });

  it("moves with the arrows and chooses with Enter", () => {
    const { input, onChange } = setup();
    fireEvent.change(input, { target: { value: "br" } });
    press(input, "ArrowDown");
    const first = screen.getByRole("option", { name: "Bravo" });
    expect(input).toHaveAttribute("aria-activedescendant", first.id);
    expect(first).toHaveAttribute("aria-selected", "true");
    press(input, "ArrowDown");
    expect(input).toHaveAttribute(
      "aria-activedescendant",
      screen.getByRole("option", { name: "Brick" }).id,
    );
    // The last option stays active on a further arrow; up goes back.
    press(input, "ArrowDown");
    expect(input).toHaveAttribute(
      "aria-activedescendant",
      screen.getByRole("option", { name: "Brick" }).id,
    );
    press(input, "ArrowUp");
    press(input, "Enter");
    expect(onChange).toHaveBeenCalledWith(2);
    expect(input).toHaveAttribute("aria-expanded", "false");
    expect(input).toHaveValue("Bravo");
  });

  it("chooses all tanks again from the first option", () => {
    const { input, onChange } = setup(1);
    press(input, "ArrowDown");
    press(input, "Home");
    press(input, "Enter");
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("closes on Esc and gives back the text of the current choice", () => {
    const { input, onChange } = setup(1);
    fireEvent.change(input, { target: { value: "br" } });
    press(input, "Escape");
    expect(input).toHaveAttribute("aria-expanded", "false");
    expect(input).toHaveValue("Alpha");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("chooses with the pointer and closes when the focus leaves", () => {
    const { input, onChange } = setup();
    press(input, "ArrowDown");
    fireEvent.mouseDown(screen.getByRole("option", { name: "Löwe" }));
    fireEvent.click(screen.getByRole("option", { name: "Löwe" }));
    expect(onChange).toHaveBeenCalledWith(3);
    press(input, "ArrowDown");
    fireEvent.blur(input);
    expect(input).toHaveAttribute("aria-expanded", "false");
  });

  it("works without an option for all tanks (Tanks)", () => {
    const { input } = setup(2, false);
    press(input, "ArrowDown");
    expect(names()).toEqual(["Bravo", "Löwe", "Alpha", "Brick"]);
    // The current choice is active when the list opens.
    expect(input).toHaveAttribute(
      "aria-activedescendant",
      screen.getByRole("option", { name: "Bravo" }).id,
    );
  });

  it("grows its list from the field above it (spec 35 D10)", () => {
    const { input } = setup();
    press(input, "ArrowDown");
    expect(screen.getByRole("listbox").style.getPropertyValue("--popup-origin")).toBe("50% 0");
  });
});

describe("the list keeps 16 px from the window's edges (spec 35 D13)", () => {
  it("opens below while it fits, otherwise on the roomier side, never past 16 px of the edge", () => {
    expect(fitList({ top: 100, bottom: 144 }, 800)).toEqual({ side: "below", maxHeight: 320 });
    // 800 − 16 − 4 − 700 = 80 px under the field, 696 − 4 − 16 = 676 above it.
    expect(fitList({ top: 656, bottom: 700 }, 800)).toEqual({ side: "above", maxHeight: 320 });
    // Little room on both sides: the roomier one, as tall as it allows.
    expect(fitList({ top: 200, bottom: 244 }, 400)).toEqual({ side: "above", maxHeight: 180 });
  });
});

describe("the list on a reversible transition (spec 35 D18)", () => {
  it("stays the same element when it closes and opens again, hidden in between", () => {
    const { input } = setup();
    press(input, "ArrowDown");
    const list = screen.getByRole("listbox");
    expect(list).toHaveClass("popup-motion");
    press(input, "Escape");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(list).toBeInTheDocument();
    expect(list).toHaveAttribute("hidden");
    press(input, "ArrowDown");
    expect(screen.getByRole("listbox")).toBe(list);
  });
});
