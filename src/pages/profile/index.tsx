import * as React from "react";
import { toast } from "sonner";
import {
  User as UserIcon,
  Mail,
  Phone,
  Building2,
  Shield,
  KeyRound,
  Smartphone,
  Camera,
  Save,
  Crown,
  ShieldCheck,
  CircleUser,
  Eye,
  EyeOff,
  Check,
  CircleAlert,
} from "lucide-react";
import { Button } from "@accel/ui/components/ui/button";
import { Input } from "@accel/ui/components/ui/input";
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
} from "@accel/ui/components/shared/Modal";
import { PageHeader } from "@accel/ui/components/layout/PageHeader";
import { PasswordStrengthBar } from "@accel/ui/components/shared/PasswordStrengthBar";
import { isStrongPassword } from "@accel/ui/components/shared/password-strength";
import { cn } from "@accel/ui/lib/utils";
import { useAuthStore } from "@/stores/useAuthStore";
import { MOCK_USERS } from "@/mocks/users";
import { USER_ROLE_LABELS } from "@/mocks/users";
import type { UserRole } from "@/types/users";

const ROLE_STYLES: Record<UserRole, { bg: string; text: string; icon: React.ComponentType<{ className?: string }> }> = {
  owner: { bg: "bg-success/15 border-success/30", text: "text-success",          icon: Crown },
  admin: { bg: "bg-info/15 border-info/30",       text: "text-info",             icon: ShieldCheck },
  user:  { bg: "bg-muted border-border",          text: "text-muted-foreground", icon: CircleUser },
};

function RoleBadge({ role }: { role: UserRole }) {
  const s = ROLE_STYLES[role];
  const Icon = s.icon;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-2xs font-bold uppercase tracking-wider", s.bg, s.text)}>
      <Icon className="size-3" />
      {USER_ROLE_LABELS[role]}
    </span>
  );
}

function SectionCard({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <div data-slot="profile-section-card" className="overflow-hidden rounded-xl border border-border bg-card">
      <div data-slot="profile-section-card-header" className="border-b border-border px-5 py-4">
        <h2 className="text-md font-bold text-foreground">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
      </div>
      <div data-slot="profile-section-card-content" className="px-5 py-4">{children}</div>
    </div>
  );
}

