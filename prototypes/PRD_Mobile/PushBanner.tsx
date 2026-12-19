import * as React from "react";
import { cn } from "@accel/ui/lib/utils";
import { ItemButton } from "@accel/ui/components/ui/item";
import type { MobileAlert } from "./data";
import { SEVERITY_LABEL } from "./data";

/* The Accel mark (from assets/accel-logo-dark.svg) — the app icon on the notification and rail. */
const MARK_PATHS = [
  "M32.4233 7.64709L12.3529 41.2141H24.3408C28.2487 31.3687 32.1165 27.548 40.5882 22.3275L32.4233 7.64709Z",
  "M53.3717 26.2863C38.6929 28.3662 32.7562 33.384 25.3305 47.6471C28.9353 33.8212 33.1949 28.603 44.0521 24.0595C47.9968 24.51 50.0182 25.0238 53.3717 26.2863Z",
  "M37.5367 34.7811L40.4233 40.5543H50.815L45.1243 30.7399C42.2301 31.7791 40.5668 32.6701 37.5367 34.7811Z",
];

export function AppIcon({ className = "size-9" }: { className?: string }) {
  return (
    <span data-slot="mobile-app-icon" className={cn("flex shrink-0 items-center justify-center rounded-xl bg-media", className)}>
      <svg viewBox="12 7 42 41" aria-hidden className="size-2/3 fill-brand-mark">
        {MARK_PATHS.map((d) => <path key={d} d={d} />)}
      </svg>
    </span>
  );
}

/**
 * PROTOTYPE stand-in for an OS push notification — what the operator sees on
 * the lock screen or over another app. Tapping it opens the alert.
 */
export function PushBanner({ alert, onOpen, onClose }: { alert: MobileAlert | null; onOpen: (id: string) => void; onClose: () => void }) {
  React.useEffect(() => {
    if (!alert) return;
    const t = window.setTimeout(onClose, 7000);
    return () => window.clearTimeout(t);
  }, [alert, onClose]);

  if (!alert) return null;
  return (
    <div
      data-slot="mobile-push-banner"
      role="status"
      className="absolute inset-x-2 top-[calc(var(--safe-top)+0.25rem)] z-[var(--z-toast)] mx-auto max-w-md animate-in duration-[var(--duration-slow)] fade-in-0 slide-in-from-top-6"
    >
      <ItemButton
        variant="plain"
        onClick={() => {
          onOpen(alert.id);
          onClose();
        }}
        className="items-start gap-3 rounded-3xl border border-border bg-card/90 p-3 shadow-floating backdrop-blur-xl"
      >
        <AppIcon />
        <span data-slot="mobile-push-banner-body" className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span data-slot="mobile-push-banner-top" className="flex items-center gap-2 text-xs text-muted-foreground">
            <span data-slot="mobile-push-banner-app" className="font-semibold tracking-wide uppercase">Accel</span>
            <span data-slot="mobile-push-banner-time" className="ml-auto">now</span>
          </span>
          <span data-slot="mobile-push-banner-title" className="text-md font-semibold text-foreground">
            {SEVERITY_LABEL[alert.severity]} · {alert.siteDisplay}
          </span>
          <span data-slot="mobile-push-banner-text" className="line-clamp-2 text-sm text-foreground">{alert.title}</span>
        </span>
      </ItemButton>
    </div>
  );
}
