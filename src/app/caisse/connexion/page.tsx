import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { StaffLoginForm } from "@/components/StaffLoginForm";
import { getStaffSession } from "@/lib/auth";
import { RESTAURANT_NAME } from "@/lib/constants";

export const dynamic = "force-dynamic";

export default async function StaffLoginPage() {
  const session = await getStaffSession();
  if (session) {
    redirect("/caisse");
  }

  return (
    <div className="min-h-dvh bg-[#F6F2EA] px-4 py-8">
      <div className="mx-auto max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl border border-[#DDD2BE] bg-white px-3.5 py-2 text-sm font-semibold text-[#143628] transition-colors hover:bg-[#ECE4D4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143628]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Accueil</span>
          </Link>
          <span className="font-display text-sm font-semibold text-[#143628]">
            {RESTAURANT_NAME}
          </span>
        </div>

        <div className="text-center">
          <div
            aria-hidden="true"
            className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#143628] text-white"
          >
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="font-display text-3xl font-semibold text-[#143628]">
            Espace Caisse
          </h1>
          <p className="mt-1.5 text-sm text-[#4E6155]">
            Connexion réservée au caissier et à l’administrateur du restaurant.
          </p>
        </div>

        <StaffLoginForm />
      </div>
    </div>
  );
}
