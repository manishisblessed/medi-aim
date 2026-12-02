import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer",
  {
    variants: {
      variant: {
        default: "bg-brand-700 text-white shadow-soft hover:bg-brand-800 hover:shadow-lift",
        gradient: "btn-gradient text-white shadow-soft",
        secondary:
          "bg-brand-50 text-brand-800 border border-brand-100 hover:bg-brand-100 hover:border-brand-200",
        outline:
          "border border-slate-200 bg-white text-navy-900 hover:border-brand-300 hover:bg-brand-50/50 hover:text-brand-800",
        ghost: "text-slate-600 hover:bg-slate-100 hover:text-navy-900",
        destructive: "bg-red-600 text-white hover:bg-red-700 shadow-soft",
        link: "text-brand-700 underline-offset-4 hover:underline",
        dark: "bg-navy-900 text-white hover:bg-navy-800 shadow-soft",
      },
      size: {
        default: "h-10 px-5",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-12 rounded-xl px-7 text-base",
        icon: "h-10 w-10",
        "icon-sm": "h-8 w-8 rounded-lg",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, loading, disabled, children, ...props }, ref) => (
    <button
      className={cn(buttonVariants({ variant, size, className }))}
      ref={ref}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Loader2 className="animate-spin" />}
      {children}
    </button>
  )
);
Button.displayName = "Button";

export { Button, buttonVariants };
