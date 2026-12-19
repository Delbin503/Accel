import { LoaderCircle, AlertCircle, CheckCircle2, ArrowRight } from "lucide-react";
import * as React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@accel/ui/components/ui/button";
import { AuthLayout } from "@/pages/auth/AuthLayout";

/* PROTOTYPE-ONLY async previews — representative loading / failure UI for the
   flow's async actions (sign-in, payment). Not promoted to src. */

export function LoadingPreview() {
  return (
    <AuthLayout>
      <div data-slot="loading-preview" className="flex flex-col items-center gap-4 rounded-xl border border-border bg-card/40 px-6 py-12 text-center backdrop-blur-sm">
        <LoaderCircle className="size-8 animate-spin text-primary-ink" />
        <div>
          <h1 className="text-xl font-bold text-foreground">Working…</h1>
          <p className="mt-1 text-base text-muted-foreground">
            Signing you in / activating your subscription.
          </p>
        </div>
      </div>
    </AuthLayout>
  );
}

export function ErrorPreview({ onRetry }: { onRetry: () => void }) {
  return (
    <AuthLayout>
      <div data-slot="error-preview" className="flex flex-col items-center gap-4 rounded-xl border border-severity-critical/30 bg-severity-critical/[0.05] px-6 py-12 text-center">
        <AlertCircle className="size-8 text-severity-critical" />
        <div>
          <h1 className="text-xl font-bold text-foreground">Something went wrong</h1>
          <p className="mt-1 text-base text-muted-foreground">
            We couldn't complete that step. Check your details and try again.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={onRetry}>Try again</Button>
      </div>
    </AuthLayout>
  );
}

/* Stand-in for the destination dashboard so completion navigations land cleanly. */
export function DonePreview() {
  const navigate = useNavigate();
  return (
    <AuthLayout>
      <div data-slot="done-preview" className="flex flex-col items-center gap-4 rounded-xl border border-success/30 bg-success/[0.05] px-6 py-12 text-center">
        <CheckCircle2 className="size-9 text-success" />
        <div>
          <h1 className="text-xl font-bold text-foreground">You're all set</h1>
          <p className="mt-1 text-base text-muted-foreground">
            Onboarding complete — the dashboard would load here in the real app.
          </p>
        </div>
        <Button size="sm" className="gap-1.5" onClick={() => navigate("/signin")}>
          Restart flow <ArrowRight className="size-3.5" />
        </Button>
      </div>
    </AuthLayout>
  );
}

export function NotInPrototype() {
  return (
    <AuthLayout>
      <div data-slot="not-in-prototype" className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-6 py-12 text-center text-muted-foreground">
        <p className="text-base font-medium text-foreground">Not part of this prototype</p>
        <p className="text-sm">This prototype covers the <strong className="text-foreground">Cloud</strong> onboarding flow. See <strong className="text-foreground">PRD_Onboarding_OnPremise</strong> for the appliance flow.</p>
      </div>
    </AuthLayout>
  );
}

/**
 * The cloud Sign In's "Set up account with a license key" goes to /on-premise/setup.
 * That flow is its own prototype, so hand the route over to PRD_Onboarding_OnPremise,
 * which opens at the path in its URL hash (plus ?from=cloud).
 */
export function GoToOnPremise() {
  const { pathname, state } = useLocation();
  /* Pass on where the user came from, so the setup's Save & exit returns to the cloud Sign In. */
  const from = (state as { from?: string } | null)?.from;
  React.useEffect(() => {
    window.location.assign(`/PRD_Onboarding_OnPremise/#${pathname}${from ? `?from=${from}` : ""}`);
  }, [pathname, from]);
  return (
    <AuthLayout>
      <div data-slot="go-to-onpremise" className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
        <LoaderCircle className="size-4 animate-spin" /> Opening on-premise setup…
      </div>
    </AuthLayout>
  );
}
