import * as React from "react";
import { toast } from "sonner";
import {
  BellRing,
  Building2,
  ChevronLeft,
  ChevronRight,
  Crown,
  CreditCard,
  Fingerprint,
  Info,
  KeyRound,
  LogOut,
  Moon,
  Palette,
  ReceiptText,
  ShieldCheck,
  Siren,
  Smartphone,
  UserRound,
  Volume2,
} from "lucide-react";
import { Button } from "@accel/ui/components/ui/button";
import { Input } from "@accel/ui/components/ui/input";
import { ItemButton } from "@accel/ui/components/ui/item";
import { Switch } from "@accel/ui/components/ui/switch";
import { SegmentedControl, SegmentedControlItem } from "@accel/ui/components/ui/segmented-control";
import { Banner } from "@accel/ui/components/shared/Banner";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import { PasswordStrengthBar } from "@accel/ui/components/shared/PasswordStrengthBar";
import { isStrongPassword } from "@accel/ui/components/shared/password-strength";
import { formatCurrency } from "@accel/ui/lib/formatters";
import { useTheme } from "@/providers/theme-context";
import { ACCOUNT_SUBSCRIPTION, MOCK_INVOICES, accountMonthly, type Invoice } from "@/mocks/licenses";
import { ME, ME_PROFILE, SITES } from "./data";
import { useMobileStore, type AlertLevel } from "./store";
import { AppSheet, BIG, Group, Row, ScreenHeader } from "./parts";

type Page = null | "profile" | "security" | "notifications" | "sites" | "billing";

const LEVEL_LABEL: Record<AlertLevel, string> = { critical: "Critical only", medium: "Critical + Medium", all: "Everything" };
const INVOICE_TONE: Record<Invoice["status"], "success" | "warning" | "critical"> = { paid: "success", pending: "warning", failed: "critical" };
const INVOICE_LABEL: Record<Invoice["status"], string> = { paid: "Paid", pending: "Pending", failed: "Failed" };
const money = (n: number) => formatCurrency(n, { style: "currency", currency: "USD", minimumFractionDigits: 2 });

/**
 * Settings, cut down from the web's Profile, System Configuration and Billing &
 * Invoices pages to what matters on a phone: who you are, how you sign in, which
 * alerts reach this phone, and the account's plan and invoices (read-only).
 */
export function SettingsScreen() {
  const [page, setPage] = React.useState<Page>(null);
  const back = () => setPage(null);
  const body =
    page === "profile" ? <ProfilePage onBack={back} />
    : page === "security" ? <SecurityPage onBack={back} />
    : page === "notifications" ? <NotificationsPage onBack={back} />
    : page === "sites" ? <SitesPage onBack={back} />
    : page === "billing" ? <BillingPage onBack={back} />
    : <SettingsHome onOpen={setPage} />;
  return (
    <div key={page ?? "home"} data-slot="mobile-settings-page" className={page ? "h-full animate-in duration-[var(--duration-slow)] ease-emphasized slide-in-from-right-1/3 fade-in-0" : "h-full"}>
      {body}
    </div>
  );
}

/** A settings sub-page: back header and a scrolling body. */
function SubPage({ slot, title, onBack, children }: { slot: string; title: string; onBack: () => void; children: React.ReactNode }) {
  return (
    <div data-slot={slot} className="flex h-full flex-col">
      {/* Only the round back button up top, like the alert and case detail pages; the page name is the first heading. */}
      <header data-slot={`${slot}-header`} className="shrink-0 px-3 pt-[calc(var(--safe-top)+0.25rem)] pb-1">
        <Button variant="secondary" size="icon-lg" onClick={onBack} aria-label="Back to settings" className="size-10 rounded-full">
          <ChevronLeft className="size-6" />
        </Button>
      </header>
      <div data-slot={`${slot}-scroll`} className="min-h-0 flex-1 overflow-y-auto">
        <div data-slot={`${slot}-body`} className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 pt-1 pb-10">
          <h1 data-slot={`${slot}-title`} className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
          {children}
        </div>
      </div>
    </div>
  );
}

function RoleBadge() {
  return (
    <StatusBadge tone="success" dot={false} className="gap-1">
      <Crown className="size-3" /> {ME.role}
    </StatusBadge>
  );
}

