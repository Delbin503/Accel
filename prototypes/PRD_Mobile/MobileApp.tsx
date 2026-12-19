import * as React from "react";
import { Toaster } from "sonner";
import { Bell, BriefcaseBusiness, MousePointerClick, Settings } from "lucide-react";
import { cn } from "@accel/ui/lib/utils";
import { MobileTabBar, MobileTabBarItem } from "@accel/ui/components/layout/MobileTabBar";
import { EmptyState } from "@accel/ui/components/shared/EmptyState";
import { useTheme } from "@/providers/theme-context";
import { ALERTS, ME } from "./data";
import { needsMe, useMobileStore } from "./store";
import { useDevice } from "./DeviceFrame";
import { AlertsScreen } from "./AlertsScreen";
import { AlertDetail } from "./AlertDetail";
import { CaseDetail, CasesScreen } from "./CasesScreen";
import { SettingsScreen } from "./SettingsScreen";
import { SignInScreen } from "./SignInScreen";
import { RaiseCaseSheet } from "./RaiseCaseSheet";
import { AppIcon, PushBanner } from "./PushBanner";
import type { ForcedState } from "./StateTester";

type Tab = "alerts" | "cases" | "settings";

/**
 * The app shell. Phone (compact): one screen at a time, bottom tab bar, detail
 * screens push in from the right. Tablet (regular): a navigation rail and a
 * list + detail split view, so the list never disappears.
 */
export function MobileApp(props: { forced: ForcedState; onRetry: () => void; pushSignal: number }) {
  const signedIn = useMobileStore((s) => s.signedIn);
  const { layout } = useDevice();
  const { theme } = useTheme();
  /* Signed out: only the Sign In screen. Signing in mounts a fresh app on Alerts. */
  if (!signedIn) {
    return (
      <div data-slot="mobile-app" data-layout={layout} className="h-full">
        <SignInScreen />
        <Toaster position="top-center" theme={theme} offset="calc(var(--safe-top) + 8px)" mobileOffset="calc(var(--safe-top) + 8px)" />
      </div>
    );
  }
  return <SignedInApp {...props} />;
}

