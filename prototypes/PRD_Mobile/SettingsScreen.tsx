import { toast } from "sonner";
import { BellRing, Building2, Fingerprint, Info, LogOut, Moon, Siren, Volume2 } from "lucide-react";
import { Button } from "@accel/ui/components/ui/button";
import { Switch } from "@accel/ui/components/ui/switch";
import { SegmentedControl, SegmentedControlItem } from "@accel/ui/components/ui/segmented-control";
import { useTheme } from "@/providers/theme-context";
import { ME, SITES } from "./data";
import { useMobileStore, type AlertLevel } from "./store";
import { Group, Row, ScreenHeader } from "./parts";

/** Notification preferences, appearance and account. */
export function SettingsScreen() {
  const prefs = useMobileStore((s) => s.prefs);
  const setPrefs = useMobileStore((s) => s.setPrefs);
  const { theme, setTheme } = useTheme();
  const off = !prefs.push;

  return (
    <div data-slot="mobile-settings-page" className="flex h-full flex-col">
      <ScreenHeader title="Settings" />
      <div data-slot="mobile-settings-page-scroll" className="min-h-0 flex-1 overflow-y-auto">
        <div data-slot="mobile-settings-page-body" className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 pt-4 pb-10">
          <div data-slot="mobile-settings-page-profile" className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4">
            <span data-slot="mobile-settings-page-avatar" className="flex size-14 items-center justify-center rounded-full bg-primary-fill text-xl font-bold text-primary-foreground">
              {ME.name.split(" ").map((p) => p[0]).join("")}
            </span>
            <div data-slot="mobile-settings-page-profile-text" className="flex min-w-0 flex-col">
              <span data-slot="mobile-settings-page-name" className="text-lg font-semibold text-foreground">{ME.name}</span>
              <span data-slot="mobile-settings-page-role" className="text-sm text-muted-foreground">{ME.role} · {ME.org}</span>
            </div>
          </div>

          <Group title="Notifications" footer={off ? "You won't get push alerts. Alerts still appear in the app." : "Push alerts come from DIP situations, never single detections — so you're only woken for what matters."}>
            <Row icon={BellRing} label="Push notifications" trailing={<Switch checked={prefs.push} onCheckedChange={(v) => setPrefs({ push: v })} aria-label="Push notifications" />} />
            <div data-slot="mobile-settings-page-level" className="flex flex-col gap-2 px-4 py-3">
              <span data-slot="mobile-settings-page-level-label" id="alert-level" className="text-md text-foreground">Notify me about</span>
              <SegmentedControl
                type="single"
                disabled={off}
                value={prefs.level}
                onValueChange={(v) => v && setPrefs({ level: v as AlertLevel })}
                aria-labelledby="alert-level"
                className="grid w-full grid-cols-3 rounded-xl bg-muted p-1"
              >
                <SegmentedControlItem value="critical" className="h-9 rounded-lg">Critical</SegmentedControlItem>
                <SegmentedControlItem value="medium" className="h-9 rounded-lg">+ Medium</SegmentedControlItem>
                <SegmentedControlItem value="all" className="h-9 rounded-lg">Everything</SegmentedControlItem>
              </SegmentedControl>
            </div>
            <Row icon={Volume2} label="Sound & vibration" trailing={<Switch disabled={off} checked={prefs.sound} onCheckedChange={(v) => setPrefs({ sound: v })} aria-label="Sound and vibration" />} />
          </Group>

          <Group title="Quiet hours" footer="22:00 – 07:00 on your phone's time zone.">
            <Row icon={Moon} label="Quiet hours" detail="22:00 – 07:00" trailing={<Switch disabled={off} checked={prefs.quietHours} onCheckedChange={(v) => setPrefs({ quietHours: v })} aria-label="Quiet hours" />} />
            <Row
              icon={Siren}
              label="Critical alerts break through"
              detail="Rings even on silent or in a Focus mode"
              trailing={<Switch disabled={off || !prefs.quietHours} checked={prefs.criticalBreaksQuiet} onCheckedChange={(v) => setPrefs({ criticalBreaksQuiet: v })} aria-label="Critical alerts break through quiet hours" />}
            />
          </Group>

          <Group title="Sites" footer="Turn a site off to stop its alerts on this phone.">
            {SITES.map((s) => (
              <Row
                key={s.value}
                icon={Building2}
                label={s.label}
                trailing={
                  <Switch
                    checked={prefs.sites[s.value] !== false}
                    onCheckedChange={(v) => setPrefs({ sites: { ...prefs.sites, [s.value]: v } })}
                    aria-label={`Alerts from ${s.label}`}
                  />
                }
              />
            ))}
          </Group>

          <Group title="Appearance">
            <div data-slot="mobile-settings-page-theme" className="px-4 py-3">
              <SegmentedControl type="single" value={theme} onValueChange={(v) => v && setTheme(v as "light" | "dark")} aria-label="Theme" className="grid w-full grid-cols-2 rounded-xl bg-muted p-1">
                <SegmentedControlItem value="light" className="h-9 rounded-lg">Light</SegmentedControlItem>
                <SegmentedControlItem value="dark" className="h-9 rounded-lg">Dark</SegmentedControlItem>
              </SegmentedControl>
            </div>
          </Group>

          <Group title="Security">
            <Row icon={Fingerprint} label="Unlock with Face ID" trailing={<Switch defaultChecked aria-label="Unlock with Face ID" />} />
            <Row icon={Info} label="Version" detail="Accel Mobile 2.0 (prototype)" />
          </Group>

          <Button variant="destructive" onClick={() => toast("Signed out (prototype)")} className="h-12 rounded-xl text-md">
            <LogOut className="size-5" /> Sign out
          </Button>
        </div>
      </div>
    </div>
  );
}
