import * as React from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PhoneField } from "../src/components/shared/PhoneField";
import { phoneNumberError, sanitizePhoneNumber } from "../src/lib/dialCodes";

function Field({ code = "+65" }: { code?: string }) {
  const [dialCode, setDialCode] = React.useState(code);
  const [number, setNumber] = React.useState("");
  return (
    <>
      <PhoneField dialCode={dialCode} number={number} onDialCode={setDialCode} onNumber={setNumber} />
      <button type="button">Next field</button>
    </>
  );
}

describe("phone digit count", () => {
  it("accepts a number only at the country's digit count", () => {
    expect(phoneNumberError("+65", "")).toBeNull();
    expect(phoneNumberError("+65", "9123 4567")).toBeNull();
    expect(phoneNumberError("+65", "918130")).toBe("Singapore numbers have 8 digits after +65 — 6 entered.");
    expect(phoneNumberError("+60", "12 345 6789")).toBeNull();
    expect(phoneNumberError("+60", "123 456 7890")).toBeNull();
    expect(phoneNumberError("+60", "1234567")).toBe("Malaysia numbers have 9–10 digits after +60 — 7 entered.");
  });

  it("keeps digits and spaces, up to the country's maximum", () => {
    expect(sanitizePhoneNumber("+65", "9123-4567abc")).toBe("91234567");
    expect(sanitizePhoneNumber("+65", "9123 45678")).toBe("9123 4567");
  });
});

describe("PhoneField", () => {
  it("says how many digits are needed, and flags the field once it loses focus", async () => {
    const user = userEvent.setup();
    render(<Field />);
    const input = screen.getByLabelText("Phone number");
    await user.type(input, "918130");
    expect(screen.getByText("Singapore numbers have 8 digits after +65 — 6 entered.")).toBeInTheDocument();
    expect(input).not.toHaveAttribute("aria-invalid");
    await user.click(screen.getByRole("button", { name: "Next field" }));
    expect(input).toHaveAttribute("aria-invalid", "true");
    await user.click(input);
    await user.type(input, "4567");
    expect(input).toHaveValue("91813045");
    expect(screen.queryByText(/digits after \+65/)).not.toBeInTheDocument();
  });
});