export function ChangePasswordModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [current, setCurrent] = React.useState("");
  const [next, setNext] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [showCurrent, setShowCurrent] = React.useState(false);
  const [showNext, setShowNext] = React.useState(false);
  const [showConfirm, setShowConfirm] = React.useState(false);
  const [errors, setErrors] = React.useState<{ current?: string; next?: string; confirm?: string }>({});

  // Reset the form each time the modal opens.
  const [prevOpen, setPrevOpen] = React.useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setCurrent(""); setNext(""); setConfirm("");
      setShowCurrent(false); setShowNext(false); setShowConfirm(false);
      setErrors({});
    }
  }

  const matches = next.length > 0 && next === confirm;

  function submit() {
    const nextErrors: { current?: string; next?: string; confirm?: string } = {};
    if (current.length === 0) nextErrors.current = "Enter your current password.";
    if (next.length < 8) nextErrors.next = "Use at least 8 characters.";
    else if (!isStrongPassword(next))
      nextErrors.next = "Choose a stronger password (mix upper/lowercase, numbers, or symbols).";
    if (!matches) nextErrors.confirm = "Passwords don't match.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    onClose();
    toast.success("Password updated", { description: "You will stay signed in on this device." });
  }

  return (
    <Modal open={open} onOpenChange={(v) => !v && onClose()}>
      <ModalContent size="lg">
        <ModalHeader
          title="Change Password"
          description="You'll stay signed in on this device — other sessions are signed out."
        />
        <ModalBody className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Current Password</label>
            <div className="relative">
              <Input type={showCurrent ? "text" : "password"} value={current} aria-invalid={!!errors.current} onChange={(e) => { setCurrent(e.target.value); if (errors.current) setErrors((p) => ({ ...p, current: undefined })); }} className="h-9 pr-9 text-base" />
              <Button variant="ghost" size="icon-xs" type="button" onClick={() => setShowCurrent((v) => !v)} className="size-auto border-0 hover:bg-transparent dark:hover:bg-transparent absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                {showCurrent ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
              </Button>
            </div>
            {errors.current && <p className="mt-1 text-xs text-severity-critical">{errors.current}</p>}
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">New Password</label>
            <div className="relative">
              <Input type={showNext ? "text" : "password"} value={next} aria-invalid={!!errors.next} placeholder="At least 8 characters" onChange={(e) => { setNext(e.target.value); if (errors.next) setErrors((p) => ({ ...p, next: undefined })); }} className="h-9 pr-9 text-base" />
              <Button variant="ghost" size="icon-xs" type="button" onClick={() => setShowNext((v) => !v)} className="size-auto border-0 hover:bg-transparent dark:hover:bg-transparent absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                {showNext ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
              </Button>
            </div>
            {/* Same strength meter the sign-up flow uses, instead of a rules checklist. */}
            <PasswordStrengthBar className="mt-1.5" password={next} />
            {errors.next && <p className="mt-1 text-xs text-severity-critical">{errors.next}</p>}
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Confirm Password</label>
            <div className="relative">
              <Input type={showConfirm ? "text" : "password"} value={confirm} aria-invalid={!!errors.confirm} placeholder="Re-type your password" onChange={(e) => { setConfirm(e.target.value); if (errors.confirm) setErrors((p) => ({ ...p, confirm: undefined })); }} className="h-9 pr-9 text-base" />
              <Button variant="ghost" size="icon-xs" type="button" onClick={() => setShowConfirm((v) => !v)} aria-label={showConfirm ? "Hide password" : "Show password"} className="size-auto border-0 hover:bg-transparent dark:hover:bg-transparent absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                {showConfirm ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
              </Button>
            </div>
            {errors.confirm ? (
              <p className="mt-1 text-xs text-severity-critical">{errors.confirm}</p>
            ) : (
              <div data-slot="profile-page-password-match" aria-live="polite">
                {confirm && (next === confirm ? (
                  <p className="mt-1.5 flex items-center gap-1 text-2xs font-semibold uppercase tracking-wider text-success">
                    <Check className="size-3" strokeWidth={3} /> Passwords match
                  </p>
                ) : !next.startsWith(confirm) && (
                  <p className="mt-1.5 flex items-center gap-1 text-2xs text-severity-critical">
                    <CircleAlert className="size-3" /> Passwords don't match.
                  </p>
                ))}
              </div>
            )}
          </div>
        </ModalBody>
        <ModalFooter>
          <Button onClick={submit} className="gap-1.5">
            <KeyRound className="size-3.5" />
            Update Password
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

export function TwoFAModal({ open, onClose, onEnable }: { open: boolean; onClose: () => void; onEnable: () => void }) {
  const [code, setCode] = React.useState("");
  const [errors, setErrors] = React.useState<{ code?: string }>({});
  // Reset the form each time the modal opens.
  const [prevOpen, setPrevOpen] = React.useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) { setCode(""); setErrors({}); }
  }

  function submit() {
    if (code.length !== 6) {
      setErrors({ code: "Enter the 6-digit code." });
      return;
    }
    setErrors({});
    onEnable();
    onClose();
  }

  return (
    <Modal open={open} onOpenChange={(v) => !v && onClose()}>
      <ModalContent size="lg">
        <ModalHeader
          title="Enable Two-Factor Authentication"
          description="Scan the QR code with your authenticator app, then enter the 6-digit code."
        />
        <ModalBody className="space-y-4">
          <div data-slot="two-fa-modal-qr" className="flex justify-center">
            <div className="flex size-44 items-center justify-center rounded-lg border border-border bg-background p-3">
              <div className="grid size-full grid-cols-12 grid-rows-12 gap-px">
                {Array.from({ length: 144 }).map((_, i) => (
                  <div key={i} className={cn("rounded-xs", ((i * 37) % 7 < 3 || i % 5 === 0) ? "bg-foreground" : "bg-transparent")} />
                ))}
              </div>
            </div>
          </div>
          <div data-slot="two-fa-modal-secret" className="rounded-lg border border-border bg-background px-3 py-2 text-center">
            <p className="text-2xs font-semibold uppercase tracking-widest text-muted-foreground">Or enter this key</p>
            <p className="mt-0.5 font-mono text-sm text-foreground">JBSWY3DPEHPK3PXPEHPK3PXPEHPK3PXP</p>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">6-digit verification code</label>
            <Input value={code} aria-invalid={!!errors.code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, "").slice(0, 6)); if (errors.code) setErrors((p) => ({ ...p, code: undefined })); }} placeholder="000000" maxLength={6}
              className="h-10 text-center font-mono text-xl tracking-[0.5em]" />
            {errors.code && <p className="mt-1 text-xs text-severity-critical">{errors.code}</p>}
          </div>
        </ModalBody>
        <ModalFooter>
          <Button onClick={submit} className="gap-1.5">
            <ShieldCheck className="size-3.5" />
            Enable 2FA
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

