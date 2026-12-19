import * as React from "react";
import { BatteryFull, Moon, Signal, Smartphone, Sun, Tablet, Wifi } from "lucide-react";
import { cn } from "@accel/ui/lib/utils";
import { Button } from "@accel/ui/components/ui/button";
import { SegmentedControl, SegmentedControlItem } from "@accel/ui/components/ui/segmented-control";
import { useTheme } from "@/providers/theme-context";

/* ──────────────────────────────────────────────────────────────────────────
   PROTOTYPE-ONLY presentation chrome — not product UI, never promoted.

   On a desktop browser the app renders inside a device at its real point size
   (iPhone 16: 393×852, iPad Air: 820×1180 / 1180×820), scaled down to fit
   the window without changing its aspect ratio. On a real phone or tablet
   (coarse pointer, ≤1024px) — or with ?frame=0 — it fills the viewport and
   uses the device's own safe areas.

   The screen element has a transform, so `fixed` sheets, overlays and toasts
   inside it are positioned against the screen, not the browser window.
   Sheets portal into it via `useDevice().container`.
   ────────────────────────────────────────────────────────────────────────── */

export type Device = "phone" | "tablet" | "tablet-landscape";
export type LayoutClass = "compact" | "regular";

const SIZES: Record<Device, { w: number; h: number; top: number; bottom: number }> = {
  phone: { w: 393, h: 852, top: 54, bottom: 34 },
  tablet: { w: 820, h: 1180, top: 24, bottom: 20 },
  "tablet-landscape": { w: 1180, h: 820, top: 24, bottom: 20 },
};

interface DeviceContextValue {
  container: HTMLElement | null;
  layout: LayoutClass;
  framed: boolean;
}

const DeviceContext = React.createContext<DeviceContextValue>({ container: null, layout: "compact", framed: false });

// eslint-disable-next-line react-refresh/only-export-components -- context hook, prototype-only
export function useDevice() {
  return React.useContext(DeviceContext);
}

function shouldFill(): boolean {
  try {
    if (new URLSearchParams(window.location.search).get("frame") === "0") return true;
    return window.matchMedia("(max-width: 1024px) and (pointer: coarse)").matches;
  } catch {
    return false;
  }
}

