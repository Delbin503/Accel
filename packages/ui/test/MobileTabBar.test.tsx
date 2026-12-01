import * as React from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Bell, Settings } from "lucide-react";
import { MobileTabBar, MobileTabBarItem } from "../src/components/layout/MobileTabBar";

function Bar() {
  const [tab, setTab] = React.useState("alerts");
  return (
    <MobileTabBar aria-label="Main">
      <MobileTabBarItem icon={Bell} label="Alerts" badge={3} active={tab === "alerts"} onClick={() => setTab("alerts")} />
      <MobileTabBarItem icon={Settings} label="Settings" badge={0} active={tab === "settings"} onClick={() => setTab("settings")} />
    </MobileTabBar>
  );
}

describe("MobileTabBar", () => {
  it("marks the active tab with aria-current and moves it on click", async () => {
    const user = userEvent.setup();
    render(<Bar />);
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(nav).toBeInTheDocument();

    const alerts = screen.getByRole("button", { name: "Alerts, 3 new" });
    const settings = screen.getByRole("button", { name: "Settings" });
    expect(alerts).toHaveAttribute("aria-current", "page");
    expect(settings).not.toHaveAttribute("aria-current");

    await user.click(settings);
    expect(settings).toHaveAttribute("aria-current", "page");
    expect(alerts).not.toHaveAttribute("aria-current");
  });

  it("hides a zero badge and caps large counts at 99+", () => {
    render(
      <MobileTabBar>
        <MobileTabBarItem icon={Bell} label="Alerts" badge={120} />
        <MobileTabBarItem icon={Settings} label="Settings" badge={0} />
      </MobileTabBar>
    );
    expect(screen.getByText("99+")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Settings" }).querySelector('[data-slot="mobile-tab-bar-item-badge"]')).toBeNull();
  });
});
