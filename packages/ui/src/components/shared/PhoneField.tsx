import * as React from "react";
import { ChevronDown, Search } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { cn } from "../../lib/utils";
import { COUNTRY_CODES, phoneNumberError, sanitizePhoneNumber } from "../../lib/dialCodes";

/* Phone input with a searchable dial-code picker. Used by the user forms and
   the invite setup flow, so a phone number is entered the same way everywhere.
   Accel: it takes digits only, up to the country's maximum, and says how many
   digits the country needs while the number is short (muted while typing, red
   once the field loses focus). Forms block submit with `phoneNumberError`. */

export function PhoneField({
  dialCode,
  number,
  onDialCode,
  onNumber,
}: {
  dialCode: string;
  number: string;
  onDialCode: (code: string) => void;
  onNumber: (n: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [focused, setFocused] = React.useState(false);
  const hintId = React.useId();
  const error = phoneNumberError(dialCode, number);
  const list = COUNTRY_CODES.filter(
    (c) => !query || c.name.toLowerCase().includes(query.toLowerCase()) || c.code.includes(query)
  );

  return (
    <div data-slot="phone-field" className="w-full">
    <div
      data-slot="phone-field-row"
      className={cn(
        "flex h-9 w-full items-stretch overflow-hidden rounded-md border border-input bg-background focus-within:border-primary",
        error && !focused && "border-severity-critical"
      )}
    >
      <Popover open={open} onOpenChange={(v) => { setOpen(v); if (!v) setQuery(""); }}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={`Country dial code ${dialCode}`}
            data-slot="phone-field-dial-code"
            className="flex flex-shrink-0 items-center gap-1 border-r border-input px-3 font-mono text-base text-foreground transition-colors hover:bg-muted/40"
          >
            {dialCode}
            <ChevronDown className="size-3.5 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-64 p-1.5">
          <div data-slot="phone-field-search" className="relative mb-1">
            <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input data-slot="phone-field-search-input"
              aria-label="Search country or dial code"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search country or code"
              className="h-8 w-full rounded-md border border-input bg-background pl-7 pr-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
          </div>
          <div data-slot="phone-field-list" className="max-h-56 overflow-y-auto">
            {list.length === 0 ? (
              <p data-slot="phone-field-empty" className="px-2 py-3 text-center text-xs text-muted-foreground">No match</p>
            ) : (
              list.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  data-slot="phone-field-option"
                  onClick={() => { onDialCode(c.code); setOpen(false); setQuery(""); }}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted/60",
                    c.code === dialCode && "bg-primary/10"
                  )}
                >
                  <span data-slot="phone-field-option-name" className="truncate text-foreground">{c.name}</span>
                  <span data-slot="phone-field-option-code" className="flex-shrink-0 font-mono text-xs text-muted-foreground">{c.code}</span>
                </button>
              ))
            )}
          </div>
        </PopoverContent>
      </Popover>
      <input
        value={number}
        onChange={(e) => onNumber(sanitizePhoneNumber(dialCode, e.target.value))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder="9123 4567"
        inputMode="tel"
        aria-label="Phone number"
        aria-invalid={error && !focused ? true : undefined}
        aria-describedby={error ? hintId : undefined}
        data-slot="phone-field-input"
        className="h-full min-w-0 flex-1 bg-transparent px-3 font-mono text-base text-foreground placeholder:text-muted-foreground focus:outline-none"
      />
    </div>
    {error && (
      <p
        id={hintId}
        data-slot="phone-field-hint"
        className={cn("mt-1 text-2xs", focused ? "text-muted-foreground" : "text-severity-critical")}
      >
        {error}
      </p>
    )}
    </div>
  );
}
