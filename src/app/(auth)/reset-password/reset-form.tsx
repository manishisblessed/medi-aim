"use client";

import Link from "next/link";
import { useActionState } from "react";
import { resetPasswordAction, type ActionState } from "@/lib/actions/auth";
import { Input, Label, FieldError } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(resetPasswordAction, {});

  if (state.ok) {
    return (
      <div className="mt-6 animate-fade-in">
        <p className="rounded-xl bg-emerald-50 px-4 py-4 text-sm font-medium text-emerald-700">
          {state.message}
        </p>
        <Link
          href="/login?reset=1"
          className="btn-gradient mt-5 inline-flex h-11 w-full items-center justify-center rounded-xl text-sm font-bold text-white"
        >
          Continue to login
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="mt-6 space-y-4">
      <input type="hidden" name="token" value={token} />
      {state.message && (
        <p className="animate-fade-in rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {state.message}
        </p>
      )}
      <div>
        <Label htmlFor="password">New password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          placeholder="Min 8 characters, letters & numbers"
          required
        />
        <FieldError message={state.errors?.password} />
      </div>
      <Button type="submit" variant="gradient" size="lg" className="w-full" loading={pending}>
        Update password
      </Button>
    </form>
  );
}
