"use client";

import * as React from "react";
import { useActionState } from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { submitReview } from "@/lib/actions/reviews";
import type { ActionState } from "@/lib/actions/auth";
import { Input, Label, Textarea, FieldError } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";

export function ReviewForm({ productId, loggedIn }: { productId: string; loggedIn: boolean }) {
  const bound = submitReview.bind(null, productId);
  const [state, action, pending] = useActionState<ActionState, FormData>(bound, {});
  const [rating, setRating] = React.useState(5);
  const [hover, setHover] = React.useState(0);

  if (!loggedIn) {
    return (
      <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">
        <a href="/login" className="font-bold text-brand-700 hover:underline">Log in</a> to write a
        review.
      </p>
    );
  }

  if (state.ok) {
    return (
      <p className="animate-fade-in rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
        {state.message}
      </p>
    );
  }

  return (
    <form action={action} className="space-y-4">
      {state.message && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {state.message}
        </p>
      )}
      <div>
        <Label>Your rating</Label>
        <input type="hidden" name="rating" value={rating} />
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setRating(n)}
              onMouseEnter={() => setHover(n)}
              onMouseLeave={() => setHover(0)}
              aria-label={`${n} star${n > 1 ? "s" : ""}`}
              className="transition-transform duration-200 hover:scale-125"
            >
              <Star
                className={cn(
                  "size-7 transition-colors",
                  n <= (hover || rating) ? "fill-amber-400 text-amber-400" : "text-slate-200"
                )}
              />
            </button>
          ))}
        </div>
      </div>
      <div>
        <Label htmlFor="review-title">Title (optional)</Label>
        <Input id="review-title" name="title" placeholder="Great build quality" />
        <FieldError message={state.errors?.title} />
      </div>
      <div>
        <Label htmlFor="review-comment">Review (optional)</Label>
        <Textarea
          id="review-comment"
          name="comment"
          placeholder="Share your experience with this product…"
        />
        <FieldError message={state.errors?.comment} />
      </div>
      <Button type="submit" variant="gradient" loading={pending}>
        Submit review
      </Button>
    </form>
  );
}
