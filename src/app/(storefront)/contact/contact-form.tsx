"use client";

import { useActionState } from "react";
import { CheckCircle2 } from "lucide-react";
import { submitContactForm } from "@/lib/actions/misc";
import type { ActionState } from "@/lib/actions/auth";
import { Input, Label, Textarea, FieldError } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";

export function ContactForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(submitContactForm, {});

  if (state.ok) {
    return (
      <div className="flex animate-scale-in flex-col items-center rounded-2xl bg-emerald-50 px-6 py-10 text-center">
        <CheckCircle2 className="size-10 text-emerald-500" />
        <p className="mt-3 text-sm font-bold text-emerald-800">{state.message}</p>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      {state.message && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{state.message}</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="contact-name">Your name</Label>
          <Input id="contact-name" name="name" required />
          <FieldError message={state.errors?.name} />
        </div>
        <div>
          <Label htmlFor="contact-email">Email</Label>
          <Input id="contact-email" name="email" type="email" required />
          <FieldError message={state.errors?.email} />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="contact-phone">Phone (optional)</Label>
          <Input id="contact-phone" name="phone" inputMode="numeric" />
          <FieldError message={state.errors?.phone} />
        </div>
        <div>
          <Label htmlFor="contact-subject">Subject (optional)</Label>
          <Input id="contact-subject" name="subject" placeholder="Bulk order enquiry" />
        </div>
      </div>
      <div>
        <Label htmlFor="contact-message">Message</Label>
        <Textarea id="contact-message" name="message" required placeholder="Tell us what you need…" />
        <FieldError message={state.errors?.message} />
      </div>
      <Button type="submit" variant="gradient" size="lg" loading={pending}>
        Send message
      </Button>
    </form>
  );
}
