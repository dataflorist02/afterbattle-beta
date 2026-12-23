/** One option as a row (spec 38, stage 3): its name, one line about it, and its control. */
import { useId } from "react";
import type { ReactNode } from "react";

export function Setting({
  label,
  description,
  children,
  below = null,
}: {
  label: string;
  description: ReactNode;
  /** The control on the right: a switch or text actions. */
  children?: ReactNode;
  /** What belongs under the line: numbers, folders found. */
  below?: ReactNode;
}) {
  const id = useId();
  return (
    <div className="setting" role="group" aria-labelledby={id}>
      <div className="setting-text">
        <h2 id={id} className="setting-label">
          {label}
        </h2>
        <p className="setting-desc">{description}</p>
        {below}
      </div>
      {children && <div className="setting-control">{children}</div>}
    </div>
  );
}

/** A switch with a target of 44 px around it. */
export function Switch({
  label,
  checked,
  disabled = false,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="switch-target">
      <input
        type="checkbox"
        className="switch"
        aria-label={label}
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}
