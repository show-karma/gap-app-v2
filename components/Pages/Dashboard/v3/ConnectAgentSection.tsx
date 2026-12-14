import { Sparkles } from "lucide-react";
import { Link } from "@/src/components/navigation/Link";
import { PAGES } from "@/utilities/pages";
import { cn } from "@/utilities/tailwind";
import { BTN_BASE, BTN_OUTLINE, BTN_SM, THUMB_BASE } from "./soft-classes";

export function ConnectAgentSection() {
  return (
    <section
      aria-labelledby="connect-agent-title"
      className="flex flex-col gap-4 rounded-sf-card border border-sf-line bg-sf-card p-5 sm:flex-row sm:items-center"
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <div className={cn(THUMB_BASE, "h-9 w-9 flex-none rounded-[10px]")}>
          <Sparkles aria-hidden className="h-[18px] w-[18px]" />
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <h2
            id="connect-agent-title"
            className="m-0 text-[14.5px] font-[650] tracking-[-0.01em] text-sf-heading"
          >
            Connect your agent
          </h2>
          <p className="m-0 text-[12.5px] leading-[1.5] text-sf-muted">
            Connect your AI agent to Karma to review applications, track milestones, leave comments,
            and take any action you can take in the app.
          </p>
        </div>
      </div>
      <Link
        href={PAGES.MCP_CONNECT}
        className={cn(BTN_BASE, BTN_SM, BTN_OUTLINE, "self-start sm:self-auto")}
      >
        Connect an agent
      </Link>
    </section>
  );
}
