import * as React from "react";
import { toast } from "sonner";
import {
  CreditCard, Download, CheckCircle2, AlertCircle, Clock,
  Plus, ChevronDown, ChevronRight, X, Building2, Sparkles, Zap, Rocket, Check,
  AlertTriangle, Trash2, Star, RefreshCw,
  Mail, Globe, SlidersHorizontal, ChevronUp,
  XCircle, RotateCcw, Ban, ArrowRight, LayoutGrid, CalendarClock,
} from "lucide-react";
import { Button } from "@accel/ui/components/ui/button";
import { Input } from "@accel/ui/components/ui/input";
import { ItemButton } from "@accel/ui/components/ui/item";
import { SegmentedControl, SegmentedControlItem } from "@accel/ui/components/ui/segmented-control";
import { DataTable, type DataTableColumn } from "@accel/ui/components/shared/DataTable";
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
} from "@accel/ui/components/shared/Modal";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@accel/ui/components/ui/select";
import { PageHeader } from "@accel/ui/components/layout/PageHeader";
import { KpiCard, KpiGrid } from "@accel/ui/components/shared/KpiCard";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import { ConfirmDialog } from "@accel/ui/components/shared/ConfirmDialog";
import { FilterDropdown } from "@accel/ui/components/shared/FilterDropdown";
import { DateRangeBar } from "@accel/ui/components/shared/DateRangeBar";
import { cn } from "@accel/ui/lib/utils";
import { MOCK_USERS } from "@/mocks/users";
import {
  PLANS, MOCK_INVOICES, SEAT_PRICING, ACCOUNT_SUBSCRIPTION,
  type Invoice, type PlanTier,
} from "@/mocks/licenses";
import { useSubscriptionsStore } from "@/stores/useSubscriptionsStore";
import { ReduceUsageModal } from "./ReduceUsageModal";
import { overLimits, type UsageMember, type UsageSite } from "./usageLimits";

const PLAN_RANK: Record<PlanTier, number> = { starter: 0, professional: 1, enterprise: 2 };

/* ── Mock camera usage per subscription (hardcoded for demo) ─────────────── */

const USAGE_DATA: Record<string, { usedCameras: number; usedSeats: number; usedNvrs: number }> = {
  "SUB-2026-001": { usedCameras: 18, usedSeats: 14, usedNvrs: 4 },
  "SUB-2026-002": { usedCameras: 22, usedSeats: 9,  usedNvrs: 2 },
  "SUB-2026-003": { usedCameras: 24, usedSeats: 7,  usedNvrs: 3 },
  "SUB-2026-004": { usedCameras: 5,  usedSeats: 3,  usedNvrs: 1 },
  "SUB-2026-005": { usedCameras: 20, usedSeats: 12, usedNvrs: 2 },
  "SUB-2026-006": { usedCameras: 4,  usedSeats: 5,  usedNvrs: 1 },
  "SUB-2026-007": { usedCameras: 30, usedSeats: 18, usedNvrs: 3 },
};

/* ── Saved card type ──────────────────────────────────────────────────────── */

interface SavedCard {
  id: string;
  brand: "Visa" | "Mastercard" | "Amex";
  last4: string;
  expiryMonth: string;
  expiryYear: string;
  isDefault: boolean;
}

const INITIAL_CARDS: SavedCard[] = [
  { id: "card-1", brand: "Visa", last4: "4242", expiryMonth: "12", expiryYear: "2028", isDefault: true },
  { id: "card-2", brand: "Mastercard", last4: "5555", expiryMonth: "08", expiryYear: "2027", isDefault: false },
];

/* ── Helpers ──────────────────────────────────────────────────────────────── */

const PLAN_ICONS: Record<PlanTier, React.ElementType> = {
  starter: Sparkles,
  professional: Zap,
  enterprise: Rocket,
};

const PLAN_COLORS: Record<PlanTier, { bg: string; border: string; text: string; chip: string }> = {
  starter:      { bg: "bg-info/10",       border: "border-info/40",       text: "text-info",       chip: "bg-info/15 text-info"           },
  professional: { bg: "bg-violet/10",     border: "border-violet/40",     text: "text-violet",     chip: "bg-violet/15 text-violet"        },
  enterprise:   { bg: "bg-success/10",    border: "border-success/40",    text: "text-success",    chip: "bg-success/15 text-success"      },
};

const INVOICE_STATUS = {
  paid:    { bg: "bg-success/15 border-success/30",           text: "text-success",      icon: CheckCircle2, label: "Paid"    },
  pending: { bg: "bg-warning/15 border-warning/30",           text: "text-warning",      icon: Clock,        label: "Pending" },
  failed:  { bg: "bg-severity-critical/15 border-severity-critical/30", text: "text-severity-critical", icon: AlertCircle,  label: "Failed"  },
};

/* ── Charges for a cycle ───────────────────────────────────────────────────── */

type Seats = { owner: number; admin: number; user: number };

/** Plan base + seat add-ons for one billing cycle. Annual takes the plan's
    annual price; seats have no annual discount, so they bill as 12 months. */
function cycleCharges(tier: PlanTier, seats: Seats, cycle: "monthly" | "annual") {
  const plan = PLANS[tier];
  const userSeats = seats.admin + seats.user;
  const seatsMonthly = seats.admin * SEAT_PRICING.admin.pricePerMonth + seats.user * SEAT_PRICING.user.pricePerMonth;
  const annual = cycle === "annual";
  const lines: { label: string; note: string; amount: number }[] = [
    { label: `${plan.name} plan`, note: `${annual ? "Annual" : "Monthly"} base · incl. owner seat`, amount: annual ? plan.pricePerYear : plan.pricePerMonth },
    ...(userSeats > 0
      ? [{ label: "User seats (Add On)", note: annual ? `${userSeats} seats × 12 months` : `${userSeats} seats`, amount: annual ? seatsMonthly * 12 : seatsMonthly }]
      : []),
  ];
  return { lines, total: lines.reduce((sum, l) => sum + l.amount, 0) };
}

/* ── Section card ─────────────────────────────────────────────────────────── */

function SectionCard({ title, description, action, children, className, bodyClassName }: {
  title: string; description?: string; action?: React.ReactNode; children: React.ReactNode;
  className?: string; bodyClassName?: string;
}) {
  return (
    <div data-slot="billing-section-card" className={cn("flex flex-col overflow-hidden rounded-xl border border-border bg-card", className)}>
      <div data-slot="billing-section-card-header" className="flex flex-shrink-0 items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-md font-bold text-foreground">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      <div data-slot="billing-section-card-content" className={cn("flex-1 px-5 py-4", bodyClassName)}>{children}</div>
    </div>
  );
}

/* ── Payment card display ─────────────────────────────────────────────────── */

function PaymentCardRow({ card, onSetDefault, onRemove, canRemove }: {
  card: SavedCard;
  onSetDefault: () => void;
  onRemove: () => void;
  canRemove: boolean;
}) {
  const brandColors: Record<string, string> = {
    Visa: "text-info",
    Mastercard: "text-severity-critical",
    Amex: "text-success",
  };
  return (
    <div data-slot="payment-card-row" className={cn(
      "flex items-center gap-3 rounded-lg border bg-background p-3 transition-colors",
      card.isDefault ? "border-primary/40 bg-primary/[0.02]" : "border-border"
    )}>
      <div className="flex size-9 items-center justify-center rounded-lg bg-secondary/15">
        <CreditCard className={cn("size-4", brandColors[card.brand] ?? "text-secondary-foreground")} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="text-base font-bold text-foreground">{card.brand} ···· {card.last4}</p>
          {card.isDefault && (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-1.5 py-px text-3xs font-bold uppercase tracking-wider text-primary-ink">
              <Star className="size-2.5" /> Default
            </span>
          )}
        </div>
        <p className="text-xs text-muted-foreground">Expires {card.expiryMonth}/{card.expiryYear}</p>
      </div>
      <div className="flex items-center gap-1.5">
        {!card.isDefault && (
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={onSetDefault}>
            Set default
          </Button>
        )}
        {canRemove && (
          <Button variant="ghost" size="icon-sm" onClick={onRemove} aria-label={`Remove ${card.brand} card ending ${card.last4}`}
            className="dark:hover:bg-severity-critical/10 hover:text-severity-critical flex size-7 items-center justify-center rounded-md border border-severity-critical/30 text-severity-critical hover:bg-severity-critical/10">
            <Trash2 className="size-3" />
          </Button>
        )}
      </div>
    </div>
  );
}

/* ── Add Card modal (reused from payment flow) ────────────────────────────── */