/** compact below 700pt wide (phones), regular above (tablets) — like iOS size classes. */
function useLayoutClass(el: HTMLElement | null): LayoutClass {
  const [layout, setLayout] = React.useState<LayoutClass>("compact");
  React.useEffect(() => {
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setLayout(entry.contentRect.width >= 700 ? "regular" : "compact"));
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return layout;
}

export function DeviceFrame({ children }: { children: React.ReactNode }) {
  const [fill] = React.useState(shouldFill);
  const [device, setDevice] = React.useState<Device>("phone");
  const [screen, setScreen] = React.useState<HTMLDivElement | null>(null);
  const stageRef = React.useRef<HTMLDivElement>(null);
  const layout = useLayoutClass(screen);
  const { theme, toggleTheme } = useTheme();
  const size = SIZES[device];

  /* Scale the device to fit the stage; the sizes go in as CSS variables (set on
     the element, not inline styles) so the classes below stay static. */
  React.useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage || fill) return;
    const fit = () => {
      const bezel = device === "phone" ? 24 : 36;
      const scale = Math.min(1, (stage.clientWidth - 48) / (size.w + bezel), (stage.clientHeight - 48) / (size.h + bezel));
      stage.style.setProperty("--frame-w", `${size.w}px`);
      stage.style.setProperty("--frame-h", `${size.h}px`);
      stage.style.setProperty("--frame-scale", String(Math.max(0.3, scale)));
      stage.style.setProperty("--safe-top", `${size.top}px`);
      stage.style.setProperty("--safe-bottom", `${size.bottom}px`);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [fill, size, device]);

  const ctx = React.useMemo(() => ({ container: screen, layout, framed: !fill }), [screen, layout, fill]);

  if (fill) {
    return (
      <DeviceContext.Provider value={ctx}>
        <div
          ref={setScreen}
          data-slot="device-frame-fill"
          className="relative h-dvh w-full overflow-hidden bg-background [--safe-bottom:env(safe-area-inset-bottom)] [--safe-top:env(safe-area-inset-top)] [transform:translateZ(0)]"
        >
          {children}
        </div>
      </DeviceContext.Provider>
    );
  }

  const isPhone = device === "phone";
  return (
    <DeviceContext.Provider value={ctx}>
      <div data-slot="device-frame" className="flex h-dvh flex-col bg-muted/40">
        <header data-slot="device-frame-toolbar" className="flex h-14 shrink-0 items-center gap-3 border-b border-border bg-background px-4">
          <div data-slot="device-frame-title" className="flex min-w-0 flex-col">
            <span data-slot="device-frame-name" className="truncate text-md font-semibold text-foreground">Accel Mobile</span>
            <span data-slot="device-frame-caption" className="truncate text-xs text-muted-foreground">Phase 2 prototype · alerts and incident cases on the go</span>
          </div>
          <div data-slot="device-frame-spacer" className="flex-1" />
          <SegmentedControl
            type="single"
            value={device}
            onValueChange={(v) => v && setDevice(v as Device)}
            aria-label="Preview device"
            className="rounded-lg bg-muted p-0.5"
          >
            <SegmentedControlItem value="phone" aria-label="Phone">
              <Smartphone /> <span data-slot="device-frame-option" className="hidden sm:inline">Phone</span>
            </SegmentedControlItem>
            <SegmentedControlItem value="tablet" aria-label="Tablet portrait">
              <Tablet /> <span data-slot="device-frame-option" className="hidden sm:inline">Tablet</span>
            </SegmentedControlItem>
            <SegmentedControlItem value="tablet-landscape" aria-label="Tablet landscape">
              <Tablet className="rotate-90" /> <span data-slot="device-frame-option" className="hidden sm:inline">Landscape</span>
            </SegmentedControlItem>
          </SegmentedControl>
          <Button variant="outline" size="icon" onClick={toggleTheme} aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}>
            {theme === "dark" ? <Sun /> : <Moon />}
          </Button>
        </header>

        <div ref={stageRef} data-slot="device-frame-stage" className="flex min-h-0 flex-1 items-center justify-center overflow-hidden">
          {/* Layout box at the scaled size, so centring works; the device inside is drawn at its real size and scaled. */}
          <div
            data-slot="device-frame-box"
            className={cn(
              "relative h-[calc((var(--frame-h)+2*var(--bezel))*var(--frame-scale))] w-[calc((var(--frame-w)+2*var(--bezel))*var(--frame-scale))]",
              isPhone ? "[--bezel:12px]" : "[--bezel:18px]"
            )}
          >
            <div
              data-slot="device-frame-bezel"
              className={cn(
                "absolute top-0 left-0 origin-top-left scale-[var(--frame-scale)] bg-media shadow-modal ring-1 ring-border",
                "h-[calc(var(--frame-h)+2*var(--bezel))] w-[calc(var(--frame-w)+2*var(--bezel))] p-[var(--bezel)]",
                isPhone ? "rounded-[3.6rem]" : "rounded-[2.4rem]"
              )}
            >
              <div
                ref={setScreen}
                data-slot="device-frame-screen"
                className={cn(
                  "relative h-[var(--frame-h)] w-[var(--frame-w)] overflow-hidden bg-background [transform:translateZ(0)]",
                  isPhone ? "rounded-[2.9rem]" : "rounded-[1.5rem]"
                )}
              >
                {children}
                <StatusBar phone={isPhone} />
                <div
                  data-slot="device-frame-home-indicator"
                  aria-hidden
                  className={cn("pointer-events-none absolute bottom-2 left-1/2 z-[var(--z-tooltip)] h-1 -translate-x-1/2 rounded-full bg-foreground/70", isPhone ? "w-32" : "w-44")}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </DeviceContext.Provider>
  );
}

/** The OS status bar — decoration only, hidden from assistive tech. */
function StatusBar({ phone }: { phone: boolean }) {
  return (
    <div
      data-slot="device-frame-status-bar"
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-x-0 top-0 z-[var(--z-tooltip)] flex items-center justify-between font-semibold text-foreground",
        phone ? "h-[54px] px-8 pt-1 text-md" : "h-6 px-5 text-xs"
      )}
    >
      <span data-slot="device-frame-clock">9:41</span>
      {phone && <span data-slot="device-frame-island" className="absolute top-3 left-1/2 h-8 w-28 -translate-x-1/2 rounded-full bg-media" />}
      <span data-slot="device-frame-indicators" className="flex items-center gap-1.5">
        <Signal className={phone ? "size-4" : "size-3"} />
        <Wifi className={phone ? "size-4" : "size-3"} />
        <BatteryFull className={phone ? "size-5" : "size-4"} />
      </span>
    </div>
  );
}
