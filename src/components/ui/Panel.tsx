import type { HTMLAttributes, ReactNode } from "react";
import styles from "./Panel.module.css";

interface PanelProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  title?: ReactNode;
  actions?: ReactNode;
  padded?: boolean;
}

/** Carte à bordure fine, avec en-tête optionnel. */
export function Panel({ title, actions, padded = true, className, children, ...rest }: PanelProps) {
  return (
    <section className={[styles.panel, className].filter(Boolean).join(" ")} {...rest}>
      {(title || actions) && (
        <header className={styles.header}>
          {title && <h2>{title}</h2>}
          {actions && <div className={styles.actions}>{actions}</div>}
        </header>
      )}
      <div className={padded ? styles.body : undefined}>{children}</div>
    </section>
  );
}
