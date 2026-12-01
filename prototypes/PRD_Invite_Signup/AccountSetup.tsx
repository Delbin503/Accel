import * as React from "react";
import { Eye, EyeOff, CircleAlert, CircleUser, Check } from "lucide-react";
import { Button } from "@accel/ui/components/ui/button";
import { Checkbox } from "@accel/ui/components/ui/checkbox";
import { Input } from "@accel/ui/components/ui/input";
import { DepartmentSelect } from "@/components/app/DepartmentSelect";
import { cn } from "@accel/ui/lib/utils";
import { AccelMark } from "./shared";
import { roleLabel, type InviteContext } from "./invite";
import { PhoneField } from "@accel/ui/components/shared/PhoneField";
import { DEFAULT_DIAL_CODE } from "./phoneCodes";
import { phoneNumberError } from "@accel/ui/lib/dialCodes";

export interface AccountProfile {
  firstName: string;
  lastName: string;
  phone: string;
  departments: string[];
}

/* Role pill — mirrors the dashboard RoleBadge palette. */
function RolePill({ role }: { role: InviteContext["role"] }) {
  const styles: Record<InviteContext["role"], string> = {
    owner: "bg-success/15 text-success",
    admin: "bg-primary/10 text-primary-ink",
    user: "bg-warning/15 text-warning",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-2xs font-bold uppercase tracking-wider",
        styles[role]
      )}
    >
      {roleLabel(role)}
    </span>
  );
}

