import * as React from "react";
import { useNavigate } from "react-router-dom";
import {
  ChevronDown,
  CircleUser,
  CreditCard,
  Crown,
  Eye,
  Info,
  LogIn,
  LogOut,
  Settings,
  ShieldCheck,
  User,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@accel/ui/components/ui/dropdown-menu";
import { ConfirmDialog } from "@accel/ui/components/shared/ConfirmDialog";
import { Button } from "@accel/ui/components/ui/button";
import { cn } from "@accel/ui/lib/utils";
import { useAuthStore, type UserRole } from "@/stores/useAuthStore";

/* ─── Role badge (mirrors User Management's RoleBadge) ───────────────────── */

const PROFILE_ROLE_STYLES: Record<
  UserRole,
  { label: string; icon: React.ElementType; classes: string }
> = {
  owner:    { label: "Owner",    icon: Crown,       classes: "bg-success/15 border-success/30 text-success" },
  admin:    { label: "Admin",    icon: ShieldCheck, classes: "bg-info/15 border-info/30 text-info" },
  operator: { label: "Operator", icon: CircleUser,  classes: "bg-warning/15 border-warning/30 text-warning" },
  viewer:   { label: "Viewer",   icon: Eye,         classes: "bg-success/15 border-success/30 text-success" },
};

function ProfileRoleBadge({ role }: { role: UserRole }) {
  const s = PROFILE_ROLE_STYLES[role];
  const Icon = s.icon;
  return (
    <span
      data-slot="profile-role-badge"
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-2xs font-bold uppercase tracking-wider",
        s.classes
      )}
    >
      <Icon data-slot="profile-role-badge-icon" className="size-3" />
      {s.label}
    </span>
  );
}

/* ─── Top-bar account menu ──────────────────────────────────────────────── */

interface UserMenuProps {
  className?: string;
}

export function UserMenu({ className }: UserMenuProps) {
  const user = useAuthStore((s) => s.user);
  const signOut = useAuthStore((s) => s.signOut);
  const navigate = useNavigate();
  const [signOutOpen, setSignOutOpen] = React.useState(false);

  /* Signed out (e.g. after "Sign out", then back to a page): keep the corner
     filled with a way back in rather than leaving it empty. */
  if (!user) {
    return (
      <Button data-slot="user-menu-sign-in" variant="outline" size="sm" onClick={() => navigate("/signin")} className={cn("gap-1.5", className)}>
        <LogIn className="size-4" />
        Sign in
      </Button>
    );
  }

  function go(path: string) {
    navigate(path);
  }

  function confirmSignOut() {
    setSignOutOpen(false);
    signOut();
    navigate("/signin", { replace: true });
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Open account menu"
            data-slot="user-menu"
            className={cn(
              "flex h-8 items-center gap-2 rounded-full border border-transparent pl-0.5 pr-1.5 transition-colors duration-[var(--duration-fast)] ease-standard hover:border-border hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              className
            )}
          >
            <span data-slot="user-menu-avatar" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-fill text-2xs font-bold text-primary-foreground">
              {user.initials}
            </span>

            <span data-slot="user-menu-identity" className="hidden min-w-0 flex-col items-start leading-tight md:flex">
              <span data-slot="user-menu-name" className="truncate text-sm font-medium text-foreground">{user.name}</span>
              <span data-slot="user-menu-role" className="truncate text-2xs text-muted-foreground">
                {PROFILE_ROLE_STYLES[user.role].label}
              </span>
            </span>

            <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className="w-64 p-0">
          <div data-slot="user-menu-header" className="border-b border-border px-3 py-3">
            <div data-slot="user-menu-profile" className="flex items-center gap-2.5">
              <div data-slot="user-menu-header-avatar" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-fill text-sm font-bold text-primary-foreground">
                {user.initials}
              </div>
              <div data-slot="user-menu-details" className="min-w-0 flex-1">
                <p data-slot="user-menu-header-name" className="truncate text-base font-bold text-foreground">{user.name}</p>
                <p data-slot="user-menu-email" className="truncate text-xs text-muted-foreground">{user.email}</p>
                <div data-slot="user-menu-role-badge" className="mt-1">
                  <ProfileRoleBadge role={user.role} />
                </div>
              </div>
            </div>
          </div>

          <div data-slot="user-menu-links" className="p-1">
            <DropdownMenuItem className="gap-2 px-2.5 py-2 text-base" onClick={() => go("/profile")}>
              <User className="size-4 text-muted-foreground" />
              My Profile
            </DropdownMenuItem>
            <DropdownMenuItem className="gap-2 px-2.5 py-2 text-base" onClick={() => go("/settings")}>
              <Settings className="size-4 text-muted-foreground" />
              Settings
            </DropdownMenuItem>
            <DropdownMenuItem className="gap-2 px-2.5 py-2 text-base" onClick={() => go("/billing")}>
              <CreditCard className="size-4 text-muted-foreground" />
              Billing & License
            </DropdownMenuItem>
            <DropdownMenuItem className="gap-2 px-2.5 py-2 text-base" onClick={() => go("/system-info")}>
              <Info className="size-4 text-muted-foreground" />
              System Info
            </DropdownMenuItem>
          </div>

          <DropdownMenuSeparator className="my-0" />

          <div data-slot="user-menu-sign-out" className="p-1">
            <DropdownMenuItem
              className="gap-2 px-2.5 py-2 text-base text-severity-critical focus:text-severity-critical"
              onClick={() => setSignOutOpen(true)}
            >
              <LogOut className="size-4" />
              Sign Out
            </DropdownMenuItem>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        open={signOutOpen}
        onOpenChange={setSignOutOpen}
        destructive
        title="Sign out?"
        description="Are you sure you want to sign out? You'll return to the sign-in screen on this device."
        confirmLabel="Sign Out"
        onConfirm={confirmSignOut}
      />
    </>
  );
}
