import * as React from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@/providers/ThemeProvider";
import { TooltipProvider } from "@accel/ui/components/ui/tooltip";
import { TesterShell } from "../_shared/TesterShell";
import { DeviceFrame } from "./DeviceFrame";
import { MobileApp } from "./MobileApp";
import { StateTester, type ForcedState } from "./StateTester";
import "./proto.css";

/* Phase 2 · Accel Mobile — alerts (DIP situations) and incident cases on a
   phone or tablet. See README.md for scope and feasibility notes. */
function App() {
  const [forced, setForced] = React.useState<ForcedState>("normal");
  const [pushSignal, setPushSignal] = React.useState(0);

  return (
    <ThemeProvider defaultTheme="dark">
      <TooltipProvider delayDuration={200}>
        <DeviceFrame>
          <MobileApp forced={forced} onRetry={() => setForced("normal")} pushSignal={pushSignal} />
        </DeviceFrame>
        <TesterShell position="bottom-3 left-14">
          <StateTester value={forced} onChange={setForced} onPush={() => setPushSignal((n) => n + 1)} />
        </TesterShell>
      </TooltipProvider>
    </ThemeProvider>
  );
}

const el = document.getElementById("root");
if (el) createRoot(el).render(<App />);
