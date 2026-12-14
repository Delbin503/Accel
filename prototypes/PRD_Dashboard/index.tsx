import * as React from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import { AppSidebar, SidebarProvider, SidebarTrigger } from "@/components/app/AppSidebar";
import { ProtoBreadcrumb } from "../_shared/ProtoBreadcrumb";
import { NotificationsBell } from "@/components/app/NotificationsBell";
import { SystemStatusMenu } from "@/components/app/SystemStatusMenu";
import { UserMenu } from "@/components/app/UserMenu";
import { ThemeProvider } from "@/providers/ThemeProvider";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { TooltipProvider } from "@accel/ui/components/ui/tooltip";
/* Phase 1.3's Customizable Dashboard, merged into Phase 1. RealDashboard.tsx
   (the fixed layout) is no longer mounted. */
import { CustomDashboard } from "../PRD_Phase_1_3/CustomDashboard";
import { StateTester } from "./StateTester";
import type { ForcedState, HealthMode, ScaleMode } from "./states";
import "./proto.css";
import { TesterShell } from "../_shared/TesterShell";
import { PrototypeHandoff } from "../_shared/PrototypeHandoff";
import { protoStart } from "../_shared/protoRoutes";

/* PROTOTYPE-ONLY: floating state tester — bottom-right, low opacity, reveals on hover. */
function FloatingTester(props: {
  value: ForcedState;
  onChange: (s: ForcedState) => void;
  health: HealthMode;
  onHealthChange: (h: HealthMode) => void;
  scale: ScaleMode;
  onScaleChange: (s: ScaleMode) => void;
}) {
  return (
    <TesterShell>
      <StateTester {...props} />
    </TesterShell>
  );
}

function App() {
  const [forced, setForced] = React.useState<ForcedState>("normal");
  const [health, setHealth] = React.useState<HealthMode>("degraded");
  const [scale, setScale] = React.useState<ScaleMode>("normal");
  const resolve = () => setForced("normal");

  return (
    <ThemeProvider defaultTheme="dark">
    <MemoryRouter initialEntries={[protoStart("/")]}>
      <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={200}>
        <SidebarProvider defaultOpen={true}>
          <div data-slot="dashboard-prototype" className="flex min-h-screen w-full bg-background">
            <AppSidebar />
            <div className="flex min-w-0 flex-1 flex-col">
              <header data-slot="dashboard-prototype-header" className="sticky top-0 z-[var(--z-sticky)] flex h-12 items-center gap-2 border-b border-border bg-background/80 px-4 backdrop-blur-sm">
                <SidebarTrigger className="text-muted-foreground hover:text-foreground md:hidden" aria-label="Toggle sidebar" />
                <ProtoBreadcrumb className="md:ml-2" />
                <div className="flex-1" />
                <SystemStatusMenu forcedHealth={health} />
                <NotificationsBell />
                <div className="mx-1 h-5 w-px shrink-0 bg-border" />
                <UserMenu />
              </header>
              <main data-slot="dashboard-prototype-main" id="main-content" className="flex-1 overflow-auto p-6 focus:outline-none">
                <Routes>
                  <Route path="*" element={<PrototypeHandoff><CustomDashboard forced={forced} onResolveForced={resolve} forcedHealth={health} scale={scale} /></PrototypeHandoff>} />
                </Routes>
              </main>
            </div>
          </div>
          <FloatingTester value={forced} onChange={setForced} health={health} onHealthChange={setHealth} scale={scale} onScaleChange={setScale} />
          <Toaster position="top-right" theme="dark" closeButton />
        </SidebarProvider>
      </TooltipProvider>
      </QueryClientProvider>
    </MemoryRouter>
    </ThemeProvider>
  );
}

const el = document.getElementById("root");
if (el) createRoot(el).render(<App />);
