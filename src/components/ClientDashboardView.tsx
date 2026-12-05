"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Gift,
  History,
  LogOut,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import {
  formatDateTimeFr,
  formatDt,
  formatPhoneDisplay,
  RESTAURANT_NAME,
} from "@/lib/constants";
import type {
  ClientRow,
  RedemptionRow,
  RewardRow,
  TransactionRow,
} from "@/lib/loyalty-service";

interface Props {
  initialData: {
    client: ClientRow;
    transactions: TransactionRow[];
    redemptions: RedemptionRow[];
    rewards: RewardRow[];
  };
}

export function ClientDashboardView({ initialData }: Props) {
  const router = useRouter();
  const [data, setData] = useState(initialData);
  const [refreshing, setRefreshing] = useState(false);

  const { client, transactions, redemptions, rewards } = data;
  const balance = client.points_balance;

  const sortedRewards = [...rewards].sort(
    (a, b) => a.points_required - b.points_required
  );
  const unlockedRewards = sortedRewards.filter(
    (r) => balance >= r.points_required
  );
  const nextReward = sortedRewards.find((r) => balance < r.points_required);

  const progressPercent = nextReward
    ? Math.min(
        100,
        Math.max(4, Math.round((balance / nextReward.points_required) * 100))
      )
    : 100;
  const pointsRemaining = nextReward
    ? nextReward.points_required - balance
    : 0;

  async function handleRefresh() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/client/me", { cache: "no-store" });
      if (res.ok) {
        const fresh = (await res.json()) as Props["initialData"];
        setData(fresh);
      }
    } finally {
      setRefreshing(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/client/logout", { method: "POST" });
    router.push("/fidelite");
    router.refresh();
  }

  return (
    <div className="min-h-dvh bg-[#F6F2EA] pb-12">
      <header className="border-b border-[#DDD2BE] bg-white/90 backdrop-blur-xs">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-2 px-4 py-3.5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD2BE] bg-[#F6F2EA] px-3 py-2 text-sm font-semibold text-[#143628] transition-colors hover:bg-[#ECE4D4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143628]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Menu</span>
          </Link>
          <span className="font-display text-sm font-semibold text-[#143628] sm:text-base">
            {RESTAURANT_NAME}
          </span>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD2BE] bg-white px-3 py-2 text-xs font-semibold text-[#4E6155] transition-colors hover:bg-[#ECE4D4] hover:text-[#143628] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143628]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Changer</span>
          </button>
        </div>
      </header>

      <main id="contenu-principal" className="mx-auto max-w-lg px-4 pt-6 space-y-5">
        {/* Carte principale solde & progression */}
        <section
          aria-label="Solde de points"
          className="rounded-2xl bg-[#143628] p-6 text-white shadow-sm"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-semibold sm:text-3xl">
                Bonjour {client.first_name}
              </h1>
              <p className="mt-0.5 text-sm text-white/75 tabular-nums">
                Tél. {formatPhoneDisplay(client.phone)}
              </p>
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              aria-label="Actualiser mes points"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/12 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>{refreshing ? "Actualisation…" : "Actualiser"}</span>
            </button>
          </div>

          <div className="mt-6 rounded-xl bg-white/10 p-4">
            <p className="text-sm text-white/85">
              Vous avez{" "}
              <strong className="text-lg font-bold text-white tabular-nums">
                {balance} point{balance > 1 ? "s" : ""}
              </strong>{" "}
              de fidélité.
            </p>

            {nextReward ? (
              <div className="mt-3">
                <div className="mb-1.5 flex items-center justify-between text-xs text-white/85">
                  <span>Prochaine récompense : {nextReward.name}</span>
                  <span className="font-bold tabular-nums">
                    {balance} / {nextReward.points_required} pts
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-valuenow={balance}
                  aria-valuemin={0}
                  aria-valuemax={nextReward.points_required}
                  className="h-2.5 w-full overflow-hidden rounded-full bg-white/20"
                >
                  <div
                    className="h-full rounded-full bg-[#E5C17B] transition-[width] duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <p className="mt-2.5 text-sm font-semibold text-[#F6DFA8]">
                  Encore {pointsRemaining} point{pointsRemaining > 1 ? "s" : ""}{" "}
                  pour obtenir votre prochaine récompense !
                </p>
              </div>
            ) : sortedRewards.length > 0 ? (
              <p className="mt-2.5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#F6DFA8]">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>
                  Félicitations ! Toutes les récompenses sont débloquées.
                </span>
              </p>
            ) : null}

            {unlockedRewards.length > 0 ? (
              <div className="mt-3 rounded-lg bg-[#1E563D] px-3 py-2 text-xs font-medium text-white">
                Disponible dès maintenant en caisse :{" "}
                <strong>
                  {unlockedRewards.map((r) => r.name).join(" • ")}
                </strong>
              </div>
            ) : null}
          </div>

          <p className="mt-4 text-xs text-white/75">
            Rappel : 1&nbsp;DT dépensé = 1&nbsp;point. Présentez votre numéro de
            téléphone au caissier lors de votre règlement.
          </p>
        </section>

        {/* Récompenses disponibles */}
        <section
          aria-labelledby="titre-recompenses"
          className="rounded-2xl border border-[#DDD2BE] bg-white p-5"
        >
          <div className="mb-3 flex items-center gap-2">
            <Gift className="h-5 w-5 text-[#9F7432]" aria-hidden="true" />
            <h2
              id="titre-recompenses"
              className="font-display text-xl font-semibold text-[#143628]"
            >
              Récompenses disponibles
            </h2>
          </div>

          {sortedRewards.length === 0 ? (
            <p className="text-sm text-[#4E6155]">
              Aucune récompense configurée pour le moment.
            </p>
          ) : (
            <ul className="divide-y divide-[#ECE4D4]">
              {sortedRewards.map((reward) => {
                const unlocked = balance >= reward.points_required;
                const missing = reward.points_required - balance;
                return (
                  <li
                    key={reward.id}
                    className="flex items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-1"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-[#18201B]">
                          {reward.name}
                        </p>
                        {unlocked ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#1E563D]/12 px-2 py-0.5 text-xs font-bold text-[#1E563D]">
                            <CheckCircle2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            Débloquée
                          </span>
                        ) : null}
                      </div>
                      {reward.description ? (
                        <p className="mt-0.5 text-xs text-[#4E6155]">
                          {reward.description}
                        </p>
                      ) : null}
                      {!unlocked ? (
                        <p className="mt-1 text-xs font-medium text-[#9F7432] tabular-nums">
                          Encore {missing} point{missing > 1 ? "s" : ""}
                        </p>
                      ) : null}
                    </div>
                    <span
                      className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold tabular-nums ${
                        unlocked
                          ? "bg-[#143628] text-white"
                          : "bg-[#F6F2EA] text-[#143628]"
                      }`}
                    >
                      {reward.points_required} pts
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Historique des points gagnés */}
        <section
          aria-labelledby="titre-historique-points"
          className="rounded-2xl border border-[#DDD2BE] bg-white p-5"
        >
          <div className="mb-3 flex items-center gap-2">
            <History className="h-5 w-5 text-[#143628]" aria-hidden="true" />
            <h2
              id="titre-historique-points"
              className="font-display text-xl font-semibold text-[#143628]"
            >
              Historique des points gagnés
            </h2>
          </div>

          {transactions.length === 0 ? (
            <p className="rounded-xl bg-[#F6F2EA] px-4 py-3 text-sm text-[#4E6155]">
              Aucun passage enregistré pour le moment. Donnez votre numéro au
              caissier lors de votre prochain repas.
            </p>
          ) : (
            <ul className="divide-y divide-[#ECE4D4]">
              {transactions.map((tx) => (
                <li
                  key={tx.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#18201B]">
                      Ticket de {formatDt(tx.ticket_amount)}
                    </p>
                    <p className="text-xs text-[#4E6155]">
                      {formatDateTimeFr(tx.created_at)}
                      {tx.receipt_number ? ` • Ticket #${tx.receipt_number}` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-[#1E563D]/12 px-2.5 py-1 text-sm font-bold text-[#1E563D] tabular-nums">
                    +{tx.points_earned} pts
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Historique des récompenses utilisées */}
        <section
          aria-labelledby="titre-historique-recompenses"
          className="rounded-2xl border border-[#DDD2BE] bg-white p-5"
        >
          <div className="mb-3 flex items-center gap-2">
            <Gift className="h-5 w-5 text-[#143628]" aria-hidden="true" />
            <h2
              id="titre-historique-recompenses"
              className="font-display text-xl font-semibold text-[#143628]"
            >
              Récompenses utilisées
            </h2>
          </div>

          {redemptions.length === 0 ? (
            <p className="rounded-xl bg-[#F6F2EA] px-4 py-3 text-sm text-[#4E6155]">
              Vous n’avez pas encore utilisé de récompense.
            </p>
          ) : (
            <ul className="divide-y divide-[#ECE4D4]">
              {redemptions.map((red) => (
                <li
                  key={red.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#18201B]">
                      {red.reward_name}
                    </p>
                    <p className="text-xs text-[#4E6155]">
                      {formatDateTimeFr(red.created_at)}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-[#ECE4D4] px-2.5 py-1 text-sm font-bold text-[#143628] tabular-nums">
                    −{red.points_deducted} pts
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
