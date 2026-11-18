import * as React from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import { AppSidebar, SidebarProvider, SidebarTrigger } from "@/components/app/AppSidebar";
import { NotificationsBell } from "@/components/app/NotificationsBell";
import { SystemStatusMenu } from "@/components/app/SystemStatusMenu";
import { UserMenu } from "@/components/app/UserMenu";
import { ThemeProvider } from "@/providers/ThemeProvider";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { TooltipProvider } from "@accel/ui/components/ui/tooltip";
import { ProtoBreadcrumb } from "../_shared/ProtoBreadcrumb";
import { TesterShell } from "../_shared/TesterShell";
import { PrototypeHandoff } from "../_shared/PrototypeHandoff";
import { protoStart } from "../_shared/protoRoutes";
import SituationsPage from "./Situations";
import { StateTester, type DipForcedState } from "./StateTester";
import "./proto.css";

function App() {
  const [forced, setForced] = React.useState<DipForcedState>("normal");
  const resolve = () => setForced("normal");

  return (
    <ThemeProvider defaultTheme="dark">
      <MemoryRouter initialEntries={[protoStart("/dip")]}>
        <QueryClientProvider client={queryClient}>
          <TooltipProvider delayDuration={200}>
            <SidebarProvider defaultOpen={true}>
              <div data-slot="dip-prototype" className="flex min-h-screen w-full bg-background">
                <AppSidebar />
                <div className="flex min-w-0 flex-1 flex-col">
                  <header className="sticky top-0 z-[var(--z-sticky)] flex h-12 items-center gap-2 border-b border-border bg-background/80 px-4 backdrop-blur-sm">
                    <SidebarTrigger className="text-muted-foreground hover:text-foreground md:hidden" aria-label="Toggle sidebar" />
                    <ProtoBreadcrumb className="md:ml-2" />
                    <div className="flex-1" />
                    <SystemStatusMenu />
                    <NotificationsBell />
                    <div className="mx-1 h-5 w-px shrink-0 bg-border" />
                    <UserMenu />
                  </header>
                  <main id="main-content" className="flex-1 overflow-auto p-page focus:outline-none">
                    <Routes>
                      {/* One route for /dip and /dip/dismissed, so both views share the page's state. */}
                      <Route path="/dip/*" element={<SituationsPage forced={forced} onResolveForced={resolve} />} />
                      <Route path="*" element={<PrototypeHandoff><NotInPrototype /></PrototypeHandoff>} />
                    </Routes>
                  </main>
                </div>
              </div>
              <TesterShell>
                <StateTester value={forced} onChange={setForced} />
              </TesterShell>
              <Toaster position="top-right" theme="dark" />
            </SidebarProvider>
          </TooltipProvider>
        </QueryClientProvider>
      </MemoryRouter>
    </ThemeProvider>
  );
}

function NotInPrototype() {
  return (
    <div data-slot="not-in-prototype" className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border py-24 text-center text-muted-foreground">
      <p className="text-sm font-medium text-foreground">Not part of this prototype</p>
      <p className="text-sm">This prototype covers <strong className="text-foreground">DIP</strong> (Detection Intelligence).</p>
    </div>
  );
}

const el = document.getElementById("root");
if (el) createRoot(el).render(<App />);
