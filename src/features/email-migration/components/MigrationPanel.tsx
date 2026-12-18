import { type ReactNode, useEffect, useRef } from "react";

export function MigrationPanel({
  title,
  children,
  actions,
}: {
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);

  // Each step unmounts the button that had focus, which would leave keyboard and screen reader
  // users at the top of the document.
  useEffect(() => {
    if (document.activeElement === document.body) heading.current?.focus({ preventScroll: true });
  }, []);

  return (
    <section>
      <h1
        ref={heading}
        tabIndex={-1}
        className="text-2xl font-semibold tracking-tight text-balance text-foreground outline-none"
      >
        {title}
      </h1>
      <div className="mt-2 space-y-6 text-sm leading-6 text-muted-foreground">{children}</div>
      {actions ? <div className="mt-8 flex flex-wrap items-center gap-3">{actions}</div> : null}
    </section>
  );
}

export function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="text-sm text-destructive">
      {children}
    </p>
  );
}