function Avatar({ size = "md" }: { size?: "md" | "lg" }) {
  return (
    <span
      data-slot="mobile-settings-avatar"
      className={
        size === "lg"
          ? "flex size-16 shrink-0 items-center justify-center rounded-full bg-primary-fill text-2xl font-bold text-primary-foreground"
          : "flex size-12 shrink-0 items-center justify-center rounded-full bg-primary-fill text-lg font-bold text-primary-foreground"
      }
    >
      {ME.name.split(" ").map((p) => p[0]).join("")}
    </span>
  );
}

/* ── Home ─────────────────────────────────────────────────────────────── */

function SettingsHome({ onOpen }: { onOpen: (p: Page) => void }) {
  const prefs = useMobileStore((s) => s.prefs);
  const { theme, setTheme } = useTheme();
  const sitesOn = SITES.filter((s) => prefs.sites[s.value] !== false).length;
  const latest = MOCK_INVOICES[0];
  const signOut = useMobileStore((s) => s.signOut);

  return (
    <div data-slot="mobile-settings-home" className="flex h-full flex-col">
      <ScreenHeader title="Settings" />
      <div data-slot="mobile-settings-home-scroll" className="min-h-0 flex-1 overflow-y-auto">
        <div data-slot="mobile-settings-home-body" className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 pt-4 pb-10">
          {/* The web Profile header: avatar, name + role, email, user ID · joined. */}
          <ItemButton variant="outline" onClick={() => onOpen("profile")} className="min-h-0 gap-3 rounded-2xl bg-card p-4">
            <Avatar />
            <span data-slot="mobile-settings-home-profile-text" className="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
              <span data-slot="mobile-settings-home-name-row" className="flex flex-wrap items-center gap-2">
                <span data-slot="mobile-settings-home-name" className="text-lg font-semibold text-foreground">{ME.name}</span>
                <RoleBadge />
              </span>
              <span data-slot="mobile-settings-home-email" className="truncate text-sm text-muted-foreground">{ME_PROFILE.email}</span>
              <span data-slot="mobile-settings-home-meta" className="text-xs text-muted-foreground">
                User ID <span className="font-mono text-foreground">{ME.id}</span> · Joined {ME_PROFILE.joined}
              </span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
          </ItemButton>

          <Group title="Account">
            <Row icon={UserRound} label="Profile" detail="Personal info, role & sites" onClick={() => onOpen("profile")} />
            <Row icon={ShieldCheck} label="Security" detail={`Password · 2FA ${ME_PROFILE.twoFactor ? "on" : "off"} · Face ID`} onClick={() => onOpen("security")} />
          </Group>

          <Group title="Alerts on this phone">
            <Row
              icon={BellRing}
              label="Notifications"
              detail={prefs.push ? `${LEVEL_LABEL[prefs.level]}${prefs.quietHours ? " · quiet 22:00–07:00" : ""}` : "Push off"}
              onClick={() => onOpen("notifications")}
            />
            <Row icon={Building2} label="Sites" detail={`${sitesOn} of ${SITES.length} sites send alerts`} onClick={() => onOpen("sites")} />
          </Group>

          <Group title="Appearance">
            <div data-slot="mobile-settings-home-theme" className="flex items-center gap-3 px-4 py-3">
              <span data-slot="mobile-settings-home-theme-icon" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <Palette className="size-4" />
              </span>
              <SegmentedControl type="single" value={theme} onValueChange={(v) => v && setTheme(v as "light" | "dark")} aria-label="Theme" className="grid flex-1 grid-cols-2 rounded-xl bg-muted p-1">
                <SegmentedControlItem value="light" className="h-9 rounded-lg">Light</SegmentedControlItem>
                <SegmentedControlItem value="dark" className="h-9 rounded-lg">Dark</SegmentedControlItem>
              </SegmentedControl>
            </div>
          </Group>

          {/* Owners only, as on the web. */}
          {ME.role === "Owner" && (
            <Group title="Organization">
              <Row
                icon={CreditCard}
                label="Billing & Invoices"
                detail={`${ACCOUNT_SUBSCRIPTION.planName} plan · ${MOCK_INVOICES.length} invoices`}
                trailing={latest.status === "failed" ? <StatusBadge tone="critical">Payment failed</StatusBadge> : undefined}
                onClick={() => onOpen("billing")}
              />
            </Group>
          )}

          <Group>
            <Row icon={Info} label="Version" detail="Accel Mobile 2.0 (prototype)" />
          </Group>

          <Button variant="destructive" onClick={signOut} className={BIG}>
            <LogOut className="size-5" /> Sign out
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ── Profile (web: Personal Info, Role & Workspace) ───────────────────── */

function Field({ id, label, children, hint }: { id: string; label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div data-slot="mobile-settings-field" className="flex flex-col gap-1.5 px-4 py-3">
      <label htmlFor={id} className="text-2xs font-bold tracking-wider text-muted-foreground uppercase">{label}</label>
      {children}
      {hint && <p data-slot="mobile-settings-field-hint" className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function ProfilePage({ onBack }: { onBack: () => void }) {
  const [form, setForm] = React.useState({ firstName: ME_PROFILE.firstName, lastName: ME_PROFILE.lastName, phone: ME_PROFILE.phone, department: ME_PROFILE.department });
  const dirty = form.firstName !== ME_PROFILE.firstName || form.lastName !== ME_PROFILE.lastName || form.phone !== ME_PROFILE.phone || form.department !== ME_PROFILE.department;
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const INPUT = "h-11 rounded-xl text-md";

  return (
    <SubPage slot="mobile-settings-profile" title="Profile" onBack={onBack}>
      <div data-slot="mobile-settings-profile-head" className="flex flex-col items-center gap-2 text-center">
        <Avatar size="lg" />
        <div data-slot="mobile-settings-profile-name-row" className="flex items-center gap-2">
          <span data-slot="mobile-settings-profile-name" className="text-xl font-bold text-foreground">{ME.name}</span>
          <RoleBadge />
        </div>
        <span data-slot="mobile-settings-profile-meta" className="text-xs text-muted-foreground">
          User ID <span className="font-mono text-foreground">{ME.id}</span> · Joined {ME_PROFILE.joined}
        </span>
      </div>

      <Group title="Personal info">
        <Field id="m-first" label="First name"><Input id="m-first" value={form.firstName} onChange={set("firstName")} className={INPUT} /></Field>
        <Field id="m-last" label="Last name"><Input id="m-last" value={form.lastName} onChange={set("lastName")} className={INPUT} /></Field>
        <Field id="m-email" label="Email address" hint="Email cannot be changed. Contact your admin.">
          <Input id="m-email" value={ME_PROFILE.email} disabled className={INPUT} />
        </Field>
        <Field id="m-phone" label="Phone"><Input id="m-phone" type="tel" value={form.phone} onChange={set("phone")} className={`${INPUT} font-mono`} /></Field>
        <Field id="m-dept" label="Department"><Input id="m-dept" value={form.department} onChange={set("department")} className={INPUT} /></Field>
      </Group>
      {dirty && (
        <Button onClick={() => toast.success("Profile updated")} className={BIG}>Save changes</Button>
      )}

      <Group title="Role & workspace" footer="Your role is managed by your organization owner — contact them to request changes.">
        <Row icon={Crown} label="Current role" trailing={<RoleBadge />} />
        <div data-slot="mobile-settings-profile-sites" className="flex flex-col gap-2 px-4 py-3">
          <span data-slot="mobile-settings-profile-sites-label" className="text-2xs font-bold tracking-wider text-muted-foreground uppercase">Site permissions ({SITES.length})</span>
          <div data-slot="mobile-settings-profile-sites-list" className="flex flex-wrap gap-1.5">
            {SITES.map((s) => (
              <StatusBadge key={s.value} tone="info" dot={false}>{s.label}</StatusBadge>
            ))}
          </div>
        </div>
      </Group>
    </SubPage>
  );
}

/* ── Security (web: Authentication) ───────────────────────────────────── */

function SecurityPage({ onBack }: { onBack: () => void }) {
  const [twoFactor, setTwoFactor] = React.useState(ME_PROFILE.twoFactor);
  const [faceId, setFaceId] = React.useState(true);
  const [pwdOpen, setPwdOpen] = React.useState(false);
  const [pwd, setPwd] = React.useState({ current: "", next: "", confirm: "" });
  const match = pwd.next.length > 0 && pwd.next === pwd.confirm;
  const canSave = pwd.current.length > 0 && isStrongPassword(pwd.next) && match;
  const INPUT = "h-11 rounded-xl text-md";

  return (
    <SubPage slot="mobile-settings-security" title="Security" onBack={onBack}>
      <Group title="Authentication" footer="Secure your account with a strong password and two-factor authentication.">
        <Row
          icon={KeyRound}
          label="Password"
          detail={`Last changed ${ME_PROFILE.passwordChanged}`}
          onClick={() => { setPwd({ current: "", next: "", confirm: "" }); setPwdOpen(true); }}
        />
        <Row
          icon={Smartphone}
          label={
            <span className="flex items-center gap-2">
              Two-factor authentication
              <StatusBadge tone={twoFactor ? "success" : "warning"}>{twoFactor ? "Enabled" : "Not enabled"}</StatusBadge>
            </span>
          }
          detail={twoFactor ? "TOTP via authenticator app" : "Require a code from your authenticator app"}
          trailing={
            <Switch
              checked={twoFactor}
              onCheckedChange={(v) => { setTwoFactor(v); toast.success(v ? "Two-factor authentication enabled" : "Two-factor authentication disabled"); }}
              aria-label="Two-factor authentication"
            />
          }
        />
      </Group>

      <Group title="This phone" footer="Face ID unlocks the app after it has been in the background.">
        <Row icon={Fingerprint} label="Unlock with Face ID" trailing={<Switch checked={faceId} onCheckedChange={setFaceId} aria-label="Unlock with Face ID" />} />
      </Group>

      <AppSheet
        open={pwdOpen}
        onOpenChange={setPwdOpen}
        title="Change Password"
        description="Use at least 8 characters with a mix of letters, numbers and symbols."
        footer={
          <Button disabled={!canSave} onClick={() => { setPwdOpen(false); toast.success("Password changed"); }} className={`${BIG} w-full`}>
            Update password
          </Button>
        }
      >
        <div data-slot="mobile-settings-security-password" className="flex flex-col gap-4">
          <div data-slot="mobile-settings-security-current" className="flex flex-col gap-1.5">
            <label htmlFor="m-pwd-current" className="text-sm font-medium text-foreground">Current password</label>
            <Input id="m-pwd-current" type="password" autoComplete="current-password" value={pwd.current} onChange={(e) => setPwd((p) => ({ ...p, current: e.target.value }))} className={INPUT} />
          </div>
          <div data-slot="mobile-settings-security-new" className="flex flex-col gap-1.5">
            <label htmlFor="m-pwd-new" className="text-sm font-medium text-foreground">New password</label>
            <Input id="m-pwd-new" type="password" autoComplete="new-password" value={pwd.next} onChange={(e) => setPwd((p) => ({ ...p, next: e.target.value }))} className={INPUT} />
            <PasswordStrengthBar password={pwd.next} />
          </div>
          <div data-slot="mobile-settings-security-confirm" className="flex flex-col gap-1.5">
            <label htmlFor="m-pwd-confirm" className="text-sm font-medium text-foreground">Confirm new password</label>
            <Input id="m-pwd-confirm" type="password" autoComplete="new-password" value={pwd.confirm} onChange={(e) => setPwd((p) => ({ ...p, confirm: e.target.value }))} className={INPUT} />
            {pwd.confirm.length > 0 && (
              <p data-slot="mobile-settings-security-match" className={match ? "text-xs text-success" : "text-xs text-destructive"}>
                {match ? "Passwords match" : "Passwords don't match"}
              </p>
            )}
          </div>
        </div>
      </AppSheet>
    </SubPage>
  );
}

/* ── Notifications (web: System Config › Notifications, for this phone) ─ */

function NotificationsPage({ onBack }: { onBack: () => void }) {
  const prefs = useMobileStore((s) => s.prefs);
  const setPrefs = useMobileStore((s) => s.setPrefs);
  const off = !prefs.push;
  return (
    <SubPage slot="mobile-settings-notifications" title="Notifications" onBack={onBack}>
      <Group title="Push notifications" footer={off ? "You won't get push alerts. Alerts still appear in the app." : "Push alerts come from DIP situations, never single detections — so you're only woken for what matters."}>
        <Row icon={BellRing} label="Push notifications" trailing={<Switch checked={prefs.push} onCheckedChange={(v) => setPrefs({ push: v })} aria-label="Push notifications" />} />
        <div data-slot="mobile-settings-notifications-level" className="flex flex-col gap-2 px-4 py-3">
          <span data-slot="mobile-settings-notifications-level-label" id="alert-level" className="text-md text-foreground">Notify me about</span>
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
    </SubPage>
  );
}

/* ── Sites ────────────────────────────────────────────────────────────── */

function SitesPage({ onBack }: { onBack: () => void }) {
  const prefs = useMobileStore((s) => s.prefs);
  const setPrefs = useMobileStore((s) => s.setPrefs);
  return (
    <SubPage slot="mobile-settings-sites" title="Sites" onBack={onBack}>
      <Group title="Alerts from" footer="Turn a site off to stop its alerts on this phone. You keep access to it on the web.">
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
    </SubPage>
  );
}

/* ── Billing & Invoices (web: Overview + Invoices, read-only here) ───── */

function BillingPage({ onBack }: { onBack: () => void }) {
  const sub = ACCOUNT_SUBSCRIPTION;
  const monthly = accountMonthly(sub.seats);
  const failed = MOCK_INVOICES.find((i) => i.status === "failed");
  return (
    <SubPage slot="mobile-settings-billing" title="Billing & Invoices" onBack={onBack}>
      {failed && (
        <Banner tone="critical" title="Payment failed.">
          {failed.id} for {failed.periodDisplay} couldn't be charged to {sub.paymentMethod}. Update your card on the web.
        </Banner>
      )}

      <div data-slot="mobile-settings-billing-plan" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
        <div data-slot="mobile-settings-billing-plan-head" className="flex items-center justify-between gap-2">
          <span data-slot="mobile-settings-billing-plan-label" className="text-2xs font-bold tracking-wider text-muted-foreground uppercase">Current plan</span>
          <StatusBadge tone="success">Active</StatusBadge>
        </div>
        <div data-slot="mobile-settings-billing-plan-name" className="flex items-baseline justify-between gap-2">
          <span className="text-2xl font-bold text-foreground">{sub.planName}</span>
          <span className="text-md font-semibold text-foreground">{money(monthly)}<span className="text-sm font-normal text-muted-foreground"> / month</span></span>
        </div>
        <dl data-slot="mobile-settings-billing-plan-facts" className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-border pt-3">
          {[
            ["Billing cycle", sub.billingCycle === "annual" ? "Annual" : "Monthly"],
            ["Renews", sub.renewsDisplay],
            ["Seats", `${sub.seats.owner + sub.seats.admin + sub.seats.user} (${sub.seats.admin} admin · ${sub.seats.user} user)`],
            ["Sites", `${sub.sites.length}`],
          ].map(([k, v]) => (
            <div key={k} data-slot="mobile-settings-billing-plan-fact" className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">{k}</dt>
              <dd className="text-sm font-medium text-foreground">{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      <Group title="Payment">
        <Row icon={CreditCard} label={sub.paymentMethod} detail="Default payment method" />
        <Row icon={ReceiptText} label="Next invoice" detail={sub.nextInvoiceDate} trailing={<span className="text-md font-semibold text-foreground">{money(monthly)}</span>} />
      </Group>

      <Group title="Invoices" footer="Change your plan, seats or card in Billing & Invoices on the web.">
        {MOCK_INVOICES.map((inv) => (
          <Row
            key={inv.id}
            label={<span className="font-mono text-sm">{inv.id}</span>}
            detail={`${inv.periodDisplay} · ${money(inv.amount)}`}
            trailing={
<StatusBadge tone={INVOICE_TONE[inv.status]}>{INVOICE_LABEL[inv.status]}</StatusBadge>
            }
            onClick={() => toast.success("Downloading invoice", { description: `${inv.id}.pdf` })}
          />
        ))}
      </Group>
    </SubPage>
  );
}
