/**
 * Views of one screen as its title (spec 38, 2A: History, Settings): the chosen one is lit, the
 * arrows move between them. The screen's own name stays for readers. Every view draws its own
 * head, so after a change the focus goes to the new head's tab.
 */
import { useCallback, type KeyboardEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";

const tabId = (name: string, value: string) => `tab-${name}-${value}`;

export function TitleTabs<T extends string>({
  name,
  title,
  tabs,
  value,
  onChange,
}: {
  /** Makes the ids of the tabs and of their panel. */
  name: string;
  title: string;
  tabs: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const choose = useCallback(
    (next: T) => {
      flushSync(() => onChange(next));
      document.getElementById(tabId(name, next))?.focus();
    },
    [name, onChange],
  );
  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const count = tabs.length;
    const target = {
      ArrowRight: (index + 1) % count,
      ArrowLeft: (index + count - 1) % count,
      Home: 0,
      End: count - 1,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    choose(tabs[target].value);
  };
  return (
    <>
      <h1 className="visually-hidden">{title}</h1>
      <div role="tablist" aria-label={title} className="title title-tabs">
        {tabs.map((tab, index) => (
          <button
            key={tab.value}
            id={tabId(name, tab.value)}
            type="button"
            role="tab"
            aria-selected={tab.value === value}
            aria-controls={`panel-${name}`}
            tabIndex={tab.value === value ? 0 : -1}
            onClick={() => choose(tab.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>
    </>
  );
}

/** What stands under the head of the chosen view. */
export function TabPanel({
  name,
  value,
  children,
}: {
  name: string;
  value: string;
  children: ReactNode;
}) {
  return (
    <div
      id={`panel-${name}`}
      role="tabpanel"
      aria-labelledby={tabId(name, value)}
      className="tab-panel"
    >
      {children}
    </div>
  );
}