export default function ProfilePage() {
  const authUser = useAuthStore((s) => s.user);
  const seedUser = React.useMemo(() => MOCK_USERS.find((u) => u.isCurrentUser) ?? MOCK_USERS[0], []);

  const [firstName, setFirstName] = React.useState(seedUser.firstName);
  const [lastName, setLastName] = React.useState(seedUser.lastName);
  const [email] = React.useState(authUser?.email ?? seedUser.email);
  const [phone, setPhone] = React.useState(seedUser.phone ?? "");
  // Free-text, matching the Department input in User Management.
  const [department, setDepartment] = React.useState(seedUser.departments.join(", "));
  const [twoFactor, setTwoFactor] = React.useState(seedUser.twoFactorEnabled);
  const [pwdOpen, setPwdOpen] = React.useState(false);
  const [twoFAOpen, setTwoFAOpen] = React.useState(false);

  const role: UserRole = seedUser.role;
  const fullName = [firstName, lastName].filter(Boolean).join(" ");
  const initials = [firstName, lastName].filter(Boolean).map((p) => p[0]).slice(0, 2).join("").toUpperCase();

  const dirty =
    firstName !== seedUser.firstName ||
    lastName !== seedUser.lastName ||
    phone !== (seedUser.phone ?? "") ||
    department !== seedUser.departments.join(", ");

  function saveChanges() {
    toast.success("Profile updated", { description: "Your changes have been saved." });
  }

  function disable2FA() {
    setTwoFactor(false);
    toast.success("Two-factor authentication disabled");
  }

  return (
    <div data-slot="profile-page" className="flex flex-col gap-section">
      <PageHeader>
        <PageHeader.Content>
          <PageHeader.Title>My Profile</PageHeader.Title>
        </PageHeader.Content>
        <PageHeader.Actions>
          <Button disabled={!dirty} onClick={saveChanges} className="gap-1.5">
            <Save className="size-3.5" />
            Save Changes
          </Button>
        </PageHeader.Actions>
      </PageHeader>

      <div data-slot="profile-page-identity" className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 sm:flex-row sm:items-center">
        <div data-slot="profile-page-avatar" className="relative">
          <div className="flex size-20 items-center justify-center rounded-full bg-primary-fill text-2xl font-bold text-primary-foreground">
            {initials}
          </div>
          <Button variant="ghost" size="icon-sm" aria-label="Change profile photo" className="hover:bg-background dark:hover:bg-background absolute -bottom-1 -right-1 flex size-7 items-center justify-center rounded-full border-2 border-card bg-background text-muted-foreground transition-colors hover:text-foreground">
            <Camera className="size-3.5" />
          </Button>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-bold text-foreground">{fullName}</h2>
            <RoleBadge role={role} />
          </div>
          <p className="mt-0.5 text-sm text-muted-foreground">{email}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            User ID <span className="font-mono text-foreground">{seedUser.id}</span> · Joined {seedUser.createdAtDisplay}
          </p>
        </div>
      </div>

      <SectionCard title="Personal Info" description="Your name and contact details.">
        <div data-slot="profile-page-personal-form" className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="profile-first-name" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <UserIcon className="size-3" />
              First Name
            </label>
            <Input id="profile-first-name"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="e.g. Delbin"
              className="h-9 text-base"
            />
          </div>
          <div>
            <label htmlFor="profile-last-name" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <UserIcon className="size-3" />
              Last Name
            </label>
            <Input id="profile-last-name"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="e.g. Arkar"
              className="h-9 text-base"
            />
          </div>
          <div>
            <label htmlFor="profile-email-address" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <Mail className="size-3" />
              Email Address
            </label>
            <Input id="profile-email-address" value={email} disabled className="h-9 text-base" />
            <p className="mt-1 text-xs text-muted-foreground">Email cannot be changed. Contact your admin.</p>
          </div>
          <div>
            <label htmlFor="profile-phone" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <Phone className="size-3" />
              Phone
            </label>
            <Input id="profile-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+65 9123 4567" className="h-9 font-mono text-base" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="profile-department" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <Building2 className="size-3" />
              Department
            </label>
            <Input id="profile-department"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="e.g. Security Operations"
              className="h-9 text-base"
            />
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Role & Workspace" description="Your role and assigned permissions.">
        <div data-slot="profile-page-role" className="space-y-3">
          <div className="flex items-start gap-3 rounded-lg border border-border bg-background p-3.5">
            <Shield className="mt-0.5 size-4 text-muted-foreground" />
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <p className="text-base font-semibold text-foreground">Current Role</p>
                <RoleBadge role={role} />
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Your role is managed by your organization owner — contact them to request changes.
              </p>
            </div>
          </div>
          <div className="rounded-lg border border-border bg-background p-3.5">
            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Site Permissions ({seedUser.sitePermissions.length})
            </p>
            {seedUser.sitePermissions.length === 0 ? (
              <p className="text-sm italic text-muted-foreground">No site permissions granted.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {seedUser.sitePermissions.map((p) => (
                  <span key={p.siteId} className="inline-flex items-center gap-1 rounded-md border border-info/30 bg-info/10 px-2 py-0.5 text-xs font-semibold text-info">
                    {p.siteName}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Authentication" description="Secure your account with a strong password and 2FA.">
        <div data-slot="profile-page-auth" className="space-y-2">
          <div className="flex items-center gap-3 rounded-lg border border-border bg-background px-3.5 py-3">
            <KeyRound className="size-4 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="text-base font-semibold text-foreground">Password</p>
              <p className="text-xs text-muted-foreground">Last changed {seedUser.passwordChangedDisplay}</p>
            </div>
            <Button variant="outline" onClick={() => setPwdOpen(true)}>Change Password</Button>
          </div>
          <div className="flex items-center gap-3 rounded-lg border border-border bg-background px-3.5 py-3">
            <Smartphone className="size-4 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="text-base font-semibold text-foreground">Two-Factor Authentication</p>
                {twoFactor ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-3xs font-bold uppercase tracking-wider text-success">Enabled</span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 text-3xs font-bold uppercase tracking-wider text-warning">Not Enabled</span>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {twoFactor ? "TOTP via Authenticator app" : "Add a layer of protection by requiring a code from your authenticator app."}
              </p>
            </div>
            {twoFactor ? (
              <Button variant="outline" className="border-severity-critical/40 text-severity-critical hover:bg-severity-critical/10" onClick={disable2FA}>
                Disable
              </Button>
            ) : (
              <Button variant="outline" onClick={() => setTwoFAOpen(true)}>Enable 2FA</Button>
            )}
          </div>
        </div>
      </SectionCard>

      <ChangePasswordModal open={pwdOpen} onClose={() => setPwdOpen(false)} />
      <TwoFAModal open={twoFAOpen} onClose={() => setTwoFAOpen(false)} onEnable={() => { setTwoFactor(true); toast.success("Two-factor authentication enabled"); }} />
    </div>
  );
}