function SignedInApp({ forced, onRetry, pushSignal }: { forced: ForcedState; onRetry: () => void; pushSignal: number }) {
  const { layout } = useDevice();
  const { theme } = useTheme();
  const compact = layout === "compact";
  const [tab, setTab] = React.useState<Tab>("alerts");
  const [alertId, setAlertId] = React.useState<string | null>(null);
  const [caseId, setCaseId] = React.useState<string | null>(null);
  const [raise, setRaise] = React.useState<{ open: boolean; alertId: string | null; n: number }>({ open: false, alertId: null, n: 0 });
  const startRaise = (alertId: string | null) => setRaise((r) => ({ open: true, alertId, n: r.n + 1 }));
  const [pushId, setPushId] = React.useState<string | null>(null);

  const metas = useMobileStore((s) => s.alerts);
  const cases = useMobileStore((s) => s.cases);
  const pushOn = useMobileStore((s) => s.prefs.push);
  const alertBadge = ALERTS.filter((a) => needsMe(a.id, a.urgent, metas)).length;
  const caseBadge = cases.filter((c) => c.assignedTo.name === ME.name && c.status === "open").length;

  /* A push arrives a few seconds after launch, and whenever the tester sends one. */
  React.useEffect(() => {
    if (!pushOn) return;
    const delay = pushSignal === 0 ? 3500 : 0;
    const t = window.setTimeout(() => {
      const next = ALERTS.find((a) => needsMe(a.id, a.urgent, useMobileStore.getState().alerts)) ?? ALERTS[0];
      setPushId(next.id);
    }, delay);
    return () => window.clearTimeout(t);
  }, [pushSignal, pushOn]);
  const closePush = React.useCallback(() => setPushId(null), []);

  const openAlert = (id: string) => {
    setTab("alerts");
    setAlertId(id);
  };
  const openCase = (id: string) => {
    setTab("cases");
    setCaseId(id);
  };
  const goTab = (t: Tab) => {
    /* Tapping the current tab again pops back to its root, like iOS. */
    if (t === tab) {
      if (t === "alerts") setAlertId(null);
      if (t === "cases") setCaseId(null);
    }
    setTab(t);
  };

  const tabs = (
    <>
      <MobileTabBarItem icon={Bell} label="Alerts" badge={alertBadge} active={tab === "alerts"} onClick={() => goTab("alerts")} />
      <MobileTabBarItem icon={BriefcaseBusiness} label="Cases" badge={caseBadge} active={tab === "cases"} onClick={() => goTab("cases")} />
      <MobileTabBarItem icon={Settings} label="Settings" active={tab === "settings"} onClick={() => goTab("settings")} />
    </>
  );

  const alertList = <AlertsScreen forced={forced} selectedId={compact ? null : alertId} onOpen={setAlertId} onRetry={onRetry} />;
  const caseList = (
    <CasesScreen forced={forced} selectedId={compact ? null : caseId} onOpen={setCaseId} onNew={() => startRaise(null)} onRetry={onRetry} />
  );
  const alertDetail = alertId && (
    <AlertDetail key={alertId} alertId={alertId} onBack={compact ? () => setAlertId(null) : undefined} onOpenCase={openCase} onRaise={startRaise} />
  );
  const caseDetail = caseId && <CaseDetail key={caseId} caseId={caseId} onBack={compact ? () => setCaseId(null) : undefined} onOpenAlert={openAlert} />;

  const sheets = (
    <>
      <RaiseCaseSheet key={raise.n} open={raise.open} alertId={raise.alertId} onOpenChange={(open) => setRaise((r) => ({ ...r, open }))} onCreated={openCase} />
      <PushBanner alert={pushId ? (ALERTS.find((a) => a.id === pushId) ?? null) : null} onOpen={openAlert} onClose={closePush} />
      <Toaster position="top-center" theme={theme} offset="calc(var(--safe-top) + 8px)" mobileOffset="calc(var(--safe-top) + 8px)" />
    </>
  );

  if (compact) {
    const pushed = (tab === "alerts" && alertDetail) || (tab === "cases" && caseDetail) || null;
    return (
      <div data-slot="mobile-app" data-layout="compact" className="flex h-full flex-col">
        <main data-slot="mobile-app-main" className="relative min-h-0 flex-1 overflow-hidden">
          {pushed ? (
            <div data-slot="mobile-app-pushed" className="h-full animate-in duration-[var(--duration-slow)] ease-emphasized slide-in-from-right-1/3 fade-in-0">
              {pushed}
            </div>
          ) : tab === "alerts" ? (
            alertList
          ) : tab === "cases" ? (
            caseList
          ) : (
            <SettingsScreen />
          )}
        </main>
        {!pushed && (
          <MobileTabBar aria-label="Main" className="pb-[max(var(--safe-bottom),0.5rem)]">
            {tabs}
          </MobileTabBar>
        )}
        {sheets}
      </div>
    );
  }

  return (
    <div data-slot="mobile-app" data-layout="regular" className="flex h-full">
      <MobileTabBar variant="rail" aria-label="Main" className="pt-[calc(var(--safe-top)+0.75rem)]">
        <AppIcon className="mb-3 size-10" />
        {tabs}
      </MobileTabBar>
      <main data-slot="mobile-app-main" className="flex min-w-0 flex-1">
        {tab === "settings" ? (
          <div data-slot="mobile-app-full" className="min-w-0 flex-1">
            <SettingsScreen />
          </div>
        ) : (
          <>
            <div data-slot="mobile-app-list-pane" className={cn("min-w-0 shrink-0 border-r border-border", "w-[42%] max-w-[420px] min-w-[320px]")}>
              {tab === "alerts" ? alertList : caseList}
            </div>
            <div data-slot="mobile-app-detail-pane" className="min-w-0 flex-1">
              {(tab === "alerts" ? alertDetail : caseDetail) || (
                <div data-slot="mobile-app-detail-empty" className="flex h-full items-center justify-center pt-[var(--safe-top)]">
                  <EmptyState
                    icon={MousePointerClick}
                    title={tab === "alerts" ? "Pick an alert" : "Pick a case"}
                    description={tab === "alerts" ? "Its frame, timeline and next steps open here." : "Its status, notes and activity open here."}
                  />
                </div>
              )}
            </div>
          </>
        )}
      </main>
      {sheets}
    </div>
  );
}
