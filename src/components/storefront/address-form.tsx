"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { saveAddress } from "@/lib/actions/addresses";
import type { ActionState } from "@/lib/actions/auth";
import { Input, Label, FieldError, Checkbox, Select } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";
import * as React from "react";

const STATES = [
  "Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Delhi","Goa","Gujarat",
  "Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra",
  "Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu",
  "Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal","Andaman and Nicobar Islands",
  "Chandigarh","Dadra and Nagar Haveli and Daman and Diu","Jammu and Kashmir","Ladakh",
  "Lakshadweep","Puducherry",
];

export interface AddressValues {
  id?: string;
  label?: string;
  fullName?: string;
  phone?: string;
  line1?: string;
  line2?: string | null;
  landmark?: string | null;
  city?: string;
  state?: string;
  pincode?: string;
  isDefault?: boolean;
}

export function AddressForm({
  address,
  onSaved,
}: {
  address?: AddressValues;
  onSaved?: () => void;
}) {
  const router = useRouter();
  const bound = saveAddress.bind(null, address?.id ?? null);
  const [state, action, pending] = useActionState<ActionState, FormData>(bound, {});

  React.useEffect(() => {
    if (state.ok) {
      toast.success(state.message);
      router.refresh();
      onSaved?.();
    }
  }, [state.ok, state.message, router, onSaved]);

  return (
    <form action={action} className="space-y-4">
      {state.message && !state.ok && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {state.message}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="addr-fullName">Full name</Label>
          <Input id="addr-fullName" name="fullName" defaultValue={address?.fullName} required />
          <FieldError message={state.errors?.fullName} />
        </div>
        <div>
          <Label htmlFor="addr-phone">Mobile number</Label>
          <Input id="addr-phone" name="phone" inputMode="numeric" defaultValue={address?.phone} required />
          <FieldError message={state.errors?.phone} />
        </div>
      </div>
      <div>
        <Label htmlFor="addr-line1">Address line 1</Label>
        <Input id="addr-line1" name="line1" placeholder="Flat / building / street" defaultValue={address?.line1} required />
        <FieldError message={state.errors?.line1} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="addr-line2">Address line 2 (optional)</Label>
          <Input id="addr-line2" name="line2" defaultValue={address?.line2 ?? ""} />
        </div>
        <div>
          <Label htmlFor="addr-landmark">Landmark (optional)</Label>
          <Input id="addr-landmark" name="landmark" defaultValue={address?.landmark ?? ""} />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div>
          <Label htmlFor="addr-city">City</Label>
          <Input id="addr-city" name="city" defaultValue={address?.city} required />
          <FieldError message={state.errors?.city} />
        </div>
        <div>
          <Label htmlFor="addr-state">State</Label>
          <Select id="addr-state" name="state" defaultValue={address?.state ?? "Delhi"}>
            {STATES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="addr-pincode">Pincode</Label>
          <Input id="addr-pincode" name="pincode" inputMode="numeric" defaultValue={address?.pincode} required />
          <FieldError message={state.errors?.pincode} />
        </div>
      </div>
      <div className="grid grid-cols-2 items-end gap-3">
        <div>
          <Label htmlFor="addr-label">Save as</Label>
          <Input id="addr-label" name="label" placeholder="Home / Office / Hospital" defaultValue={address?.label ?? "Home"} />
        </div>
        <Checkbox name="isDefault" value="true" defaultChecked={address?.isDefault} label="Set as default address" />
      </div>
      <Button type="submit" variant="gradient" className="w-full" loading={pending}>
        {address?.id ? "Update address" : "Save address"}
      </Button>
    </form>
  );
}
