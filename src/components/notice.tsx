import type { ReactNode } from "react";
import { button } from "./button";

type Props = {
  title: string;
  children?: ReactNode;
  action?: { label: string; onClick: () => void };
};

/** A calm message for when there is nothing to show, with a way onward. */
export function Notice({ title, children, action }: Props) {
  return (
    <div role="status">
      <p className="text-lead font-semibold">{title}</p>
      {children && <p className="mt-1 text-quiet">{children}</p>}
      {action && (
        <button type="button" onClick={action.onClick} className={button("primary", "mt-4")}>
          {action.label}
        </button>
      )}
    </div>
  );
}
