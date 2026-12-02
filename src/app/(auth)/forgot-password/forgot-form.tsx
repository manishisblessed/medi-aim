"use client";

import { useActionState } from "react";
import { forgotPasswordAction, type ActionState } from "@/lib/actions/auth";
import { Input, Label, FieldError } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(forgotPasswordAction, {});

  if (state.ok) {
    return (
      <p className="mt-6 animate-fade-in rounded-xl bg-emerald-50 px-4 py-4 text-sm font-medium leading-relaxed text-emerald-700">
        {state.message}
      </p>
    );
  }

  return (
    <form action={action} className="mt-6 space-y-4">
      {state.message && (
        <p className="animate-fade-in rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {state.message}
        </p>
      )}
      <div>
        <Label htmlFor="email">Email address</Label>
        <Input id="email" name="email" type="email" placeholder="you@example.com" required />
        <FieldError message={state.errors?.email} />
      </div>
      <Button type="submit" variant="gradient" size="lg" className="w-full" loading={pending}>
        Send reset link
      </Button>
    </form>
  );
}
