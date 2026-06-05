import type { PropsWithChildren } from "react";

type PanelProps = PropsWithChildren<{
  className?: string;
  title?: string;
}>;

export function Panel({ children, className = "", title }: PanelProps) {
  return (
    <section className={`panel ${className}`}>
      {title ? <h2>{title}</h2> : null}
      {children}
    </section>
  );
}
