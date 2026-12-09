import * as React from "react";
import { toast } from "sonner";
import { ChevronLeft, Eye, EyeOff, Loader2, LogIn, ScanFace } from "lucide-react";
import { Button } from "@accel/ui/components/ui/button";
import { Checkbox } from "@accel/ui/components/ui/checkbox";
import { Input } from "@accel/ui/components/ui/input";
import { Label } from "@accel/ui/components/ui/label";
import { OtpField } from "@accel/ui/components/shared/OtpField";
import { useMobileStore } from "./store";
import { AppIcon } from "./PushBanner";
import { BIG } from "./parts";

/**
 * Sign In, as on the web (src/pages/auth/SignIn.tsx + SignInVerify.tsx): email and
 * password, remember me, forgot password, then a 6-digit email code. No sign-up on
 * mobile — accounts come from an invite. After a first sign-in, Face ID is offered.
 */
export function SignInScreen() {
  const signIn = useMobileStore((s) => s.signIn);
  const hasSignedIn = useMobileStore((s) => s.hasSignedIn);
  const [step, setStep] = React.useState<"credentials" | "verify">("credentials");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPw, setShowPw] = React.useState(false);
  const [remember, setRemember] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [code, setCode] = React.useState("");

  const validEmail = email.includes("@");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!validEmail || password.length < 4) {
      setError("Enter a valid email and password (4+ characters).");
      return;
    }
    setLoading(true);
    window.setTimeout(() => {
      setLoading(false);
      setCode("");
      setStep("verify");
    }, 350);
  }

  function forgot() {
    if (!validEmail) {
      setError("Enter your email first, then tap Forgot password.");
      return;
    }
    setError(null);
    toast.success("Reset link sent", { description: `Check ${email.trim()} for a link to reset your password.` });
  }

  if (step === "verify") {
    return (
      <div data-slot="mobile-sign-in-verify" className="flex h-full flex-col overflow-y-auto px-6 pt-[calc(var(--safe-top)+0.25rem)] pb-[max(var(--safe-bottom),1.5rem)]">
        <Button variant="secondary" size="icon-lg" onClick={() => setStep("credentials")} aria-label="Back to sign in" className="-ml-3 size-10 shrink-0 rounded-full">
          <ChevronLeft className="size-6" />
        </Button>
        <div data-slot="mobile-sign-in-verify-head" className="mt-6 flex flex-col gap-2">
          <h1 data-slot="mobile-sign-in-verify-title" className="text-2xl font-bold tracking-tight text-foreground">Verify your email</h1>
          <p data-slot="mobile-sign-in-verify-text" className="text-md text-muted-foreground">
            We sent a 6-digit code to <span className="font-semibold text-foreground">{email.trim()}</span>. Enter it to finish signing in.
          </p>
        </div>
        <form
          data-slot="mobile-sign-in-verify-form"
          className="mt-8 flex flex-col gap-6"
          onSubmit={(e) => { e.preventDefault(); if (code.length === 6) signIn(); }}
        >
          <OtpField value={code} onChange={setCode} length={6} autoFocus aria-label="Verification code" className="justify-between" />
          <Button type="submit" disabled={code.length < 6} className={BIG}>Verify and sign in</Button>
        </form>
        <p data-slot="mobile-sign-in-verify-resend" className="mt-6 text-center text-sm text-muted-foreground">
          Didn&apos;t get it?{" "}
          <Button variant="link" onClick={() => toast.success("New code sent", { description: email.trim() })} className="h-auto p-0 text-sm font-semibold text-primary-ink">
            Resend code
          </Button>
        </p>
      </div>
    );
  }

  return (
    <div data-slot="mobile-sign-in" className="flex h-full flex-col overflow-y-auto px-6 pt-[calc(var(--safe-top)+2.5rem)] pb-[max(var(--safe-bottom),1.5rem)]">
      <div data-slot="mobile-sign-in-head" className="flex flex-col items-center gap-3 text-center">
        <AppIcon className="size-16 rounded-2xl" />
        <h1 data-slot="mobile-sign-in-title" className="text-2xl font-bold tracking-tight text-foreground">Welcome</h1>
        <p data-slot="mobile-sign-in-text" className="text-md text-muted-foreground">Sign in to your Accel workspace to continue.</p>
      </div>

      <form data-slot="mobile-sign-in-form" onSubmit={submit} noValidate className="mt-8 flex flex-col gap-4">
        <div data-slot="mobile-sign-in-email" className="flex flex-col gap-1.5">
          <Label htmlFor="m-signin-email" className="text-2xs font-bold tracking-wider text-muted-foreground uppercase">Email</Label>
          <Input
            id="m-signin-email"
            type="email"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            aria-invalid={!!error && !validEmail}
            className="h-12 rounded-xl text-md"
          />
        </div>
        <div data-slot="mobile-sign-in-password" className="flex flex-col gap-1.5">
          <Label htmlFor="m-signin-password" className="text-2xs font-bold tracking-wider text-muted-foreground uppercase">Password</Label>
          <div data-slot="mobile-sign-in-password-field" className="relative">
            <Input
              id="m-signin-password"
              type={showPw ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="h-12 rounded-xl pr-12 text-md"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => setShowPw((v) => !v)}
              aria-label={showPw ? "Hide password" : "Show password"}
              className="absolute top-1/2 right-2 size-9 -translate-y-1/2 rounded-full text-muted-foreground"
            >
              {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </Button>
          </div>
        </div>

        <div data-slot="mobile-sign-in-options" className="flex items-center justify-between gap-3">
          <Label htmlFor="m-signin-remember" className="flex min-h-10 items-center gap-2 text-sm font-normal text-muted-foreground">
            <Checkbox id="m-signin-remember" checked={remember} onCheckedChange={(c) => setRemember(c === true)} />
            Remember me
          </Label>
          <Button type="button" variant="link" onClick={forgot} className="h-10 px-0 text-sm font-semibold text-primary-ink">
            Forgot password?
          </Button>
        </div>

        {error && (
          <p data-slot="mobile-sign-in-error" role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
            {error}
          </p>
        )}

        <Button type="submit" disabled={loading} className={BIG}>
          {loading ? <><Loader2 className="size-5 animate-spin" /> Signing in…</> : <><LogIn className="size-5" /> Sign In</>}
        </Button>
        {hasSignedIn && (
          <Button type="button" variant="outline" onClick={signIn} className={BIG}>
            <ScanFace className="size-5" /> Sign in with Face ID
          </Button>
        )}
      </form>

      <p data-slot="mobile-sign-in-footer" className="mt-auto pt-8 text-center text-sm text-muted-foreground">
        New to Accel? Ask your organization&apos;s owner for an invite.
      </p>
    </div>
  );
}