function initials(email: string): string {
  const local = email.split("@")[0] ?? "";
  const parts = local.split(/[.\-_]+/).filter(Boolean);
  const chars = parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}` : local.slice(0, 2);
  return chars.toUpperCase();
}

/* Field label — matches the EditUserModal pattern in the live app. */
const labelClass = "mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground";
const inputClass =
  "h-9 w-full rounded-md border border-input bg-background px-3 text-base text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none shadow-none md:text-base dark:bg-background focus-visible:border-primary focus-visible:ring-0";

const MIN_PASSWORD = 8;

/** Lightweight strength score 0–4 from length + character variety. */
function passwordStrength(pw: string): { score: number; label: string; barClass: string; textClass: string } {
  let score = 0;
  if (pw.length >= MIN_PASSWORD) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (pw.length >= 12 && score >= 3) score = 4;
  const meta = [
    { label: "Too short", barClass: "bg-muted", textClass: "text-muted-foreground" },
    { label: "Weak", barClass: "bg-severity-critical", textClass: "text-severity-critical" },
    { label: "Fair", barClass: "bg-warning", textClass: "text-warning" },
    { label: "Good", barClass: "bg-success", textClass: "text-success" },
    { label: "Strong", barClass: "bg-success", textClass: "text-success" },
  ];
  return { score, ...meta[score] };
}

export function AccountSetup({
  invite,
  onComplete,
}: {
  invite: InviteContext;
  onComplete: (profile: AccountProfile) => void;
}) {
  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const [dialCode, setDialCode] = React.useState(DEFAULT_DIAL_CODE);
  const [phoneNumber, setPhoneNumber] = React.useState("");
  const [departments, setDepartments] = React.useState<string[]>([]);
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [showPw, setShowPw] = React.useState(false);
  const [agreed, setAgreed] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(false);

  const pwLongEnough = password.length >= MIN_PASSWORD;
  const pwMatches = confirm.length > 0 && password === confirm;
  const firstNameValid = firstName.trim().length >= 1;
  const lastNameValid = lastName.trim().length >= 1;
  const strength = passwordStrength(password);

  /* An incomplete phone number blocks setup; an empty one is fine (phone is optional). */
  const phoneValid = !phoneNumberError(dialCode, phoneNumber);
  const canSubmit = firstNameValid && lastNameValid && departments.length > 0 && phoneValid && pwLongEnough && pwMatches && agreed;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (!canSubmit) return;
    const phone = phoneNumber.trim() ? `${dialCode} ${phoneNumber.trim()}` : "";
    onComplete({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      phone,
      departments,
    });
  }

  return (
    <div data-slot="account-setup" className="mx-auto flex min-h-screen w-full max-w-[520px] flex-col px-5 py-10">
      <header data-slot="account-setup-header" className="mb-7 flex flex-col items-center text-center">
        <AccelMark size="lg" />
        <h1 className="mt-6 text-3xl font-bold tracking-tight text-foreground">Set up your account</h1>
        <p className="mt-1.5 text-md text-muted-foreground">
          <strong className="text-foreground">{invite.inviterName}</strong> invited you to{" "}
          <strong className="text-foreground">{invite.orgName}</strong>. Complete your profile to get started.
        </p>
      </header>

      {/* Identity chip — same layout as the live app's Edit User modal header. */}
      <div data-slot="account-setup-identity" className="mb-5 flex items-center gap-2.5 rounded-lg border border-border bg-background px-3 py-2.5">
        <div className="flex size-9 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary-ink">
          {initials(invite.email)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-semibold text-foreground">{invite.email}</p>
          <p className="text-xs text-muted-foreground">Invited by {invite.inviterName}</p>
        </div>
        <RolePill role={invite.role} />
      </div>

      <form data-slot="account-setup-form" onSubmit={handleSubmit} className="space-y-3" noValidate>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="firstName" className={labelClass}>First Name</label>
            <div className="relative">
              <CircleUser className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="firstName"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="e.g. Delbin"
                autoComplete="given-name"
                className={cn(inputClass, "pl-9", submitted && !firstNameValid && "border-severity-critical")}
              />
            </div>
            {submitted && !firstNameValid && (
              <p className="mt-1 flex items-center gap-1 text-2xs text-severity-critical">
                <CircleAlert className="size-3" /> Enter your first name.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="lastName" className={labelClass}>Last Name</label>
            <div className="relative">
              <CircleUser className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="lastName"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="e.g. Arkar"
                autoComplete="family-name"
                className={cn(inputClass, "pl-9", submitted && !lastNameValid && "border-severity-critical")}
              />
            </div>
            {submitted && !lastNameValid && (
              <p className="mt-1 flex items-center gap-1 text-2xs text-severity-critical">
                <CircleAlert className="size-3" /> Enter your last name.
              </p>
            )}
          </div>
        </div>

        <div>
          <label className={labelClass}>Phone</label>
          <PhoneField dialCode={dialCode} number={phoneNumber} onDialCode={setDialCode} onNumber={setPhoneNumber} />
        </div>

        <div>
          <label className={labelClass}>Department</label>
          <DepartmentSelect
            value={departments}
            onChange={setDepartments}
            placeholder="Select departments"
            className={submitted && departments.length === 0 ? "border-severity-critical" : undefined}
          />
          {submitted && departments.length === 0 && (
            <p className="mt-1 flex items-center gap-1 text-2xs text-severity-critical">
              <CircleAlert className="size-3" /> Select at least one department.
            </p>
          )}
        </div>

        <div>
          <label htmlFor="password" className={labelClass}>Password</label>
          <div className="relative">
            <Input
              id="password"
              type={showPw ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              autoComplete="new-password"
              className={cn(inputClass, "pr-10", submitted && !pwLongEnough && "border-severity-critical")}
            />
            <Button
              variant="ghost"
              size="icon-xs"
              type="button"
              onClick={() => setShowPw((v) => !v)}
              aria-label={showPw ? "Hide password" : "Show password"}
              className="absolute right-2.5 top-1/2 size-auto -translate-y-1/2 p-0 text-muted-foreground transition-colors hover:bg-transparent hover:text-foreground active:not-aria-[haspopup]:-translate-y-1/2 dark:hover:bg-transparent"
            >
              {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </Button>
          </div>
          {password.length > 0 && (
            <div className="mt-1.5">
              <div className="flex gap-1">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className={cn(
                      "h-1 flex-1 rounded-full transition-colors",
                      i < strength.score ? strength.barClass : "bg-muted"
                    )}
                  />
                ))}
              </div>
              <p className={cn("mt-1 text-2xs font-semibold uppercase tracking-wider", strength.textClass)}>
                {strength.label}
              </p>
            </div>
          )}
        </div>

        <div>
          <label htmlFor="confirm" className={labelClass}>Confirm Password</label>
          <Input
            id="confirm"
            type={showPw ? "text" : "password"}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="Re-enter your password"
            autoComplete="new-password"
            className={cn(inputClass, confirm.length > 0 && !pwMatches && !password.startsWith(confirm) && "border-severity-critical")}
          />
          {/* Says so as soon as the two agree; flags a mismatch once it can't be a prefix still being typed. */}
          <div data-slot="account-setup-password-match" aria-live="polite">
            {pwMatches ? (
              <p className="mt-1 flex items-center gap-1 text-2xs font-semibold uppercase tracking-wider text-success">
                <Check className="size-3" strokeWidth={3} /> Passwords match
              </p>
            ) : confirm.length > 0 && !password.startsWith(confirm) && (
              <p className="mt-1 flex items-center gap-1 text-2xs text-severity-critical">
                <CircleAlert className="size-3" /> Passwords don't match.
              </p>
            )}
          </div>
        </div>

        {/* Terms agreement */}
        <label htmlFor="terms" className="flex items-center gap-2.5 pt-1">
          <Checkbox id="terms" checked={agreed} onCheckedChange={(v) => setAgreed(v === true)} />
          <span className="text-sm text-foreground">
            I agree to the{" "}
            <a href="#" className="font-medium text-primary-ink underline hover:text-primary-hover">Terms of Service</a> and{" "}
            <a href="#" className="font-medium text-primary-ink underline hover:text-primary-hover">Privacy Policy</a>.
          </span>
        </label>

        <Button type="submit" disabled={!canSubmit} className="mt-2 w-full" size="lg">
          Create account
        </Button>
      </form>
    </div>
  );
}
