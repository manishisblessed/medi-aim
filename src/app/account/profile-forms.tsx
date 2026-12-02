"use client";

import * as React from "react";
import { useActionState } from "react";
import { toast } from "sonner";
import { updateProfileAction, changePasswordAction, type ActionState } from "@/lib/actions/auth";
import { Input, Label, FieldError } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";

export function ProfileForms({ name, phone }: { name: string; phone: string }) {
  const [profileState, profileAction, profilePending] = useActionState<ActionState, FormData>(
    updateProfileAction,
    {}
  );
  const [pwState, pwAction, pwPending] = useActionState<ActionState, FormData>(
    changePasswordAction,
    {}
  );

  React.useEffect(() => {
    if (profileState.ok) toast.success(profileState.message);
    else if (profileState.message) toast.error(profileState.message);
  }, [profileState]);

  React.useEffect(() => {
    if (pwState.ok) toast.success(pwState.message);
    else if (pwState.message) toast.error(pwState.message);
  }, [pwState]);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-6 shadow-soft">
        <h3 className="text-base font-extrabold text-navy-900">Profile details</h3>
        <form action={profileAction} className="mt-4 space-y-4">
          <div>
            <Label htmlFor="profile-name">Full name</Label>
            <Input id="profile-name" name="name" defaultValue={name} required />
            <FieldError message={profileState.errors?.name} />
          </div>
          <div>
            <Label htmlFor="profile-phone">Mobile number</Label>
            <Input id="profile-phone" name="phone" inputMode="numeric" defaultValue={phone} />
            <FieldError message={profileState.errors?.phone} />
          </div>
          <Button type="submit" variant="gradient" loading={profilePending}>
            Save changes
          </Button>
        </form>
      </div>

      <div className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-6 shadow-soft">
        <h3 className="text-base font-extrabold text-navy-900">Change password</h3>
        <form action={pwAction} className="mt-4 space-y-4">
          <div>
            <Label htmlFor="currentPassword">Current password</Label>
            <Input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required />
            <FieldError message={pwState.errors?.currentPassword} />
          </div>
          <div>
            <Label htmlFor="newPassword">New password</Label>
            <Input id="newPassword" name="newPassword" type="password" autoComplete="new-password" required />
            <FieldError message={pwState.errors?.newPassword} />
          </div>
          <Button type="submit" variant="dark" loading={pwPending}>
            Update password
          </Button>
        </form>
      </div>
    </div>
  );
}