export function AddCardModal({ open, onClose, onSave }: {
  open: boolean; onClose: () => void;
  onSave: (last4: string, expiry: string, brand: "Visa" | "Mastercard" | "Amex") => void;
}) {
  const [cardName, setCardName] = React.useState("");
  const [cardNumber, setCardNumber] = React.useState("");
  const [expiry, setExpiry] = React.useState("");
  const [cvc, setCvc] = React.useState("");
  const [errors, setErrors] = React.useState<{ cardName?: string; cardNumber?: string; expiry?: string; cvc?: string }>({});

  // Clear the form each time the modal opens (adjusted during render rather
  // than in an effect).
  const [prevOpen, setPrevOpen] = React.useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) { setCardName(""); setCardNumber(""); setExpiry(""); setCvc(""); setErrors({}); }
  }

  const cleaned = cardNumber.replace(/\s/g, "");
  const last4 = cleaned.slice(-4);

  function handleAdd() {
    const next: { cardName?: string; cardNumber?: string; expiry?: string; cvc?: string } = {};
    if (cardName.trim().length === 0) next.cardName = "Name on card is required.";
    if (cleaned.length < 13) next.cardNumber = "Enter a valid card number.";
    if (!/^\d{2}\/\d{2}$/.test(expiry)) next.expiry = "Enter a valid expiry (MM/YY).";
    if (cvc.length < 3) next.cvc = "Enter a valid CVC.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    onSave(last4, expiry, detectBrand(cleaned));
  }

  function formatCard(v: string) {
    return v.replace(/\D/g, "").slice(0, 19).replace(/(\d{4})(?=\d)/g, "$1 ");
  }
  function formatExpiry(v: string) {
    const d = v.replace(/\D/g, "").slice(0, 4);
    return d.length >= 3 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
  }
  function detectBrand(num: string): "Visa" | "Mastercard" | "Amex" {
    if (num.startsWith("4")) return "Visa";
    if (num.startsWith("5")) return "Mastercard";
    return "Amex";
  }

  return (
    <Modal open={open} onOpenChange={(v) => !v && onClose()}>
      <ModalContent size="lg">
        <ModalHeader
          title="Add Payment Method"
          description="Card details are encrypted — never stored here."
        />
        <ModalBody className="space-y-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Name on Card</label>
            <Input value={cardName} onChange={(e) => { setCardName(e.target.value); setErrors((p) => ({ ...p, cardName: undefined })); }} placeholder="Delbin Arkar" className="h-9 text-base" aria-invalid={!!errors.cardName} />
            {errors.cardName && <p className="mt-1 text-xs text-severity-critical">{errors.cardName}</p>}
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Card Number</label>
            <Input value={cardNumber} onChange={(e) => { setCardNumber(formatCard(e.target.value)); setErrors((p) => ({ ...p, cardNumber: undefined })); }} placeholder="1234 5678 9012 3456" className="h-9 font-mono text-base" inputMode="numeric" aria-invalid={!!errors.cardNumber} />
            {errors.cardNumber && <p className="mt-1 text-xs text-severity-critical">{errors.cardNumber}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Expiry</label>
              <Input value={expiry} onChange={(e) => { setExpiry(formatExpiry(e.target.value)); setErrors((p) => ({ ...p, expiry: undefined })); }} placeholder="MM/YY" className="h-9 font-mono text-base" inputMode="numeric" aria-invalid={!!errors.expiry} />
              {errors.expiry && <p className="mt-1 text-xs text-severity-critical">{errors.expiry}</p>}
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">CVC</label>
              <Input value={cvc} onChange={(e) => { setCvc(e.target.value.replace(/\D/g, "").slice(0, 4)); setErrors((p) => ({ ...p, cvc: undefined })); }} placeholder="123" className="h-9 font-mono text-base" inputMode="numeric" aria-invalid={!!errors.cvc} />
              {errors.cvc && <p className="mt-1 text-xs text-severity-critical">{errors.cvc}</p>}
            </div>
          </div>
        </ModalBody>
        <ModalFooter>
          <Button onClick={handleAdd} className="gap-1.5">
            <CreditCard className="size-3.5" /> Add Card
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/* ── Retry payment modal ──────────────────────────────────────────────────── */

export function RetryPaymentModal({ open, invoice, cards, onClose, onAddCard, onConfirm }: {
  open: boolean;
  invoice: Invoice | null;
  cards: SavedCard[];
  onClose: () => void;
  onAddCard: () => void;
  onConfirm: (cardId: string) => void;
}) {
  const defaultCardId = () => cards.find((c) => c.isDefault)?.id ?? cards[0]?.id ?? "";
  const [selected, setSelected] = React.useState<string>(() => (open ? defaultCardId() : ""));

  // Preselect the default card when the modal opens or the card list changes
  // (adjusted during render rather than in an effect).
  const [prevSync, setPrevSync] = React.useState({ open, cards });
  if (prevSync.open !== open || prevSync.cards !== cards) {
    setPrevSync({ open, cards });
    if (open) setSelected(defaultCardId());
  }

  if (!invoice) return null;
  const total = invoice.amount + Math.round(invoice.amount * 0.07);
  const brandColors: Record<string, string> = { Visa: "text-info", Mastercard: "text-severity-critical", Amex: "text-success" };

  return (
    <Modal open={open} onOpenChange={(v) => !v && onClose()}>
      <ModalContent size="sm">
        <ModalHeader
          title="Retry Payment"
          description={<>Choose a card to re-attempt the charge for <strong className="text-foreground">{invoice.id}</strong>.</>}
        />
        <ModalBody className="space-y-3">
          <div data-slot="retry-payment-modal-alert" className="flex items-start gap-3 rounded-lg border border-severity-critical/40 bg-severity-critical/[0.06] p-3 text-sm">
            <AlertTriangle className="mt-0.5 size-4 flex-shrink-0 text-severity-critical" />
            <p className="text-muted-foreground">
              The previous charge of <strong className="text-foreground">${total.toLocaleString()}</strong> failed.
              Select a card below — or update your card details — and we'll try again.
            </p>
          </div>

          <div data-slot="retry-payment-modal-cards" className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Payment card</p>
            {cards.map((card) => (
              <ItemButton variant="plain" selected={selected === card.id} key={card.id} onClick={() => setSelected(card.id)}
                className={cn("text-inherit",
                  "flex w-full items-center gap-3 rounded-lg border bg-background px-3 py-2.5 text-left transition-colors",
                  selected === card.id ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"
                )}>
                <div className={cn("flex size-3.5 flex-shrink-0 items-center justify-center rounded-full border",
                  selected === card.id ? "border-primary" : "border-muted-foreground/40")}>
                  {selected === card.id && <span className="size-2 rounded-full bg-primary" />}
                </div>
                <CreditCard className={cn("size-4 flex-shrink-0", brandColors[card.brand] ?? "text-secondary")} />
                <div className="min-w-0 flex-1">
                  <p className="text-base font-semibold text-foreground">{card.brand} ···· {card.last4}</p>
                  <p className="text-2xs text-muted-foreground">Expires {card.expiryMonth}/{card.expiryYear}</p>
                </div>
                {card.isDefault && (
                  <span className="rounded-full bg-primary/15 px-1.5 py-px text-3xs font-bold uppercase tracking-wider text-primary-ink">Default</span>
                )}
              </ItemButton>
            ))}
          </div>

          <Button variant="ghost" size="default" onClick={onAddCard}
            className="h-auto shrink whitespace-normal hover:bg-transparent dark:hover:bg-transparent flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-border px-3 py-2.5 text-sm font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground">
            <Plus className="size-3.5" /> Use a different card / update details
          </Button>
        </ModalBody>
        <ModalFooter>
          <Button disabled={!selected} onClick={() => onConfirm(selected)} className="gap-1.5">
            <RefreshCw className="size-3.5" /> Retry ${total.toLocaleString()}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/* ── Purchase / confirm plan modal ────────────────────────────────────────── */

export function PurchasePlanModal({ tier, cycle, cards, onClose, onAddCard, onConfirm }: {
  tier: PlanTier | null;
  cycle: "monthly" | "annual";
  cards: SavedCard[];
  onClose: () => void;
  onAddCard: () => void;
  onConfirm: (cardId: string) => void;
}) {
  const defaultCardId = () => cards.find((c) => c.isDefault)?.id ?? cards[0]?.id ?? "";
  const [selected, setSelected] = React.useState<string>(() => (tier ? defaultCardId() : ""));

  // Preselect the default card when a plan is chosen or the card list changes
  // (adjusted during render rather than in an effect).
  const [prevSync, setPrevSync] = React.useState({ tier, cards });
  if (prevSync.tier !== tier || prevSync.cards !== cards) {
    setPrevSync({ tier, cards });
    if (tier) setSelected(defaultCardId());
  }

  if (!tier) return null;
  const plan = PLANS[tier];
  const color = PLAN_COLORS[tier];
  const Icon = PLAN_ICONS[tier];
  const price = cycle === "annual" ? plan.pricePerYear : plan.pricePerMonth;
  const brandColors: Record<string, string> = { Visa: "text-info", Mastercard: "text-severity-critical", Amex: "text-success" };

  return (
    <Modal open onOpenChange={(v) => !v && onClose()}>
      <ModalContent size="sm">
        <ModalHeader
          title="Confirm subscription"
          description="Review your plan and choose a payment method to activate your account."
        />
        <ModalBody className="space-y-4">
          {/* Plan summary */}
          <div data-slot="purchase-plan-modal-summary" className={cn("flex items-center gap-3 rounded-lg border p-3", color.border, color.bg)}>
            <div className={cn("flex size-10 flex-shrink-0 items-center justify-center rounded-lg border bg-background/40", color.border)}>
              <Icon className={cn("size-5", color.text)} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-md font-bold text-foreground">{plan.name} plan</p>
              <p className="text-2xs text-muted-foreground">{cycle === "annual" ? "Annual" : "Monthly"} billing · incl. owner seat</p>
            </div>
            <div className="text-right">
              <p className={cn("font-mono text-lg font-bold", color.text)}>${price.toLocaleString()}</p>
              <p className="text-2xs text-muted-foreground">/{cycle === "annual" ? "yr" : "mo"}</p>
            </div>
          </div>

          {/* Payment method */}
          <div data-slot="purchase-plan-modal-payment" className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Payment method</p>
            {cards.length === 0 && (
              <p className="rounded-lg border border-dashed border-border px-3 py-3 text-center text-sm text-muted-foreground">
                No cards on file. Add one to continue.
              </p>
            )}
            {cards.map((card) => (
              <ItemButton variant="plain" selected={selected === card.id} key={card.id} onClick={() => setSelected(card.id)}
                className={cn("text-inherit",
                  "flex w-full items-center gap-3 rounded-lg border bg-background px-3 py-2.5 text-left transition-colors",
                  selected === card.id ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"
                )}>
                <div className={cn("flex size-3.5 flex-shrink-0 items-center justify-center rounded-full border",
                  selected === card.id ? "border-primary" : "border-muted-foreground/40")}>
                  {selected === card.id && <span className="size-2 rounded-full bg-primary" />}
                </div>
                <CreditCard className={cn("size-4 flex-shrink-0", brandColors[card.brand] ?? "text-secondary")} />
                <div className="min-w-0 flex-1">
                  <p className="text-base font-semibold text-foreground">{card.brand} ···· {card.last4}</p>
                  <p className="text-2xs text-muted-foreground">Expires {card.expiryMonth}/{card.expiryYear}</p>
                </div>
                {card.isDefault && (
                  <span className="rounded-full bg-primary/15 px-1.5 py-px text-3xs font-bold uppercase tracking-wider text-primary-ink">Default</span>
                )}
              </ItemButton>
            ))}
            <Button variant="ghost" size="default" onClick={onAddCard}
              className="h-auto shrink whitespace-normal hover:bg-transparent dark:hover:bg-transparent flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-border px-3 py-2.5 text-sm font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground">
              <Plus className="size-3.5" /> Add a new card
            </Button>
          </div>
        </ModalBody>
        <ModalFooter>
          <Button disabled={!selected} onClick={() => onConfirm(selected)} className="gap-1.5">
            <Check className="size-3.5" /> Confirm & subscribe
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/* ── Switch monthly → annual modal ────────────────────────────────────────── */

/* An in-place change of billing cycle — same plan, seats and sites. The annual
   term starts today; unused time on the monthly period comes off the first
   annual charge, so nothing is paid twice and nothing has to be cancelled. */
export function SwitchToAnnualModal({ tier, seats, credit, daysLeft, renewsOn, cards, onClose, onAddCard, onConfirm }: {
  tier: PlanTier;
  seats: Seats;
  /** Unused monthly time, credited against the annual charge. */
  credit: number;
  daysLeft: number;
  /** When the new annual term renews. */
  renewsOn: string;
  cards: SavedCard[];
  onClose: () => void;
  onAddCard: () => void;
  onConfirm: (cardId: string) => void;
}) {
  // Mounted only while open, so the default card is picked fresh each time.
  const [selected, setSelected] = React.useState<string>(() => cards.find((c) => c.isDefault)?.id ?? cards[0]?.id ?? "");

  const plan = PLANS[tier];
  const color = PLAN_COLORS[tier];
  const Icon = PLAN_ICONS[tier];
  const monthly = cycleCharges(tier, seats, "monthly").total;
  const annual = cycleCharges(tier, seats, "annual");
  const saving = monthly * 12 - annual.total;
  const dueToday = annual.total - credit;
  const brandColors: Record<string, string> = { Visa: "text-info", Mastercard: "text-severity-critical", Amex: "text-success" };

  return (
    <Modal open onOpenChange={(v) => !v && onClose()}>
      <ModalContent size="lg">
        <ModalHeader
          title="Switch to annual billing"
          description={<>Your {plan.name} plan, seats and sites stay exactly as they are. Annual billing starts today — no need to cancel.</>}
        />
        <ModalBody className="space-y-4">
          {/* Monthly vs annual */}
          <div data-slot="switch-to-annual-modal-comparison" className="grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-border bg-background p-3">
              <p className="text-2xs font-semibold uppercase tracking-widest text-muted-foreground">Now · Monthly</p>
              <p className="mt-1 font-mono text-lg font-bold text-foreground">
                ${monthly.toLocaleString()}<span className="text-xs font-medium text-muted-foreground">/mo</span>
              </p>
              <p className="text-2xs text-muted-foreground">${(monthly * 12).toLocaleString()} a year</p>
            </div>
            <div className={cn("relative rounded-lg border p-3", color.border, color.bg)}>
              <p className="text-2xs font-semibold uppercase tracking-widest text-muted-foreground">New · Annual</p>
              <p className={cn("mt-1 font-mono text-lg font-bold", color.text)}>
                ${annual.total.toLocaleString()}<span className="text-xs font-medium text-muted-foreground">/yr</span>
              </p>
              <p className="text-2xs text-muted-foreground">≈ ${Math.round(annual.total / 12).toLocaleString()}/mo</p>
              {saving > 0 && (
                <span className="absolute right-2 top-2 rounded-full bg-success/15 px-1.5 py-px text-3xs font-bold uppercase tracking-wider text-success">
                  Save ${saving.toLocaleString()}/yr
                </span>
              )}
            </div>
          </div>

          {/* What's charged today */}
          <div data-slot="switch-to-annual-modal-charge-summary" className="overflow-hidden rounded-lg border border-border bg-background">
            <div className="flex items-center gap-2.5 border-b border-border px-3.5 py-2.5">
              <Icon className={cn("size-4", color.text)} />
              <p className="text-sm font-semibold text-foreground">Charged today</p>
            </div>
            <div className="space-y-1.5 px-3.5 py-3">
              {annual.lines.map((li) => (
                <div key={li.label} className="flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="text-foreground">{li.label}</p>
                    <p className="text-2xs text-muted-foreground">{li.note}</p>
                  </div>
                  <span className="shrink-0 font-mono text-foreground">${li.amount.toLocaleString()}</span>
                </div>
              ))}
              {credit > 0 && (
                <div className="flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="text-foreground">Unused monthly time</p>
                    <p className="text-2xs text-muted-foreground">{daysLeft} days left on this month, credited</p>
                  </div>
                  <span className="shrink-0 font-mono text-success">−${credit.toLocaleString()}</span>
                </div>
              )}
            </div>
            <div className="flex items-baseline justify-between border-t border-border px-3.5 py-2.5">
              <div>
                <p className="text-sm font-bold text-foreground">Due today</p>
                <p className="text-2xs text-muted-foreground">Tax added on the invoice</p>
              </div>
              <span className="font-mono text-xl font-bold text-foreground">${dueToday.toLocaleString()}</span>
            </div>
          </div>

          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <CalendarClock className="mt-px size-3.5 shrink-0" />
            <span>
              Renews on <strong className="text-foreground">{renewsOn}</strong> at ${annual.total.toLocaleString()}/yr.
              No more monthly charges after today.
            </span>
          </p>

          {/* Payment method */}
          <div data-slot="switch-to-annual-modal-payment" className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Payment method</p>
            {cards.map((card) => (
              <ItemButton variant="plain" selected={selected === card.id} key={card.id} type="button" onClick={() => setSelected(card.id)}
                className={cn("text-inherit",
                  "flex w-full items-center gap-3 rounded-lg border bg-background px-3 py-2.5 text-left transition-colors",
                  selected === card.id ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"
                )}>
                <div className={cn("flex size-3.5 flex-shrink-0 items-center justify-center rounded-full border",
                  selected === card.id ? "border-primary" : "border-muted-foreground/40")}>
                  {selected === card.id && <span className="size-2 rounded-full bg-primary" />}
                </div>
                <CreditCard className={cn("size-4 flex-shrink-0", brandColors[card.brand] ?? "text-secondary")} />
                <div className="min-w-0 flex-1">
                  <p className="text-base font-semibold text-foreground">{card.brand} ···· {card.last4}</p>
                  <p className="text-2xs text-muted-foreground">Expires {card.expiryMonth}/{card.expiryYear}</p>
                </div>
                {card.isDefault && (
                  <span className="rounded-full bg-primary/15 px-1.5 py-px text-3xs font-bold uppercase tracking-wider text-primary-ink">Default</span>
                )}
              </ItemButton>
            ))}
            <Button variant="ghost" size="default" type="button" onClick={onAddCard}
              className="h-auto shrink whitespace-normal hover:bg-transparent dark:hover:bg-transparent flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-border px-3 py-2.5 text-sm font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground">
              <Plus className="size-3.5" /> Add a new card
            </Button>
          </div>
        </ModalBody>
        <ModalFooter>
          <Button disabled={!selected} onClick={() => onConfirm(selected)} className="gap-1.5">
            <Check className="size-3.5" /> Switch & pay ${dueToday.toLocaleString()}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/* ── Invoice detail drawer ────────────────────────────────────────────────── */

export function InvoiceDetailDrawer({ invoice, onRetryPayment, onClose }: {
  invoice: Invoice | null; onRetryPayment: () => void; onClose: () => void;
}) {
  if (!invoice) return null;
  const s = INVOICE_STATUS[invoice.status];
  const Icon = s.icon;
  const PlanIcon = PLAN_ICONS[invoice.planTier];
  const planColor = PLAN_COLORS[invoice.planTier];
  const lineItems = [
    ...cycleCharges(invoice.planTier, invoice.seats, invoice.billingCycle).lines,
    ...(invoice.credit ? [{ label: invoice.credit.label, note: "Credit", amount: -invoice.credit.amount }] : []),
  ];
  const subtotal = invoice.amount;
  const taxes = Math.round(subtotal * 0.07);
  const total = subtotal + taxes;
  const dateLabel = invoice.status === "paid" ? "Paid" : invoice.status === "pending" ? "Due" : "Issued";
  const dateValue = invoice.status === "pending" ? invoice.dueDisplay : invoice.issuedDisplay;

  return (
    <div data-slot="invoice-detail-drawer" className="fixed inset-0 z-50">
      <div data-slot="invoice-detail-drawer-backdrop" className="absolute inset-0 bg-scrim/40 backdrop-blur-sm" onClick={onClose} />
      <div data-slot="invoice-detail-drawer-panel" className="absolute right-0 top-0 flex h-full w-[min(560px,90vw)] flex-col overflow-hidden bg-card shadow-modal">
        <div data-slot="invoice-detail-drawer-header" className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="flex items-start gap-2.5">
            <div className={cn("flex size-9 items-center justify-center rounded-lg border", planColor.border, planColor.bg)}>
              <PlanIcon className={cn("size-4", planColor.text)} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-md font-bold text-foreground">{invoice.periodDisplay} invoice</h3>
                <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-2xs font-bold uppercase tracking-wider", s.bg, s.text)}>
                  <Icon className="size-3" /> {s.label}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">{invoice.planName}</p>
            </div>
          </div>
          <Button variant="ghost" size="icon-sm" onClick={onClose} className="dark:hover:bg-muted flex size-7 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground">
            <X className="size-4" />
          </Button>
        </div>

        <div data-slot="invoice-detail-drawer-body" className="flex-1 space-y-5 overflow-y-auto p-5">
          {invoice.status === "failed" && (
            <div className="flex items-start gap-3 rounded-lg border border-severity-critical/40 bg-severity-critical/[0.06] p-3">
              <AlertTriangle className="mt-0.5 size-4 flex-shrink-0 text-severity-critical" />
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold text-severity-critical">Payment failed</p>
                <p className="mt-0.5 text-muted-foreground">The charge for this invoice could not be processed. Please update your payment method and retry.</p>
              </div>
              <Button size="sm" variant="outline" onClick={onRetryPayment} className="flex-shrink-0 gap-1.5 border-severity-critical/40 text-severity-critical hover:bg-severity-critical/10">
                <RefreshCw className="size-3.5" /> Retry
              </Button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            <div>
              <p className="text-2xs font-semibold uppercase tracking-widest text-muted-foreground">Invoice number</p>
              <p className="mt-0.5 font-mono text-sm text-primary-ink">{invoice.id}</p>
            </div>
            <div>
              <p className="text-2xs font-semibold uppercase tracking-widest text-muted-foreground">{dateLabel}</p>
              <p className="mt-0.5 text-sm text-foreground">{dateValue}</p>
            </div>
            <div>
              <p className="text-2xs font-semibold uppercase tracking-widest text-muted-foreground">Status</p>
              <p className={cn("mt-0.5 text-sm font-semibold", s.text)}>{s.label}</p>
            </div>
            <div>
              <p className="text-2xs font-semibold uppercase tracking-widest text-muted-foreground">Payment method</p>
              <p className="mt-0.5 text-sm text-foreground">{invoice.paymentMethod}</p>
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Charges</p>
            <div className="overflow-hidden rounded-lg border border-border bg-background">
              <div className="divide-y divide-border/60">
                {lineItems.map((li) => (
                  <div key={li.label} className="flex items-center justify-between px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="text-sm text-foreground">{li.label}</p>
                      <p className="text-2xs text-muted-foreground">{li.note}</p>
                    </div>
                    <span className={cn("font-mono text-sm", li.amount < 0 ? "text-success" : "text-foreground")}>
                      {li.amount < 0 ? `−$${(-li.amount).toLocaleString()}` : `$${li.amount.toLocaleString()}`}
                    </span>
                  </div>
                ))}
              </div>
              <div className="space-y-1.5 border-t border-border px-3.5 py-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="font-mono text-foreground">${subtotal.toLocaleString()}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Tax (7%)</span>
                  <span className="font-mono text-foreground">${taxes.toLocaleString()}</span>
                </div>
                <div className="mt-1 flex items-center justify-between border-t border-border/60 pt-2 text-md font-bold text-foreground">
                  <span>Total</span>
                  <span className="font-mono">${total.toLocaleString()}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div data-slot="invoice-detail-drawer-footer" className="border-t border-border px-5 py-3.5">
          {invoice.status === "failed" ? (
            <Button onClick={onRetryPayment} className="w-full gap-1.5">
              <RefreshCw className="size-3.5" /> Retry Payment
            </Button>
          ) : invoice.status === "pending" ? (
            <Button className="w-full gap-1.5">
              <CreditCard className="size-3.5" /> Pay Now
            </Button>
          ) : (
            <Button className="w-full gap-1.5">
              <Download className="size-3.5" /> Download PDF
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── Billing Details section ──────────────────────────────────────────────── */

interface BillingDetails {
  email: string;
  company: string;
  taxId: string;
  address: string;
  city: string;
  state: string;
  postcode: string;
  country: string;
}

function BillingDetailsSection({ className }: { className?: string }) {
  const [editing, setEditing] = React.useState(false);
  const [details, setDetails] = React.useState<BillingDetails>({
    email: "billing@acmecorp.com",
    company: "Acme Corp Pte Ltd",
    taxId: "",
    address: "",
    city: "Singapore",
    state: "",
    postcode: "",
    country: "Singapore",
  });
  const [draft, setDraft] = React.useState<BillingDetails>(details);
  const [errors, setErrors] = React.useState<Partial<Record<keyof BillingDetails, string>>>({});

  function patch(k: keyof BillingDetails, v: string) {
    setDraft((d) => ({ ...d, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  }

  function save() {
    const next: Partial<Record<keyof BillingDetails, string>> = {};
    if (draft.email.trim().length === 0) next.email = "Email is required.";
    if (draft.company.trim().length === 0) next.company = "Company is required.";
    if (draft.address.trim().length === 0) next.address = "Address is required.";
    if (draft.city.trim().length === 0) next.city = "City is required.";
    if (draft.postcode.trim().length === 0) next.postcode = "Postcode is required.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setDetails(draft);
    setEditing(false);
    toast.success("Billing details saved", { description: "Future invoices will use these details." });
  }

  return (
    <SectionCard
      title="Billing Details"
      description="Applied to all future invoice PDFs across this account."
      className={className}
      action={
        !editing ? (
          <Button size="sm" variant="outline" onClick={() => { setDraft(details); setEditing(true); }}>
            Edit
          </Button>
        ) : null
      }
    >
      {!editing ? (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          {[
            ["Billing Email", details.email],
            ["Company / Organisation", details.company || "—"],
            ["Tax ID / VAT", details.taxId || "—"],
            ["Country", details.country],
            ["Address", details.address || "—"],
            ["City", details.city || "—"],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-2xs font-semibold uppercase tracking-widest text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 text-base text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <div data-slot="billing-details-form" className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Billing Email *
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input value={draft.email} onChange={(e) => patch("email", e.target.value)} className="h-9 pl-9 text-base" placeholder="billing@company.com" aria-invalid={!!errors.email} />
              </div>
              {errors.email && <p className="mt-1 text-xs text-severity-critical">{errors.email}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Company / Organisation</label>
              <div className="relative">
                <Building2 className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input value={draft.company} onChange={(e) => patch("company", e.target.value)} className="h-9 pl-9 text-base" placeholder="Acme Corp Pte Ltd" aria-invalid={!!errors.company} />
              </div>
              {errors.company && <p className="mt-1 text-xs text-severity-critical">{errors.company}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Tax ID / VAT Number (Optional)</label>
              <Input value={draft.taxId} onChange={(e) => patch("taxId", e.target.value)} className="h-9 text-base" placeholder="e.g. GST-201234567A" />
            </div>
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Street Address</label>
              <Input value={draft.address} onChange={(e) => patch("address", e.target.value)} className="h-9 text-base" placeholder="8 Marina Boulevard" aria-invalid={!!errors.address} />
              {errors.address && <p className="mt-1 text-xs text-severity-critical">{errors.address}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">City</label>
              <Input value={draft.city} onChange={(e) => patch("city", e.target.value)} className="h-9 text-base" placeholder="Singapore" aria-invalid={!!errors.city} />
              {errors.city && <p className="mt-1 text-xs text-severity-critical">{errors.city}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">State / Province (Optional)</label>
              <Input value={draft.state} onChange={(e) => patch("state", e.target.value)} className="h-9 text-base" placeholder="Optional" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Postcode</label>
              <Input value={draft.postcode} onChange={(e) => patch("postcode", e.target.value)} className="h-9 text-base" placeholder="018984" aria-invalid={!!errors.postcode} />
              {errors.postcode && <p className="mt-1 text-xs text-severity-critical">{errors.postcode}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Country</label>
              <div className="relative">
                <Globe className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Select value={draft.country} onValueChange={(v) => patch("country", v)}>
                  <SelectTrigger className="h-9 w-full pl-9 text-base">
                    <SelectValue placeholder="Select country" />
                  </SelectTrigger>
                  <SelectContent>
                    {["Singapore", "Malaysia", "Thailand", "United States", "United Kingdom", "Australia", "Japan"].map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 border-t border-border pt-3">
            <Button size="sm" onClick={save} className="gap-1.5">
              <Check className="size-3.5" /> Save Details
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
          </div>
        </div>
      )}
    </SectionCard>
  );
}

/* ── Invoices table ───────────────────────────────────────────────────────── */

const INVOICE_TONE: Record<Invoice["status"], "success" | "warning" | "critical"> = {
  paid: "success",
  pending: "warning",
  failed: "critical",
};

function InvoicesTable({ invoices, onOpen, onRetry }: {
  invoices: Invoice[];
  onOpen: (inv: Invoice) => void;
  onRetry: (inv: Invoice) => void;
}) {
  const columns: DataTableColumn<Invoice>[] = [
    {
      key: "issued",
      header: "ISSUED",
      className: "whitespace-nowrap text-sm text-foreground",
      headClassName: "whitespace-nowrap",
      cell: (inv) => inv.issuedDisplay,
    },
    {
      key: "invoice",
      header: "INVOICE",
      className: "whitespace-nowrap",
      cell: (inv) => (
        <span className="font-mono text-sm font-semibold text-muted-foreground transition-colors group-hover:text-primary-ink">{inv.id}</span>
      ),
    },
    {
      key: "period",
      header: "PERIOD",
      className: "whitespace-nowrap text-sm font-medium text-foreground transition-colors group-hover:text-primary-ink",
      headClassName: "whitespace-nowrap",
      cell: (inv) => inv.periodDisplay,
    },
    {
      key: "plan",
      header: "SUBSCRIPTION PLAN",
      headClassName: "whitespace-nowrap",
      cell: (inv) => {
        const color = PLAN_COLORS[inv.planTier];
        const PlanIcon = PLAN_ICONS[inv.planTier];
        return (
          <div className="flex items-center gap-2">
            <div className={cn("flex size-6 flex-shrink-0 items-center justify-center rounded border", color.border, color.bg)}>
              <PlanIcon className={cn("size-3", color.text)} />
            </div>
            <span className="text-sm font-medium text-foreground">{inv.planName}</span>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "STATUS",
      headClassName: "whitespace-nowrap",
      cell: (inv) => (
        <div className="flex items-center gap-2">
          <StatusBadge tone={INVOICE_TONE[inv.status]}>{INVOICE_STATUS[inv.status].label}</StatusBadge>
          {inv.status === "failed" && (
            <Button variant="ghost" size="xs"
              onClick={(e) => { e.stopPropagation(); onRetry(inv); }}
              className="h-auto border-0 shrink whitespace-normal justify-start dark:hover:bg-severity-critical/10 hover:text-severity-critical inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-2xs font-semibold text-severity-critical hover:bg-severity-critical/10"
            >
              <RefreshCw className="size-2.5" /> Retry
            </Button>
          )}
        </div>
      ),
    },
    {
      key: "amount",
      header: "AMOUNT",
      align: "right",
      className: "whitespace-nowrap font-mono text-sm font-bold text-foreground",
      headClassName: "whitespace-nowrap",
      cell: (inv) => `$${inv.amount.toLocaleString()}`,
    },
    {
      key: "open",
      header: <span className="sr-only">Open invoice</span>,
      align: "right",
      className: "px-3",
      headClassName: "whitespace-nowrap",
      cell: () => (
        <ChevronRight className="ml-auto size-4 text-muted-foreground/40 transition-colors group-hover:text-primary-ink" />
      ),
    },
  ];

  return (
    <div data-slot="invoices-table" className="overflow-hidden rounded-xl border border-border bg-card">
      <DataTable
        variant="list"
        columns={columns}
        data={invoices}
        getRowId={(inv) => inv.id}
        onRowClick={onOpen}
        getRowClassName={() => "transition-colors"}
        empty={{ variant: "inline", title: "No invoices match the current filters." }}
      />
    </div>
  );
}

/* ── Invoice filter panel ─────────────────────────────────────────────────── */

const ALL_SITES = Array.from(
  new Set(MOCK_INVOICES.flatMap((inv) => inv.sites))
).sort();

const INVOICE_STATUS_FILTER_OPTIONS = [
  { value: "paid", label: "Paid" },
  { value: "failed", label: "Failed" },
  { value: "pending", label: "Pending" },
] as const;

const INVOICE_SITE_FILTER_OPTIONS = ALL_SITES.map((s) => ({ value: s, label: s }));

type InvoiceSort = "newest" | "amount-high" | "amount-low";

/* ── Invoice date filter ──────────────────────────────────────────────────── */

const INVOICE_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "01 Jun 2026" → "2026-06-01". */
function invoiceIso(display: string): string {
  const m = display.match(/(\d{1,2}) (\w{3}) (\d{4})/);
  if (!m) return "";
  return `${m[3]}-${String(INVOICE_MONTHS.indexOf(m[2]) + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}
/* Invoices are monthly, so the presets count in months back from the newest one. */
const INVOICE_TODAY = MOCK_INVOICES.map((inv) => invoiceIso(inv.issuedDisplay)).sort().at(-1) ?? "";
type InvoiceDatePreset = "all" | "month" | "quarter" | "year" | "custom";
const INVOICE_DATE_PRESETS: { key: InvoiceDatePreset; label: string }[] = [
  { key: "all", label: "All time" },
  { key: "month", label: "This Month" },
  { key: "quarter", label: "Last 3 Months" },
  { key: "year", label: "This Year" },
];
function monthsBefore(iso: string, months: number): string {
  const [y, m] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 - months, 1)).toISOString().slice(0, 10);
}
function invoiceInRange(iso: string, preset: InvoiceDatePreset, from: string, to: string): boolean {
  if (preset === "all") return true;
  if (preset === "month") return iso.slice(0, 7) === INVOICE_TODAY.slice(0, 7);
  if (preset === "quarter") return iso >= monthsBefore(INVOICE_TODAY, 2) && iso <= INVOICE_TODAY;
  if (preset === "year") return iso.slice(0, 4) === INVOICE_TODAY.slice(0, 4);
  return (!from || iso >= from) && (!to || iso <= to);
}

function InvoiceFilterPanel({ statusFilter, siteFilter, onStatusChange, onSiteChange }: {
  statusFilter: string[];
  siteFilter: string[];
  onStatusChange: (v: string[]) => void;
  onSiteChange: (v: string[]) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const activeCount = statusFilter.length + siteFilter.length;
  return (
    <div data-slot="invoice-filter-panel" className="rounded-xl border border-border bg-card">
      <div data-slot="invoice-filter-panel-header" className="flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 transition-colors hover:bg-muted/30">
        <ItemButton variant="plain" type="button" onClick={() => setOpen((v) => !v)} className="text-inherit flex min-w-0 flex-1 items-center gap-2.5 text-left">
          <SlidersHorizontal className="size-4 flex-shrink-0 text-muted-foreground" />
          <span className="text-base font-semibold text-foreground">Filters</span>
          {activeCount > 0 ? (
            <span className="rounded-full bg-primary-fill px-2 py-px text-xs font-semibold text-primary-foreground">{activeCount} active</span>
          ) : (
            <div className="hidden flex-wrap gap-1.5 sm:flex">
              {["All statuses", "All sites"].map((l) => (
                <span key={l} className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">{l}</span>
              ))}
            </div>
          )}
        </ItemButton>
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon-xs" type="button" aria-label={open ? "Collapse filters" : "Expand filters"} onClick={() => setOpen((v) => !v)} className="size-auto border-0 hover:bg-transparent dark:hover:bg-transparent">
            {open ? <ChevronUp className="size-4 text-muted-foreground" /> : <ChevronDown className="size-4 text-muted-foreground" />}
          </Button>
        </div>
      </div>
      {open && (
        <div data-slot="invoice-filter-panel-body" className="space-y-3 rounded-b-xl border-t border-border bg-background px-4 py-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Status</div>
              <FilterDropdown label="All statuses" options={INVOICE_STATUS_FILTER_OPTIONS} selected={statusFilter} onChange={onStatusChange} />
            </div>
            <div>
              <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Site</div>
              <FilterDropdown label="All sites" options={INVOICE_SITE_FILTER_OPTIONS} selected={siteFilter} onChange={onSiteChange} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Plan card (available plans / resubscribe) ────────────────────────────── */

function PlanCard({ tier, cycle, previous, current = false, currentTier, onSelect }: {
  tier: PlanTier;
  cycle: "monthly" | "annual";
  previous: boolean;
  /** The account's active plan — shown, but not selectable. */
  current?: boolean;
  /** The active plan, to word the button as an upgrade or a downgrade. */
  currentTier?: PlanTier;
  onSelect: () => void;
}) {
  const plan = PLANS[tier];
  const color = PLAN_COLORS[tier];
  const Icon = PLAN_ICONS[tier];
  const price = cycle === "annual" ? plan.pricePerYear : plan.pricePerMonth;
  return (
    <div data-slot="plan-card" className={cn(
      "relative flex flex-col rounded-xl border bg-card p-5 transition-colors",
      current ? cn(color.border, color.bg) : plan.highlight ? "border-primary/50" : "border-border"
    )}>
      {plan.highlight && (
        <span className="absolute -top-2.5 left-5 rounded-full bg-primary-fill px-2 py-0.5 text-3xs font-bold uppercase tracking-wider text-primary-foreground">
          Most popular
        </span>
      )}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className={cn("flex size-9 flex-shrink-0 items-center justify-center rounded-lg border", color.border, color.bg)}>
            <Icon className={cn("size-4", color.text)} />
          </div>
          <div className="min-w-0">
            <p className="text-md font-bold text-foreground">{plan.name}</p>
            <p className="text-2xs text-muted-foreground">{plan.tagline}</p>
          </div>
        </div>
        {(previous || current) && (
          <span className={cn(
            "flex-shrink-0 rounded-full border px-2 py-0.5 text-3xs font-semibold uppercase tracking-wider",
            current ? cn(color.border, color.text) : "border-border bg-muted text-muted-foreground"
          )}>
            {current ? "Current" : "Previous"}
          </span>
        )}
      </div>
      <div data-slot="plan-card-price" className="mt-4 flex items-baseline gap-1">
        <span className="font-mono text-3xl font-bold text-foreground">${price.toLocaleString()}</span>
        <span className="text-sm text-muted-foreground">/{cycle === "annual" ? "yr" : "mo"} base</span>
      </div>
      <ul data-slot="plan-card-features" className="mt-4 flex-1 space-y-1.5">
        {plan.features.slice(0, 5).map((f) => (
          <li key={f} className="flex items-start gap-2 text-sm text-muted-foreground">
            <Check className={cn("mt-0.5 size-3.5 flex-shrink-0", color.text)} />
            <span>{f}</span>
          </li>
        ))}
      </ul>
      {current ? (
        <Button disabled variant="outline" className="mt-5 w-full">Current plan</Button>
      ) : (
        <Button
          onClick={onSelect}
          variant={plan.highlight ? "default" : "outline"}
          className="mt-5 w-full gap-1.5"
        >
          {previous ? "Resubscribe to" : currentTier && PLAN_RANK[tier] < PLAN_RANK[currentTier] ? "Downgrade to" : currentTier ? "Upgrade to" : "Switch to"} {plan.name}
          <ArrowRight className="size-3.5" />
        </Button>
      )}
    </div>
  );
}

/* ── Billing cycle toggle ─────────────────────────────────────────────────── */

type BillingCycle = "monthly" | "annual";

const ANNUAL_SAVINGS_PCT = Math.max(
  ...(Object.values(PLANS).map((p) => Math.round((1 - p.pricePerYear / (p.pricePerMonth * 12)) * 100)))
);

function BillingCycleToggle({ value, onChange }: {
  value: BillingCycle;
  onChange: (c: BillingCycle) => void;
}) {
  const options: { key: BillingCycle; label: string }[] = [
    { key: "monthly", label: "Monthly" },
    { key: "annual", label: "Annually" },
  ];
  return (
    <SegmentedControl data-slot="billing-cycle-toggle" type="single" value={value} onValueChange={(next) => next && onChange(next as BillingCycle)} aria-label="Billing cycle" className="inline-flex items-center gap-1 rounded-lg border border-border bg-card p-1">
      {options.map((o) => {
        const active = value === o.key;
        return (
          <SegmentedControlItem
            key={o.key}
            value={o.key}
            className={cn(
              "h-auto data-[state=on]:bg-primary-fill data-[state=on]:text-primary-foreground data-[state=on]:shadow-none gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold transition-colors",
              active ? "bg-primary-fill text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            {o.label}
            {o.key === "annual" && ANNUAL_SAVINGS_PCT > 0 && (
              <span className={cn(
                "rounded-full px-1.5 py-px text-3xs font-bold uppercase tracking-wider",
                active ? "bg-primary-foreground/20 text-primary-foreground" : "bg-success/15 text-success"
              )}>
                Save {ANNUAL_SAVINGS_PCT}%
              </span>
            )}
          </SegmentedControlItem>
        );
      })}
    </SegmentedControl>
  );
}

/* ── Tabs ─────────────────────────────────────────────────────────────────── */

type TabKey = "overview" | "invoices";

function TabSwitcher({ value, onChange }: {
  value: TabKey;
  onChange: (k: TabKey) => void;
}) {
  const tabs: { key: TabKey; label: string }[] = [
    { key: "overview", label: "Overview" },
    { key: "invoices", label: "Invoices" },
  ];
  return (
    <SegmentedControl data-slot="billing-tab-switcher" type="single" value={value} onValueChange={(next) => next && onChange(next as TabKey)} className="inline-flex items-center gap-1 rounded-lg border border-border bg-card p-1">
      {tabs.map((t) => {
        const active = value === t.key;
        return (
          <SegmentedControlItem key={t.key} value={t.key}
            className={cn(
              "h-auto data-[state=on]:bg-primary-fill data-[state=on]:text-primary-foreground data-[state=on]:shadow-none gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold transition-colors",
              active ? "bg-primary-fill text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}>
            {t.label}
          </SegmentedControlItem>
        );
      })}
    </SegmentedControl>
  );
}

/* ── Page ─────────────────────────────────────────────────────────────────── */

export default function BillingPage() {
  const subs = useSubscriptionsStore((s) => s.subscriptions);

  const [tab, setTab] = React.useState<TabKey>("overview");

  /* ── Account subscription lifecycle (active → cancelling → cancelled) ─── */
  const [accountStatus, setAccountStatus] = React.useState<"active" | "cancelling" | "cancelled">("active");
  const [planTier, setPlanTier] = React.useState<PlanTier>(ACCOUNT_SUBSCRIPTION.planTier);
  const [cancelOpen, setCancelOpen] = React.useState(false);
  const [resumeOpen, setResumeOpen] = React.useState(false);
  const [showPlans, setShowPlans] = React.useState(false);
  const [planCycle, setPlanCycle] = React.useState<BillingCycle>(ACCOUNT_SUBSCRIPTION.billingCycle);
  const [purchaseTier, setPurchaseTier] = React.useState<PlanTier | null>(null);

  /* ── Plan changes while active: downgrades must fit the smaller plan first ── */
  const [seats, setSeats] = React.useState(ACCOUNT_SUBSCRIPTION.seats);
  const [reduceTier, setReduceTier] = React.useState<PlanTier | null>(null);
  const [downgradeTier, setDowngradeTier] = React.useState<PlanTier | null>(null);

  /* ── Billing cycle — monthly can switch to annual in place ────────────── */
  const [billingCycle] = React.useState<BillingCycle>(ACCOUNT_SUBSCRIPTION.billingCycle);
  const [renewsDisplay] = React.useState(ACCOUNT_SUBSCRIPTION.renewsDisplay);
  const [issuedInvoices] = React.useState<Invoice[]>([]);

  /* ── Multi-card wallet state ──────────────────────────────────────────── */
  const [cards, setCards] = React.useState<SavedCard[]>(INITIAL_CARDS);
  const [addCardOpen, setAddCardOpen] = React.useState(false);

  /* ── Invoice drawer + retry ───────────────────────────────────────────── */
  const [activeInvoice, setActiveInvoice] = React.useState<Invoice | null>(null);
  const [retryInvoice, setRetryInvoice] = React.useState<Invoice | null>(null);

  /* ── Invoice filters + sort ───────────────────────────────────────────── */
  const [invoiceStatusFilter, setInvoiceStatusFilter] = React.useState<string[]>([]);
  const [invoiceSiteFilter, setInvoiceSiteFilter] = React.useState<string[]>([]);
  const [invoiceSortBy, setInvoiceSortBy] = React.useState<InvoiceSort>("newest");
  const [invoiceDate, setInvoiceDate] = React.useState<InvoiceDatePreset>("all");
  const [invoiceFrom, setInvoiceFrom] = React.useState("");
  const [invoiceTo, setInvoiceTo] = React.useState("");
  const clearInvoiceDate = () => { setInvoiceDate("all"); setInvoiceFrom(""); setInvoiceTo(""); };

  /* ── Aggregates (account-wide, across all sites) ──────────────────────── */
  const activeSubs = subs.filter((s) => s.status !== "cancelled");
  /* What the account uses now — checked against a smaller plan's limits on downgrade. */
  const usageSites: UsageSite[] = activeSubs
    .map((x) => ({ id: x.id, name: x.siteName, cameras: USAGE_DATA[x.id]?.usedCameras ?? 0 }));
  const siteNames = usageSites.map((x) => x.name);
  const members: UsageMember[] = MOCK_USERS
    .map((u) => ({ id: u.id, name: u.fullName, email: u.email, role: u.role }));
  const seatCount = seats.owner + seats.admin + seats.user;
  const seatsChanged = seats !== ACCOUNT_SUBSCRIPTION.seats;
  const totalSeats = seatsChanged ? seatCount : activeSubs.reduce((s, x) => s + x.seats.owner + x.seats.admin + x.seats.user, 0);
  const totalUsers = members.length;
  const totalCameras = Object.values(USAGE_DATA).reduce((s, d) => s + d.usedCameras, 0);
  const totalNvrs = usageSites.reduce((s, x) => s + (USAGE_DATA[x.id]?.usedNvrs ?? 0), 0);

  /* ── Account subscription + upcoming invoice ──────────────────────────── */
  const acct = ACCOUNT_SUBSCRIPTION;
  const activePlan = PLANS[planTier];
  const isAnnual = billingCycle === "annual";
  const cycleLabel = isAnnual ? "Annual" : "Monthly";
  const { lines: acctLines, total: acctTotal } = cycleCharges(planTier, seats, billingCycle);
  const perCycle = isAnnual ? "year" : "month";

  const nextChargeDate = isAnnual ? renewsDisplay : acct.nextInvoiceDate;
  const nextInvoice: Invoice = {
    id: isAnnual ? "INV-2027-001" : "INV-2026-007",
    issuedDisplay: nextChargeDate,
    // "19 Jun 2027" → "Jun 2027 – Jun 2028"
    periodDisplay: isAnnual
      ? `${renewsDisplay.slice(3)} – ${renewsDisplay.slice(3, 7)}${Number(renewsDisplay.slice(-4)) + 1}`
      : "Jul 2026",
    dueDisplay: nextChargeDate,
    status: "pending",
    paymentMethod: acct.paymentMethod,
    planName: activePlan.name,
    planTier: planTier,
    billingCycle,
    seats,
    sites: siteNames,
    amount: acctTotal,
  };
  const AcctIcon = PLAN_ICONS[planTier];
  const acctColor = PLAN_COLORS[planTier];
  const cancelling = accountStatus === "cancelling";

  /* ── Filtered invoices ────────────────────────────────────────────────── */
  const filteredInvoices = React.useMemo(() => {
    const list = [...issuedInvoices, ...MOCK_INVOICES].filter(
      (inv) =>
        (invoiceStatusFilter.length === 0 || invoiceStatusFilter.includes(inv.status)) &&
        (invoiceSiteFilter.length === 0 || inv.sites.some((site) => invoiceSiteFilter.includes(site))) &&
        invoiceInRange(invoiceIso(inv.issuedDisplay), invoiceDate, invoiceFrom, invoiceTo)
    );
    list.sort((a, b) => {
      if (invoiceSortBy === "amount-high") return b.amount - a.amount;
      if (invoiceSortBy === "amount-low") return a.amount - b.amount;
      return new Date(b.issuedDisplay).getTime() - new Date(a.issuedDisplay).getTime();
    });
    return list;
  }, [issuedInvoices, invoiceStatusFilter, invoiceSiteFilter, invoiceSortBy, invoiceDate, invoiceFrom, invoiceTo]);

  /* ── Handlers ─────────────────────────────────────────────────────────── */
  function addCard(last4: string, expiry: string, brand: "Visa" | "Mastercard" | "Amex") {
    const [month, year] = expiry.split("/");
    setCards((c) => [...c, { id: `card-${Date.now()}`, brand, last4, expiryMonth: month, expiryYear: `20${year}`, isDefault: false }]);
    setAddCardOpen(false);
    toast.success(`${brand} ending ${last4} added to wallet`);
  }

  function setDefaultCard(id: string) {
    setCards((c) => c.map((card) => ({ ...card, isDefault: card.id === id })));
    toast.success("Default payment method updated");
  }

  function removeCard(id: string) {
    if (cards.length <= 1) return;
    setCards((c) => c.filter((card) => card.id !== id));
    toast.message("Card removed");
  }

  function handleRetryPayment() {
    setRetryInvoice(activeInvoice);
    setActiveInvoice(null);
  }

  function confirmRetryPayment(cardId: string) {
    const card = cards.find((c) => c.id === cardId);
    setRetryInvoice(null);
    toast.success("Payment retried", {
      description: card
        ? `Re-attempting the charge on ${card.brand} ···· ${card.last4}. We'll email a receipt once it clears.`
        : undefined,
    });
  }

  function cancelSubscription() {
    setAccountStatus("cancelling");
    setCancelOpen(false);
    toast.success("Subscription cancelled", {
      description: `Your ${activePlan.name} plan stays active until ${renewsDisplay}. Resume anytime before then.`,
    });
  }

  function resumeSubscription() {
    setAccountStatus("active");
    setResumeOpen(false);
    toast.success("Subscription resumed", { description: `Your ${activePlan.name} plan will renew as normal.` });
  }

  /* Picking another plan while active: upgrades are bought now; downgrades
     must fit the smaller plan's limits first. When they don't, the reduce-usage
     modal says what's over and links to the page that fixes each one. */
  function selectPlan(tier: PlanTier) {
    if (tier === planTier) return;
    if (PLAN_RANK[tier] > PLAN_RANK[planTier]) return setPurchaseTier(tier);
    const over = overLimits(tier, usageSites, members);
    if (over.sites || over.cameras || over.seats) setReduceTier(tier);
    else setDowngradeTier(tier);
  }

  function applyDowngrade(tier: PlanTier) {
    const limit = PLANS[tier].userLimit;
    // Unassigned seats drop so the paid seats fit the plan; every member keeps a seat.
    if (limit !== "unlimited" && seatCount > limit) {
      setSeats({
        owner: members.filter((m) => m.role === "owner").length,
        admin: members.filter((m) => m.role === "admin").length,
        user: members.filter((m) => m.role === "user").length,
      });
    }
    setPlanTier(tier);
    setDowngradeTier(null);
    setShowPlans(false);
    toast.success(`Switched to ${PLANS[tier].name}`, { description: `The new price applies from ${renewsDisplay}.` });
  }

  function confirmPurchase(cardId: string) {
    if (!purchaseTier) return;
    const tier = purchaseTier;
    const card = cards.find((c) => c.id === cardId);
    setPlanTier(tier);
    setAccountStatus("active");
    setPurchaseTier(null);
    setShowPlans(false);
    toast.success(`Subscribed to ${PLANS[tier].name}`, {
      description: card
        ? `Billed to ${card.brand} ···· ${card.last4}. Your account is active again.`
        : "Your account is active again.",
    });
  }

  const paymentMethodsCard = (
    <SectionCard
      title="Payment Methods"
      description="Cards used for all charges on this account."
      action={
        <Button size="sm" variant="outline" onClick={() => setAddCardOpen(true)} className="gap-1.5">
          <Plus className="size-3.5" /> Add card
        </Button>
      }
    >
      <div data-slot="billing-page-payment-methods-list" className="max-h-[280px] space-y-2 overflow-y-auto pr-1">
        {cards.map((card) => (
          <PaymentCardRow
            key={card.id}
            card={card}
            onSetDefault={() => setDefaultCard(card.id)}
            onRemove={() => removeCard(card.id)}
            canRemove={cards.length > 1}
          />
        ))}
      </div>
    </SectionCard>
  );

  return (
    <div data-slot="billing-page" className="flex flex-col gap-section">
      <PageHeader>
        <PageHeader.Content>
          <PageHeader.Title>Billing & License</PageHeader.Title>
        </PageHeader.Content>
        <PageHeader.Actions>
          <TabSwitcher value={tab} onChange={setTab} />
        </PageHeader.Actions>
      </PageHeader>

      {tab === "overview" && accountStatus === "cancelled" && (
        <div data-slot="billing-page-no-plan" className="flex flex-col gap-4">
          {/* No active plan — same banner layout as the current-plan banner */}
          <div data-slot="billing-page-no-plan-banner" className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-severity-critical/30 bg-severity-critical/[0.05] p-4">
            <div className="flex items-center gap-3">
              <div className="flex size-11 flex-shrink-0 items-center justify-center rounded-lg border border-severity-critical/40 bg-background/40">
                <Ban className="size-5 text-severity-critical" />
              </div>
              <div className="min-w-0">
                <p className="text-2xs font-semibold uppercase tracking-widest text-muted-foreground">Subscription</p>
                <p className="text-lg font-bold text-foreground">
                  No active plan
                  <span className="ml-1.5 text-sm font-medium text-muted-foreground">· Cancelled</span>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <p className="hidden max-w-xs text-sm text-muted-foreground sm:block">
                Choose a plan to restore full access across your sites.
              </p>
              <Button size="sm" onClick={() => setShowPlans((v) => !v)} className="gap-1.5">
                <LayoutGrid className="size-3.5" /> {showPlans ? "Hide plans" : "View plans"}
              </Button>
            </div>
          </div>

          {/* Available plans — revealed on demand */}
          {showPlans && (
            <div data-slot="billing-page-plans">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-md font-bold text-foreground">Available plans</h3>
                <BillingCycleToggle value={planCycle} onChange={setPlanCycle} />
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {(["starter", "professional", "enterprise"] as PlanTier[]).map((tier) => (
                  <PlanCard
                    key={tier}
                    tier={tier}
                    cycle={planCycle}
                    previous={tier === planTier}
                    onSelect={() => setPurchaseTier(tier)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Payment method stays available for when they resubscribe */}
          <div data-slot="billing-page-payment" className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_400px] lg:items-stretch">
            {paymentMethodsCard}
            <BillingDetailsSection className="lg:h-full" />
          </div>
        </div>
      )}

      {tab === "overview" && accountStatus !== "cancelled" && (
        <div data-slot="billing-page-overview" className="flex flex-col gap-4">
          {/* Current plan banner */}
          <div data-slot="billing-page-plan-banner" className={cn(
            "flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4",
            cancelling ? "border-warning/40 bg-warning/[0.06]" : cn(acctColor.border, acctColor.bg)
          )}>
            <div className="flex items-center gap-3">
              <div className={cn(
                "flex size-11 flex-shrink-0 items-center justify-center rounded-lg border bg-background/40",
                cancelling ? "border-warning/40" : acctColor.border
              )}>
                <AcctIcon className={cn("size-5", cancelling ? "text-warning" : acctColor.text)} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-2xs font-semibold uppercase tracking-widest text-muted-foreground">Current Plan</p>
                  {cancelling && <StatusBadge tone="warning">Cancelling</StatusBadge>}
                </div>
                <p className="text-lg font-bold text-foreground">
                  {activePlan.name}
                  <span className="ml-1.5 text-sm font-medium text-muted-foreground">· {cycleLabel}</span>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <div>
                <p className="text-2xs font-semibold uppercase tracking-widest text-muted-foreground">{cycleLabel}</p>
                <p className={cn("font-mono text-lg font-bold", cancelling ? "text-warning" : acctColor.text)}>${acctTotal.toLocaleString()}</p>
              </div>
              <div>
                <p className="text-2xs font-semibold uppercase tracking-widest text-muted-foreground">{cancelling ? "Ends" : "Renews"}</p>
                <p className="text-sm font-semibold text-foreground">{renewsDisplay}</p>
              </div>
              {cancelling ? (
                <div className="flex items-center gap-2">
                  <Button size="sm" onClick={() => setResumeOpen(true)} className="gap-1.5">
                    <RotateCcw className="size-3.5" /> Resume subscription
                  </Button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => setShowPlans((v) => !v)} className="gap-1.5">
                    <LayoutGrid className="size-3.5" /> {showPlans ? "Hide plans" : "Change plan"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setCancelOpen(true)}
                    className="gap-1.5 border-severity-critical/30 text-severity-critical hover:bg-severity-critical/10 hover:text-severity-critical"
                  >
                    <XCircle className="size-3.5" /> Cancel subscription
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Available plans — change plan while active */}
          {showPlans && !cancelling && (
            <div data-slot="billing-page-plans-active">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-md font-bold text-foreground">Available plans</h3>
                <p className="text-xs text-muted-foreground">Billed {cycleLabel.toLowerCase()}</p>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {(["starter", "professional", "enterprise"] as PlanTier[]).map((tier) => (
                  <PlanCard
                    key={tier}
                    tier={tier}
                    cycle={billingCycle}
                    previous={false}
                    current={tier === planTier}
                    currentTier={planTier}
                    onSelect={() => selectPlan(tier)}
                  />
                ))}
              </div>
            </div>
          )}

          {cancelling && (
            <div data-slot="billing-page-plan-warning" className="flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning/[0.06] px-4 py-3 text-sm">
              <AlertTriangle className="mt-0.5 size-4 flex-shrink-0 text-warning" />
              <p className="text-muted-foreground">
                Your subscription is scheduled to cancel on <strong className="text-foreground">{renewsDisplay}</strong>. You'll keep full access until then — resume anytime to stay on the {activePlan.name} plan.
              </p>
            </div>
          )}

          {/* KPI strip */}
          <KpiGrid cols={4}>
            <KpiCard label="Active Sites" value={usageSites.length} sub={`On ${activePlan.name} plan`} tone="primary" />
            <KpiCard label="Total Seats" value={totalSeats} sub={`${totalUsers} users assigned`} tone="info" />
            <KpiCard label="Total Cameras" value={totalCameras} sub={`Across ${usageSites.length} sites`} tone="warning" />
            <KpiCard label="Total NVRs" value={totalNvrs} sub={`Across ${usageSites.length} sites`} tone="violet" />
          </KpiGrid>

          <div data-slot="billing-page-payment-grid" className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_400px] lg:items-stretch">
            {/* Payment Information — methods + billing details */}
            <div data-slot="billing-page-payment-info" className="flex flex-col gap-4">
              {paymentMethodsCard}
              <BillingDetailsSection className="flex-1" />
            </div>

            {/* Next Invoice — single account-level charge for the cycle */}
            <SectionCard
              title="Next Invoice"
              description={`Charges ${nextChargeDate}.`}
              className="lg:h-full"
              bodyClassName="flex flex-col"
            >
              <ItemButton variant="plain"
                onClick={() => setActiveInvoice(nextInvoice)}
                className="text-inherit group flex w-full items-center gap-2.5 rounded-lg border border-border bg-background p-3 text-left transition-colors hover:border-primary/40 hover:bg-muted/20"
              >
                <div className={cn("flex size-8 flex-shrink-0 items-center justify-center rounded-lg border", acctColor.border, acctColor.bg)}>
                  <AcctIcon className={cn("size-4", acctColor.text)} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-foreground transition-colors group-hover:text-primary-ink">{activePlan.name} plan</p>
                  <p className="text-2xs text-muted-foreground">{cycleLabel} · {siteNames.length} sites</p>
                </div>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground/40 transition-colors group-hover:text-primary-ink" />
              </ItemButton>

              <div className="mt-3 space-y-1.5 rounded-lg border border-border bg-background px-3.5 py-3">
                {acctLines.map((li) => (
                  <div key={li.label} className="flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="truncate text-foreground">{li.label}</p>
                      <p className="text-2xs text-muted-foreground">{li.note}</p>
                    </div>
                    <span className="shrink-0 font-mono text-foreground">${li.amount.toLocaleString()}</span>
                  </div>
                ))}
              </div>

              <div className="mt-auto flex items-baseline justify-between border-t border-border pt-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{cycleLabel} total</span>
                <span className="font-mono text-2xl font-bold text-success">${acctTotal.toLocaleString()}</span>
              </div>
            </SectionCard>
          </div>
        </div>
      )}

      {tab === "invoices" && (
        <div data-slot="billing-page-invoices" className="flex flex-col gap-3">
          <div data-slot="billing-page-invoices-header" className="min-w-0">
            <h2 className="text-md font-bold text-foreground">Invoices</h2>
          </div>
          <DateRangeBar
            label="Issued"
            presets={INVOICE_DATE_PRESETS}
            active={invoiceDate}
            onSelect={(k) => { setInvoiceDate(k as InvoiceDatePreset); if (k !== "custom") { setInvoiceFrom(""); setInvoiceTo(""); } }}
            customFrom={invoiceFrom}
            customTo={invoiceTo}
            onCustomApply={(f, t) => { setInvoiceFrom(f); setInvoiceTo(t || INVOICE_TODAY); }}
            onCustomReset={clearInvoiceDate}
            maxDate={INVOICE_TODAY}
            showingLabel={<>Showing <strong className="text-foreground">{invoiceDate === "custom" ? "Custom range" : INVOICE_DATE_PRESETS.find((p) => p.key === invoiceDate)?.label}</strong></>}
          />
          <InvoiceFilterPanel
            statusFilter={invoiceStatusFilter}
            siteFilter={invoiceSiteFilter}
            onStatusChange={setInvoiceStatusFilter}
            onSiteChange={setInvoiceSiteFilter}
          />

          <div data-slot="billing-page-invoices-toolbar" className="flex items-center justify-between px-1">
            <p className="text-base text-muted-foreground">
              <strong className="text-foreground">{filteredInvoices.length}</strong> invoice{filteredInvoices.length !== 1 ? "s" : ""} match current filters
              {(invoiceStatusFilter.length > 0 || invoiceSiteFilter.length > 0 || invoiceDate !== "all") && (
                <Button variant="link"
                  onClick={() => { setInvoiceStatusFilter([]); setInvoiceSiteFilter([]); clearInvoiceDate(); }}
                  className="h-auto p-0 border-0 font-normal ml-2 text-base text-muted-foreground underline hover:text-primary-ink"
                >
                  Clear all
                </Button>
              )}
            </p>
            <Select value={invoiceSortBy} onValueChange={(v) => setInvoiceSortBy(v as InvoiceSort)}>
              <SelectTrigger className="w-auto text-sm">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Newest first</SelectItem>
                <SelectItem value="amount-high">Amount (high → low)</SelectItem>
                <SelectItem value="amount-low">Amount (low → high)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <InvoicesTable invoices={filteredInvoices} onOpen={setActiveInvoice} onRetry={setRetryInvoice} />
        </div>
      )}

      {/* Modals */}
      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        destructive
        title="Cancel subscription?"
        description={
          <>
            Are you sure you want to cancel <strong className="text-foreground">{activePlan.name}</strong>? It stays active until{" "}
            <strong className="text-foreground">{renewsDisplay}</strong>, then all {siteNames.length} sites are suspended.
          </>
        }
        confirmLabel="Cancel subscription"
        onConfirm={cancelSubscription}
      />

      <ConfirmDialog
        open={resumeOpen}
        onOpenChange={setResumeOpen}
        title="Resume subscription?"
        description={
          <>
            Are you sure you want to resume <strong className="text-foreground">{activePlan.name}</strong>? It renews on <strong className="text-foreground">{renewsDisplay}</strong> at{" "}
            <strong className="text-foreground">${acctTotal.toLocaleString()}/{perCycle}</strong>.
          </>
        }
        confirmLabel="Resume subscription"
        onConfirm={resumeSubscription}
      />

      {reduceTier && (
        <ReduceUsageModal
          tier={reduceTier}
          currentTier={planTier}
          sites={usageSites}
          members={members}
          onClose={() => setReduceTier(null)}
        />
      )}

      <ConfirmDialog
        open={downgradeTier !== null}
        onOpenChange={(v) => !v && setDowngradeTier(null)}
        title={`Downgrade to ${downgradeTier ? PLANS[downgradeTier].name : ""}?`}
        description={
          <>
            Your sites, cameras and seats already fit the {downgradeTier ? PLANS[downgradeTier].name : ""} plan. The lower price applies from{" "}
            <strong className="text-foreground">{renewsDisplay}</strong>.
          </>
        }
        confirmLabel="Downgrade"
        onConfirm={() => downgradeTier && applyDowngrade(downgradeTier)}
      />

      <PurchasePlanModal
        tier={purchaseTier}
        cycle={planCycle}
        cards={cards}
        onClose={() => setPurchaseTier(null)}
        onAddCard={() => setAddCardOpen(true)}
        onConfirm={confirmPurchase}
      />

      <AddCardModal open={addCardOpen} onClose={() => setAddCardOpen(false)} onSave={addCard} />
      <InvoiceDetailDrawer invoice={activeInvoice} onRetryPayment={handleRetryPayment} onClose={() => setActiveInvoice(null)} />
      <RetryPaymentModal
        open={retryInvoice !== null}
        invoice={retryInvoice}
        cards={cards}
        onClose={() => setRetryInvoice(null)}
        onAddCard={() => setAddCardOpen(true)}
        onConfirm={confirmRetryPayment}
      />
    </div>
  );
}
