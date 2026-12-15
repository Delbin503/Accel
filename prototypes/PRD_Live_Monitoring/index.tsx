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
import DetectionFeedPage from "@/pages/detection-feed";
import { ReidLiveMonitoring } from "../PRD_Phase_1_3/reid/ReidLiveMonitoring";
import "./proto.css";
import { PrototypeHandoff } from "../_shared/PrototypeHandoff";
import { protoStart } from "../_shared/protoRoutes";

/* Live Monitoring — the Model (Re-ID) module's Live Monitoring, as the Phase 1.3.2
   dashboard's Live Monitoring page: camera wall, side panel, synchronised
   playback, detection pop-ups and Re-ID weapon tracking (Tracking tab, weapon
   tags on tiles, the floor map). One component serves both, so they cannot drift.

   A detection pop-up opens the event in the Detection Feed, which is routed
   here for that purpose. */

const detectionHref = (eventId: string) => `/detection-feed?event=${encodeURIComponent(eventId)}`;

function App() {
  return (
    <ThemeProvider defaultTheme="dark">
    <MemoryRouter initialEntries={[protoStart("/live")]}>
      <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={200}>
        <SidebarProvider defaultOpen={true}>
          <div data-slot="live-monitoring-prototype" className="flex min-h-screen w-full bg-background">
            <AppSidebar />
            <div className="flex min-w-0 flex-1 flex-col">
              <header data-slot="live-monitoring-prototype-header" className="sticky top-0 z-[var(--z-sticky)] flex h-12 items-center gap-2 border-b border-border bg-background/80 px-4 backdrop-blur-sm">
                <SidebarTrigger className="text-muted-foreground hover:text-foreground md:hidden" aria-label="Toggle sidebar" />
                <ProtoBreadcrumb className="md:ml-2" />
                <div className="flex-1" />
                <SystemStatusMenu />
                <NotificationsBell />
                <div className="mx-1 h-5 w-px shrink-0 bg-border" />
                <UserMenu />
              </header>
              {/* The routes get the full height of the main area, so the wall fills the page. */}
              <main data-slot="live-monitoring-prototype-main" id="main-content" className="flex flex-1 flex-col overflow-auto p-6 focus:outline-none">
                <div className="min-h-0 flex-1">
                  <Routes>
                    <Route path="/detection-feed" element={<DetectionFeedPage />} />
                    <Route path="*" element={<PrototypeHandoff><ReidLiveMonitoring detectionHref={detectionHref} /></PrototypeHandoff>} />
                  </Routes>
                </div>
              </main>
            </div>
          </div>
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
