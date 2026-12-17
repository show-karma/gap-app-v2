/**
 * Bulk-write brake for one open app. Writes an app makes on its own, faster
 * than a person clicks, pause behind a confirmation Karma draws (the app
 * cannot draw or answer it). The viewer's answer holds until the app is
 * reopened.
 */
export type WriteGuardVerdict = "proceed" | "confirm" | "refuse";

export interface WriteGuardOptions {
  readonly threshold: number;
  readonly windowMs: number;
}

export const DEFAULT_WRITE_GUARD: WriteGuardOptions = { threshold: 20, windowMs: 10_000 };

export class WriteGuard {
  private readonly started: number[] = [];
  private decision: "ask" | "allowed" | "blocked" = "ask";

  constructor(
    private readonly options: WriteGuardOptions = DEFAULT_WRITE_GUARD,
    private readonly now: () => number = Date.now
  ) {}

  /** What to do with a write about to start; a proceeding write is counted. */
  check(): WriteGuardVerdict {
    if (this.decision === "blocked") return "refuse";
    if (this.decision === "allowed") return "proceed";
    const since = this.now() - this.options.windowMs;
    while (this.started.length && this.started[0] <= since) this.started.shift();
    if (this.started.length >= this.options.threshold) return "confirm";
    this.started.push(this.now());
    return "proceed";
  }

  allow(): void {
    this.decision = "allowed";
  }

  block(): void {
    this.decision = "blocked";
  }
}
