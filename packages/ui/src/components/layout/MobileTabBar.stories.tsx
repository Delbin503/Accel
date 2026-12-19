import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Bell, BriefcaseBusiness, Settings } from "lucide-react";
import { MobileTabBar, MobileTabBarItem } from "./MobileTabBar";

const meta: Meta<typeof MobileTabBar> = {
  title: "Layout/MobileTabBar",
  component: MobileTabBar,
  tags: ["autodocs"],
  parameters: { layout: "centered" },
};

export default meta;
type Story = StoryObj<typeof MobileTabBar>;

const TABS = [
  { key: "alerts", label: "Alerts", icon: Bell, badge: 4 },
  { key: "cases", label: "Cases", icon: BriefcaseBusiness, badge: 0 },
  { key: "settings", label: "Settings", icon: Settings, badge: 0 },
];

function Demo({ variant }: { variant: "bottom" | "rail" }) {
  const [tab, setTab] = React.useState("alerts");
  return (
    <div className={variant === "bottom" ? "w-96 rounded-xl border border-border bg-card" : "h-96 rounded-xl border border-border bg-card"}>
      <MobileTabBar variant={variant} aria-label="Main">
        {TABS.map((t) => (
          <MobileTabBarItem key={t.key} icon={t.icon} label={t.label} badge={t.badge} active={tab === t.key} onClick={() => setTab(t.key)} />
        ))}
      </MobileTabBar>
    </div>
  );
}

/** Phone: along the bottom edge. */
export const Bottom: Story = { render: () => <Demo variant="bottom" /> };

/** Tablet: a vertical rail on the left, next to a split view. */
export const Rail: Story = { render: () => <Demo variant="rail" /> };
