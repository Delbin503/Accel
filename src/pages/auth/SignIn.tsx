import * as React from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Mail, Lock, Eye, EyeOff, LogIn, AlertCircle, Loader2, Play, KeyRound, ChevronRight } from "lucide-react";
import { Button } from "@accel/ui/components/ui/button";
import { Input } from "@accel/ui/components/ui/input";
import { AuthLayout } from "./AuthLayout";
import { cn } from "@accel/ui/lib/utils";
import { MOCK_USERS } from "@/mocks/users";
import { Checkbox } from "@accel/ui/components/ui/checkbox";
import { ItemButton, ItemMedia, ItemContent, ItemTitle, ItemDescription } from "@accel/ui/components/ui/item";

export default function SignInPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPw, setShowPw] = React.useState(false);
  const [remember, setRemember] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  const redirectTo = (location.state as { from?: string } | null)?.from ?? "/";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.includes("@") || password.length < 4) {
      setError("Enter a valid email and password (4+ characters).");
      return;
    }
    setLoading(true);
    setTimeout(() => {
      // A suspended account stops here, before the verification step — no point
      // asking for a code that can't establish a session either way.
      const account = MOCK_USERS.find(
        (u) => u.email.toLowerCase() === email.trim().toLowerCase()
      );
      if (account?.status === "suspended") {
        navigate("/account-suspended", {
          state: { email: account.email, suspension: account.suspension },
          replace: true,
        });
        return;
      }
      // Email verification step before the session is established.
      navigate("/signin/verify", { state: { email, from: redirectTo } });
    }, 250);
  }

  return (
    <AuthLayout hideBrand>
      <div data-slot="sign-in-page">
        <div data-slot="sign-in-page-header" className="mb-6 flex flex-col items-center text-center">
          <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-secondary shadow-lg shadow-secondary/25">
            <Play className="size-7 fill-media-foreground text-media-foreground" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Welcome
          </h1>
          <p className="mt-2 text-base text-muted-foreground">
            Sign in to your Accel workspace to continue.
          </p>
        </div>

        <form data-slot="sign-in-page-form" onSubmit={submit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="h-10 pl-9 text-base"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                type={showPw ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="h-10 px-9 text-base"
              />
              <Button
                variant="ghost"
                size="icon-xs"
                type="button"
                onClick={() => setShowPw((v) => !v)}
                className="absolute right-3 top-1/2 size-auto -translate-y-1/2 border-0 p-0 text-muted-foreground hover:bg-transparent hover:text-foreground active:not-aria-[haspopup]:-translate-y-1/2 dark:hover:bg-transparent"
                aria-label={showPw ? "Hide password" : "Show password"}
              >
                {showPw ? (
                  <EyeOff className="size-3.5" />
                ) : (
                  <Eye className="size-3.5" />
                )}
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <Checkbox
                checked={remember}
                onCheckedChange={(c) => setRemember(c === true)}
                className="size-3.5"
              />
              Keep me signed in
            </label>
            <Link
              to="/forgot-password"
              className="text-sm font-semibold text-primary-ink hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-md border border-severity-critical/30 bg-severity-critical/[0.08] px-3 py-2 text-sm text-severity-critical">
              <AlertCircle className="size-3.5 flex-shrink-0" />
              {error}
            </div>
          )}

          <Button
            type="submit"
            className="mt-2 h-10 w-full gap-2 text-base"
            disabled={loading}
          >
            {loading ? (
              <>
                <Loader2 className="size-3.5 animate-spin" /> Signing in…
              </>
            ) : (
              <>
                <LogIn className="size-3.5" /> Sign In
              </>
            )}
          </Button>
        </form>

        {/* On-premise appliances are activated with a license key, not a cloud sign-up. */}
        <div data-slot="sign-in-page-onprem-divider" className="my-5 flex items-center gap-3 text-sm text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          Or
          <span className="h-px flex-1 bg-border" />
        </div>

        <ItemButton
          data-slot="sign-in-page-license"
          variant="outline"
          onClick={() => navigate("/on-premise/setup", { state: { from: "cloud" } })}
          className="px-4 py-3"
        >
          <ItemMedia className="bg-primary/10 text-primary-ink">
            <KeyRound className="size-4" />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>Set up account with a license key</ItemTitle>
            <ItemDescription>Activate your on-premise license, then configure the site and members.</ItemDescription>
          </ItemContent>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
        </ItemButton>

        <p data-slot="sign-in-page-footer" className="mt-6 text-center text-sm text-muted-foreground">
          Don't have an account?{" "}
          <Link
            to="/signup"
            className={cn("font-semibold text-primary-ink hover:underline")}
          >
            Create one
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
