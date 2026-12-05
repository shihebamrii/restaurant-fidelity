import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Gift } from "lucide-react";
import { ClientAuthForm } from "@/components/ClientAuthForm";
import { getClientSession } from "@/lib/auth";
import { RESTAURANT_NAME } from "@/lib/constants";
import { listActiveRewards } from "@/lib/loyalty-service";

export const dynamic = "force-dynamic";

export default async function ClientLoyaltyEntryPage() {
  const session = await getClientSession();
  if (session) {
    redirect("/fidelite/compte");
  }

  const rewards = await listActiveRewards();

  return (
    <div className="min-h-dvh bg-[#F6F2EA] pb-12">
      <header className="border-b border-[#DDD2BE] bg-white/90 backdrop-blur-xs">
        <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl border border-[#DDD2BE] bg-[#F6F2EA] px-3.5 py-2 text-sm font-semibold text-[#143628] transition-colors hover:bg-[#ECE4D4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143628]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Accueil</span>
          </Link>
          <span className="font-display text-base font-semibold text-[#143628]">
            {RESTAURANT_NAME}
          </span>
        </div>
      </header>

      <main id="contenu-principal" className="mx-auto max-w-lg px-4 pt-6 space-y-6">
        <section className="text-center">
          <h1 className="font-display text-3xl font-semibold text-[#143628]">
            Programme Fidélité
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#4E6155]">
            Aucune application à télécharger. Gagnez{" "}
            <strong className="text-[#143628]">1&nbsp;point par dinar</strong>{" "}
            à chaque passage en caisse.
          </p>
        </section>

        <ClientAuthForm />

        <section
          aria-labelledby="apercu-recompenses"
          className="rounded-2xl border border-[#DDD2BE] bg-white p-5"
        >
          <div className="mb-3 flex items-center gap-2.5">
            <Gift className="h-5 w-5 text-[#9F7432]" aria-hidden="true" />
            <h2
              id="apercu-recompenses"
              className="font-display text-lg font-semibold text-[#143628]"
            >
              Vos récompenses à débloquer
            </h2>
          </div>
          <ul className="divide-y divide-[#ECE4D4]">
            {rewards.map((reward) => (
              <li
                key={reward.id}
                className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[#18201B]">{reward.name}</p>
                  {reward.description ? (
                    <p className="text-xs text-[#4E6155]">
                      {reward.description}
                    </p>
                  ) : null}
                </div>
                <span className="shrink-0 rounded-lg bg-[#ECE4D4] px-2.5 py-1 text-xs font-bold text-[#143628] tabular-nums">
                  {reward.points_required} pts
                </span>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
