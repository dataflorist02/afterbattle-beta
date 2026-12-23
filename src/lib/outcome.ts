import type { UiKey } from "../i18n/ui";
import type { BattleOutcome } from "../types";

const OUTCOME_KEYS: Record<BattleOutcome, UiKey> = {
  victory: "victory",
  defeat: "defeat",
  draw: "draw",
  unknown: "unknownResult",
};

export function outcomeKey(outcome: BattleOutcome): UiKey {
  return OUTCOME_KEYS[outcome] ?? "unknownResult";
}
