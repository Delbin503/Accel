import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import type { LucideIcon } from "lucide-react";
import { cn } from "../../lib/utils";

/* ──────────────────────────────────────────────────────────────────────────
   MobileTabBar — the main navigation of the mobile / tablet app shell.

   variant="bottom"  phone: a bar along the bottom edge, one equal-width tab
                     per destination, clear of the home indicator
                     (safe-area-inset-bottom).
   variant="rail"    tablet: a narrow vertical rail on the left edge, so the
                     content gets the full height in a split view.

   Each tab is a real <button> with aria-current="page" on the active one, a
   pill behind the icon for the active state and an optional count badge.
   Touch targets are at least 48px tall.
   ────────────────────────────────────────────────────────────────────────── */

const mobileTabBarVariants = cva("flex shrink-0 border-border bg-background/90 backdrop-blur-xl", {
  variants: {
    variant: {
      bottom: "w-full items-stretch justify-around border-t px-2 pt-1 pb-[max(env(safe-area-inset-bottom),0.5rem)]",
      rail: "h-full w-20 flex-col items-center gap-2 border-r px-2 pt-[max(env(safe-area-inset-top),1rem)] pb-4",
    },
  },
  defaultVariants: { variant: "bottom" },
});

const mobileTabBarItemVariants = cva(
  "group/tab relative flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg font-semibold text-muted-foreground outline-none transition-colors duration-[var(--duration-fast)] focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:text-primary-ink hover:text-foreground aria-[current=page]:hover:text-primary-ink",
  {
    variants: {
      variant: {
        bottom: "flex-1 text-2xs",
        rail: "w-16 py-1 text-2xs",
      },
    },
    defaultVariants: { variant: "bottom" },
  }
);

type MobileTabBarVariant = NonNullable<VariantProps<typeof mobileTabBarVariants>["variant"]>;

const MobileTabBarContext = React.createContext<MobileTabBarVariant>("bottom");

/* ─── Root ─────────────────────────────────────────────────────────────── */

export interface MobileTabBarProps
  extends React.HTMLAttributes<HTMLElement>,
    VariantProps<typeof mobileTabBarVariants> {}

function MobileTabBar({ variant, className, children, ...props }: MobileTabBarProps) {
  const v = variant ?? "bottom";
  return (
    <MobileTabBarContext.Provider value={v}>
      <nav data-slot="mobile-tab-bar" data-variant={v} className={cn(mobileTabBarVariants({ variant: v }), className)} {...props}>
        {children}
      </nav>
    </MobileTabBarContext.Provider>
  );
}

/* ─── Tab ──────────────────────────────────────────────────────────────── */

export interface MobileTabBarItemProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: LucideIcon;
  label: string;
  /** The current destination — sets aria-current="page" and the active pill. */
  active?: boolean;
  /** Unread / needs-action count. Hidden at 0; shows "99+" above 99. */
  badge?: number;
}

function MobileTabBarItem({ icon: Icon, label, active, badge, className, ...props }: MobileTabBarItemProps) {
  const variant = React.useContext(MobileTabBarContext);
  const count = badge && badge > 0 ? (badge > 99 ? "99+" : String(badge)) : null;
  return (
    <button
      data-slot="mobile-tab-bar-item"
      type="button"
      aria-current={active ? "page" : undefined}
      aria-label={count ? `${label}, ${count} new` : undefined}
      className={cn(mobileTabBarItemVariants({ variant }), className)}
      {...props}
    >
      <span
        data-slot="mobile-tab-bar-item-icon"
        className="relative flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-[var(--duration-normal)] ease-standard group-aria-[current=page]/tab:bg-primary/10"
      >
        <Icon className="size-5" aria-hidden />
        {count && (
          <span
            data-slot="mobile-tab-bar-item-badge"
            className="absolute top-0 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-severity-critical px-1 text-3xs font-bold text-status-foreground ring-2 ring-background"
          >
            {count}
          </span>
        )}
      </span>
      <span data-slot="mobile-tab-bar-item-label">{label}</span>
    </button>
  );
}

export { MobileTabBar, MobileTabBarItem };
