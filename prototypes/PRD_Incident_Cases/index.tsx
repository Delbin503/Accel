import * as React from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import { ArrowUp } from "lucide-react";
import { Button } from "@accel/ui/components/ui/button";
import { AppSidebar, SidebarProvider, SidebarTrigger } from "@/components/app/AppSidebar";
import { ProtoBreadcrumb } from "../_shared/ProtoBreadcrumb";
import { NotificationsBell } from "@/components/app/NotificationsBell";
import { SystemStatusMenu } from "@/components/app/SystemStatusMenu";
import { UserMenu } from "@/components/app/UserMenu";
import { ThemeProvider } from "@/providers/ThemeProvider";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { TooltipProvider } from "@accel/ui/components/ui/tooltip";
import RealIncidentCases from "./RealIncidentCases";
import { StateTester } from "./StateTester";
import type { ForcedState } from "./shared";
import "./proto.css";
import { TesterShell } from "../_shared/TesterShell";
import IncidentCaseDetailPage from "@/pages/incident-cases/detail";
import { PrototypeHandoff } from "../_shared/PrototypeHandoff";
import { protoStart } from "../_shared/protoRoutes";
import { LinkedRecordSourcesContext } from "@/pages/incident-cases/linkedRecords";
import { dipCaseLinks } from "../PRD_Detection_Intelligence/caseLinks";

const LINKED_SOURCES = [dipCaseLinks];

/* PROTOTYPE-ONLY: floating state tester — bottom-right (left of the back-to-top
   button), low opacity, reveals on hover. Excluded when promoting to src. */
function FloatingTester({ value, onChange }: { value: ForcedState; onChange: (s: ForcedState) => void }) {
  return (
    <TesterShell>
      <StateTester value={value} onChange={onChange} />
    </TesterShell>
  );
}

/* Back-to-top — icon-only circular button, bottom-right; appears after scrolling.
   Tracks both the inner <main> scroller and the window, since either can be the
   scroll container depending on content height. */
function BackToTop({ scrollRef }: { scrollRef: React.RefObject<HTMLElement | null> }) {
  const [show, setShow] = React.useState(false);
  React.useEffect(() => {
    const el = scrollRef.current;
    const check = () => {
      const top = Math.max(el?.scrollTop ?? 0, window.scrollY, document.documentElement.scrollTop);
      setShow(top > 300);
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    el?.addEventListener("scroll", check, { passive: true });
    return () => {
      window.removeEventListener("scroll", check);
      el?.removeEventListener("scroll", check);
    };
  }, [scrollRef]);

  if (!show) return null;
  return (
    <Button
      variant="ghost"
      size="icon-lg"
      data-slot="back-to-top"
      onClick={() => {
        scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
        window.scrollTo({ top: 0, behavior: "smooth" });
      }}
      aria-label="Back to top"
      title="Back to top"
      className="fixed bottom-6 right-6 z-[var(--z-tooltip)] flex size-11 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-floating transition-colors hover:border-primary hover:text-primary-ink hover:bg-card dark:hover:bg-card"
    >
      <ArrowUp className="size-5" />
    </Button>
  );
}

function App() {
  const [forced, setForced] = React.useState<ForcedState>("normal");
  const resolve = () => setForced("normal");
  const mainRef = React.useRef<HTMLElement>(null);

  return (
    <ThemeProvider defaultTheme="dark">
    <MemoryRouter initialEntries={[protoStart("/incidents")]}>
      <QueryClientProvider client={queryClient}>
      {/* Cases escalated from DIP link a situation (SIT-…) — show it as a DIP card in the case drawer. */}
      <LinkedRecordSourcesContext.Provider value={LINKED_SOURCES}>
      <TooltipProvider delayDuration={200}>
        <SidebarProvider defaultOpen={true}>
          <div data-slot="incident-cases-prototype" className="flex min-h-screen w-full bg-background">
            <AppSidebar />
            <div className="flex min-w-0 flex-1 flex-col">
              <header data-slot="incident-cases-prototype-header" className="sticky top-0 z-[var(--z-sticky)] flex h-12 items-center gap-2 border-b border-border bg-background/80 px-4 backdrop-blur-sm">
                <SidebarTrigger className="text-muted-foreground hover:text-foreground md:hidden" aria-label="Toggle sidebar" />
                <ProtoBreadcrumb className="md:ml-2" />
                <div className="flex-1" />
                <SystemStatusMenu />
                <NotificationsBell />
                <div className="mx-1 h-5 w-px shrink-0 bg-border" />
                <UserMenu />
              </header>
              <main ref={mainRef} data-slot="incident-cases-prototype-main" id="main-content" className="flex-1 overflow-auto p-6 focus:outline-none">
                <Routes>
                  <Route path="/incidents" element={<RealIncidentCases forced={forced} onResolveForced={resolve} />} />
                  {/* Opened from other modules ("Open case" on a detection), via the Phase 1 handoff. */}
                  <Route path="/incidents/:caseId" element={<IncidentCaseDetailPage />} />
                  <Route path="*" element={<PrototypeHandoff><NotInPrototype /></PrototypeHandoff>} />
                </Routes>
              </main>
            </div>
          </div>
          <BackToTop scrollRef={mainRef} />
          <FloatingTester value={forced} onChange={setForced} />
          <Toaster position="top-right" theme="dark" />
        </SidebarProvider>
      </TooltipProvider>
      </LinkedRecordSourcesContext.Provider>
      </QueryClientProvider>
    </MemoryRouter>
    </ThemeProvider>
  );
}

function NotInPrototype() {
  return (
    <div data-slot="not-in-prototype" className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border py-24 text-center text-muted-foreground">
      <p className="text-sm font-medium text-foreground">Not part of this prototype</p>
      <p className="text-sm">This prototype only covers <strong className="text-foreground">Incident Cases</strong>.</p>
    </div>
  );
}

const el = document.getElementById("root");
if (el) createRoot(el).render(<App />);
