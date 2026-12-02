"use client";

import * as React from "react";
import { useActionState } from "react";
import { User, Building2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  registerAction,
  registerB2BAction,
  type ActionState,
} from "@/lib/actions/auth";
import { Input, Label, FieldError, Select } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";

type Tab = "individual" | "business";

export function RegisterForm({ defaultTab = "individual" }: { defaultTab?: Tab }) {
  const [tab, setTab] = React.useState<Tab>(defaultTab);
  const [b2cState, b2cAction, b2cPending] = useActionState<ActionState, FormData>(registerAction, {});
  const [b2bState, b2bAction, b2bPending] = useActionState<ActionState, FormData>(registerB2BAction, {});

  const state = tab === "individual" ? b2cState : b2bState;

  return (
    <div className="mt-6">
      {/* Tab switch */}
      <div className="relative grid grid-cols-2 rounded-2xl bg-slate-100 p-1">
        <span
          className={cn(
            "absolute inset-y-1 w-[calc(50%-4px)] rounded-xl bg-white shadow-soft transition-transform duration-300 ease-out",
            tab === "business" ? "translate-x-[calc(100%+4px)]" : "translate-x-1"
          )}
          style={{ left: 0 }}
        />
        {(
          [
            { key: "individual", label: "Individual", icon: User },
            { key: "business", label: "Business (B2B)", icon: Building2 },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={cn(
              "relative z-10 flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition-colors duration-300",
              tab === t.key ? "text-brand-700" : "text-slate-500 hover:text-navy-800"
            )}
          >
            <t.icon className="size-4" />
            {t.label}
          </button>
        ))}
      </div>

      {state.message && !state.ok && (
        <p className="mt-4 animate-fade-in rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {state.message}
        </p>
      )}

      {tab === "individual" ? (
        <form action={b2cAction} className="mt-5 space-y-4" key="b2c">
          <CommonFields errors={b2cState.errors} />
          <Button type="submit" variant="gradient" size="lg" className="w-full" loading={b2cPending}>
            Create account
          </Button>
        </form>
      ) : (
        <form action={b2bAction} className="mt-5 space-y-4" key="b2b">
          <div>
            <Label htmlFor="businessName">Business name</Label>
            <Input id="businessName" name="businessName" placeholder="City Care Hospital Pvt. Ltd." required />
            <FieldError message={b2bState.errors?.businessName} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="businessType">Business type</Label>
              <Select id="businessType" name="businessType" defaultValue="HOSPITAL">
                <option value="HOSPITAL">Hospital</option>
                <option value="CLINIC">Clinic</option>
                <option value="DIAGNOSTIC_CENTRE">Diagnostic Centre</option>
                <option value="PHARMACY">Pharmacy</option>
                <option value="DISTRIBUTOR">Distributor</option>
                <option value="OTHER">Other</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="gstin">GSTIN</Label>
              <Input id="gstin" name="gstin" placeholder="22AAAAA0000A1Z5" required className="uppercase" />
              <FieldError message={b2bState.errors?.gstin} />
            </div>
          </div>
          <div>
            <Label htmlFor="drugLicenseNo">
              Drug license no. <span className="font-normal text-slate-400">(if applicable)</span>
            </Label>
            <Input id="drugLicenseNo" name="drugLicenseNo" placeholder="DL-XXXXX" />
          </div>
          <CommonFields errors={b2bState.errors} isB2B />
          <p className="rounded-xl bg-brand-50 px-4 py-3 text-xs leading-relaxed text-brand-900">
            Business accounts are reviewed by our team. Wholesale pricing unlocks after GSTIN
            verification and approval — usually within 1 business day.
          </p>
          <Button type="submit" variant="gradient" size="lg" className="w-full" loading={b2bPending}>
            Register business
          </Button>
        </form>
      )}
    </div>
  );
}

function CommonFields({
  errors,
  isB2B = false,
}: {
  errors?: Record<string, string[]>;
  isB2B?: boolean;
}) {
  return (
    <>
      <div>
        <Label htmlFor={`name-${isB2B}`}>{isB2B ? "Contact person" : "Full name"}</Label>
        <Input id={`name-${isB2B}`} name="name" placeholder="Your full name" required />
        <FieldError message={errors?.name} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor={`email-${isB2B}`}>Email</Label>
          <Input id={`email-${isB2B}`} name="email" type="email" placeholder="you@example.com" required />
          <FieldError message={errors?.email} />
        </div>
        <div>
          <Label htmlFor={`phone-${isB2B}`}>Mobile number</Label>
          <Input id={`phone-${isB2B}`} name="phone" inputMode="numeric" placeholder="9876543210" required />
          <FieldError message={errors?.phone} />
        </div>
      </div>
      <div>
        <Label htmlFor={`password-${isB2B}`}>Password</Label>
        <Input
          id={`password-${isB2B}`}
          name="password"
          type="password"
          autoComplete="new-password"
          placeholder="Min 8 characters, letters & numbers"
          required
        />
        <FieldError message={errors?.password} />
      </div>
    </>
  );
}
