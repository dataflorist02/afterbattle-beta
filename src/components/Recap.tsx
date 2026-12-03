/**
 * A template summary card (spec 30 §8): the sentences put together from the player's numbers.
 * Spec 35 P1: no fact badges (F1, F2, …) on the screen; each sentence keeps its fact ids in
 * `data-facts`, so the link between a sentence and its numbers stays in the data. Spec 31 §3:
 * the first sentence always shows, the rest opens with "Pokaż więcej · N"; the choice is one
 * preference for every screen, closed by default.
 */
import { useState } from "react";
import { useLanguage } from "../i18n/language";
import { HelpLink } from "./HelpLink";
import { Icon } from "./Icon";
import type { RecapSentence } from "../lib/recap/compose";
import { rememberRecapExpanded, storedRecapExpanded } from "../lib/recapPreference";

export function Recap({
  id,
  title,
  sentences,
}: {
  id: string;
  title: string;
  sentences: RecapSentence[];
}) {
  const { tr } = useLanguage();
  const [expanded, setExpanded] = useState(storedRecapExpanded);
  const [first, ...rest] = sentences;
  const toggle = () => {
    const next = !expanded;
    setExpanded(next);
    rememberRecapExpanded(next);
  };
  const facts = (sentence: RecapSentence) =>
    sentence.facts.length > 0 ? sentence.facts.join(" ") : undefined;
  if (!first) return null;
  const heading = `${id}-h`;
  const restId = `${id}-rest`;
  // Spec 36 B6: how the summaries are put together is an explanation, so it lives behind the
  // "?" ("Jak to działa" → Podsumowania), not in a sentence under the card.
  const note = (
    <p className="recap-note">
      <HelpLink entry="summaries" />
    </p>
  );
  return (
    <section className="section" aria-labelledby={heading}>
      <div className="card recap">
        <div className="recap-head">
          <div className="recap-lead">
            {/* Spec 35 P2: the card's name is for assistive tech; on screen the sentence is enough. */}
            <h2 id={heading} className="visually-hidden">
              {title}
            </h2>
            <p className="recap-first" data-facts={facts(first)}>
              {first.text}
            </p>
          </div>
          {rest.length > 0 && (
            <button
              type="button"
              className="recap-more"
              aria-expanded={expanded}
              aria-controls={restId}
              onClick={toggle}
            >
              {expanded ? tr("recapLess") : tr("recapMore", { count: rest.length })}
              <Icon name="chevron-down" />
            </button>
          )}
        </div>
        {rest.length > 0 ? (
          <div
            id={restId}
            className="recap-rest"
            data-open={expanded}
            inert={!expanded}
            aria-hidden={expanded ? undefined : true}
          >
            <div className="recap-rest-inner">
              <ol className="recap-list">
                {rest.map((sentence) => (
                  <li key={sentence.facts.join("-") || sentence.text} data-facts={facts(sentence)}>
                    {sentence.text}
                  </li>
                ))}
              </ol>
              {note}
            </div>
          </div>
        ) : (
          note
        )}
      </div>
    </section>
  );
}
