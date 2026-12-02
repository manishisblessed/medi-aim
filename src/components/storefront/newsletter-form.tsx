"use client";

import * as React from "react";
import { toast } from "sonner";
import { ArrowRight, Loader2 } from "lucide-react";
import { subscribeNewsletter } from "@/lib/actions/misc";

export function NewsletterForm() {
  const [email, setEmail] = React.useState("");
  const [pending, startTransition] = React.useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await subscribeNewsletter(email);
      if (res.ok) {
        toast.success(res.message);
        setEmail("");
      } else {
        toast.error(res.message);
      }
    });
  };

  return (
    <form onSubmit={submit} className="mt-4 flex overflow-hidden rounded-xl bg-white/10 p-1 ring-1 ring-white/15 transition-all focus-within:ring-accent-400/60">
      <input
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Your email address"
        className="w-full bg-transparent px-3 text-sm text-white outline-none placeholder:text-slate-500"
      />
      <button
        disabled={pending}
        className="btn-gradient flex size-9 shrink-0 items-center justify-center rounded-lg text-white disabled:opacity-60"
        aria-label="Subscribe"
      >
        {pending ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
      </button>
    </form>
  );
}
