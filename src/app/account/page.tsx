import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/rbac";
import { ProfileForms } from "./profile-forms";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "My Profile" };
export const dynamic = "force-dynamic";

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string }>;
}) {
  const user = await requireUser("/account");
  const { welcome } = await searchParams;

  return (
    <div className="space-y-6">
      {welcome && (
        <div className="animate-fade-up rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4">
          <p className="text-sm font-bold text-emerald-800">Welcome to All India Meditac! 🎉</p>
          <p className="mt-0.5 text-xs text-emerald-700">
            We&apos;ve sent a verification link to your email. Verify to unlock all features.
          </p>
        </div>
      )}

      <div className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-6 shadow-soft">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex size-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-accent-500 text-2xl font-extrabold text-white shadow-soft">
            {user.name.charAt(0).toUpperCase()}
          </span>
          <div>
            <h2 className="text-lg font-extrabold text-navy-900">{user.name}</h2>
            <p className="text-sm text-slate-500">{user.email}</p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              <Badge variant={user.emailVerified ? "success" : "warning"}>
                {user.emailVerified ? "Email verified" : "Email not verified"}
              </Badge>
              <Badge variant="outline">Member since {formatDate(user.createdAt)}</Badge>
              {user.role === "B2B_CUSTOMER" && (
                <Badge variant={user.businessProfile?.status === "APPROVED" ? "gradient" : "warning"}>
                  B2B · {user.businessProfile?.status ?? "PENDING"}
                </Badge>
              )}
            </div>
          </div>
        </div>
      </div>

      <ProfileForms name={user.name} phone={user.phone ?? ""} />
    </div>
  );
}
