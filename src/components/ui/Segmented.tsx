import type { ReactNode } from "react";
import styles from "./Segmented.module.css";

interface Option<T> {
  value: T;
  label: ReactNode;
  title?: string;
}

interface SegmentedProps<T> {
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
  label: string;
  stretch?: boolean;
}

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
  stretch,
}: SegmentedProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={[styles.root, stretch && styles.stretch].filter(Boolean).join(" ")}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          title={o.title}
          className={styles.option}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
