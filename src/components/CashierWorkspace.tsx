"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ClipboardList,
  Edit3,
  Gift,
  LogOut,
  PlusCircle,
  QrCode,
  Receipt,
  Search,
  ShieldAlert,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import {
  calculatePointsFromAmount,
  formatDateTimeFr,
  formatDt,
  formatPhoneDisplay,
  isValidTunisianPhone,
  normalizePhone,
  RESTAURANT_NAME,
} from "@/lib/constants";
import type {
  AdjustmentRow,
  ClientRow,
  RedemptionRow,
  RewardRow,
  StaffAccount,
  TransactionRow,
} from "@/lib/loyalty-service";
import type { StaffTokenPayload } from "@/lib/security";
import { QrPosterPanel } from "./QrPosterPanel";

interface StatsData {
  totalClients: number;
  totalPointsDistributed: number;
  totalRedemptions: number;
  totalTransactions: number;
  recentTransactions: Array<
    TransactionRow & { client_first_name: string; client_phone: string }
  >;
}

interface ClientLookupData {
  client: ClientRow;
  transactions: TransactionRow[];
  redemptions: RedemptionRow[];
  adjustments: AdjustmentRow[];
}

interface Props {
  staff: StaffTokenPayload;
  initialStats: StatsData;
  initialRewards: RewardRow[];
}

type TabKey = "caisse" | "recompenses" | "audit" | "qrcode";

export function CashierWorkspace({
  staff,
  initialStats,
  initialRewards,
}: Props) {
  const router = useRouter();
  const isAdmin = staff.role === "admin";

  const [activeTab, setActiveTab] = useState<TabKey>("caisse");
  const [stats, setStats] = useState<StatsData>(initialStats);
  const [rewards, setRewards] = useState<RewardRow[]>(initialRewards);

  // --- Section A : Ajouter des points ---
  const [addPhone, setAddPhone] = useState("");
  const [ticketAmount, setTicketAmount] = useState("");
  const [receiptNumber, setReceiptNumber] = useState("");
  const [addPreviewClient, setAddPreviewClient] = useState<ClientRow | null>(
    null
  );
  const [addClientMissing, setAddClientMissing] = useState(false);
  const [quickEnrollName, setQuickEnrollName] = useState("");
  const [quickEnrollLoading, setQuickEnrollLoading] = useState(false);

  const [addLoading, setAddLoading] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [addSuccess, setAddSuccess] = useState<{
    firstName: string;
    pointsAdded: number;
    newBalance: number;
  } | null>(null);

  // --- Section B & C : Rechercher un client & Utiliser une récompense ---
  const [searchPhone, setSearchPhone] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [selectedClientData, setSelectedClientData] =
    useState<ClientLookupData | null>(null);

  const [confirmReward, setConfirmReward] = useState<RewardRow | null>(null);
  const [redeemLoading, setRedeemLoading] = useState(false);
  const [redeemMessage, setRedeemMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // --- Section E : Gestion des récompenses (Admin) ---
  const [newRewardName, setNewRewardName] = useState("");
  const [newRewardDesc, setNewRewardDesc] = useState("");
  const [newRewardPoints, setNewRewardPoints] = useState("");
  const [rewardFeedback, setRewardFeedback] = useState<string | null>(null);
  const [editingReward, setEditingReward] = useState<RewardRow | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

  // --- Section F : Corrections & Audit + Comptes (Admin) ---
  const [adjPhone, setAdjPhone] = useState("");
  const [adjDelta, setAdjDelta] = useState("");
  const [adjReason, setAdjReason] = useState("");
  const [adjFeedback, setAdjFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [adjustmentsList, setAdjustmentsList] = useState<
    Array<AdjustmentRow & { client_first_name: string; client_phone: string }>
  >([]);
  const [staffAccounts, setStaffAccounts] = useState<StaffAccount[]>([]);
  const [newStaffUsername, setNewStaffUsername] = useState("");
  const [newStaffDisplayName, setNewStaffDisplayName] = useState("");
  const [newStaffPassword, setNewStaffPassword] = useState("");
  const [newStaffRole, setNewStaffRole] = useState<"caissier" | "admin">(
    "caissier"
  );
  const [staffFeedback, setStaffFeedback] = useState<string | null>(null);

  const parsedAmount = Number.parseFloat(ticketAmount.replace(",", "."));
  const computedPoints = calculatePointsFromAmount(parsedAmount);

  const refreshStats = useCallback(async () => {
    const res = await fetch("/api/caisse/stats", { cache: "no-store" });
    if (res.ok) {
      setStats((await res.json()) as StatsData);
    }
  }, []);

  const refreshRewards = useCallback(async () => {
    const res = await fetch("/api/caisse/rewards", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { rewards: RewardRow[] };
      setRewards(data.rewards);
    }
  }, []);

  const loadClientDetails = useCallback(async (phoneToLoad: string) => {
    const normalized = normalizePhone(phoneToLoad);
    if (!isValidTunisianPhone(normalized)) {
      setSearchError("Saisissez un numéro tunisien valide à 8 chiffres.");
      return;
    }
    setSearchLoading(true);
    setSearchError(null);
    setConfirmReward(null);
    setRedeemMessage(null);
    try {
      const res = await fetch(
        `/api/caisse/client?phone=${encodeURIComponent(normalized)}`,
        { cache: "no-store" }
      );
      const data = (await res.json()) as ClientLookupData & { error?: string };
      if (!res.ok) {
        setSelectedClientData(null);
        setSearchError(data.error ?? "Client introuvable.");
      } else {
        setSelectedClientData(data);
        setSearchPhone(normalized);
      }
    } catch {
      setSearchError("Erreur réseau lors de la recherche.");
    } finally {
      setSearchLoading(false);
    }
  }, []);

  // Aperçu instantané du client quand le caissier saisit les 8 chiffres dans "Ajouter des points"
  useEffect(() => {
    const normalized = normalizePhone(addPhone);
    if (!isValidTunisianPhone(normalized)) {
      setAddPreviewClient(null);
      setAddClientMissing(false);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/caisse/client?phone=${encodeURIComponent(normalized)}`,
          { cache: "no-store" }
        );
        if (cancelled) return;
        if (res.ok) {
          const data = (await res.json()) as ClientLookupData;
          setAddPreviewClient(data.client);
          setAddClientMissing(false);
        } else {
          setAddPreviewClient(null);
          setAddClientMissing(true);
        }
      } catch {
        // Ignorer l'erreur réseau sur l'aperçu automatique
      }
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [addPhone]);

  // Charger l'audit & les comptes quand l'admin ouvre l'onglet Audit
  useEffect(() => {
    if (!isAdmin || activeTab !== "audit") return;
    Promise.all([
      fetch("/api/caisse/adjustments", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch("/api/caisse/staff", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
    ]).then(([adjData, staffData]) => {
      if (adjData?.adjustments) setAdjustmentsList(adjData.adjustments);
      if (staffData?.accounts) setStaffAccounts(staffData.accounts);
    });
  }, [activeTab, isAdmin]);

  async function handleQuickEnroll(e: React.FormEvent) {
    e.preventDefault();
    setQuickEnrollLoading(true);
    setAddError(null);
    try {
      const res = await fetch("/api/caisse/client", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: quickEnrollName,
          phone: addPhone,
        }),
      });
      const data = (await res.json()) as {
        client?: ClientRow;
        error?: string;
      };
      if (!res.ok || !data.client) {
        setAddError(data.error ?? "Inscription impossible.");
      } else {
        setAddPreviewClient(data.client);
        setAddClientMissing(false);
        setQuickEnrollName("");
        await refreshStats();
      }
    } finally {
      setQuickEnrollLoading(false);
    }
  }

  async function handleAddPoints(e: React.FormEvent) {
    e.preventDefault();
    setAddError(null);
    setAddSuccess(null);
    setAddLoading(true);

    try {
      const res = await fetch("/api/caisse/points", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: addPhone,
          ticketAmount: parsedAmount,
          receiptNumber: receiptNumber.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        client?: ClientRow;
        pointsAdded?: number;
        error?: string;
      };

      if (!res.ok || !data.client) {
        setAddError(data.error ?? "Impossible de valider les points.");
        setAddLoading(false);
        return;
      }

      setAddSuccess({
        firstName: data.client.first_name,
        pointsAdded: data.pointsAdded ?? computedPoints,
        newBalance: data.client.points_balance,
      });
      setAddPreviewClient(data.client);
      setTicketAmount("");
      setReceiptNumber("");

      // Mettre à jour la fiche client à droite automatiquement
      await Promise.all([refreshStats(), loadClientDetails(data.client.phone)]);
    } catch {
      setAddError("Erreur réseau lors de la validation.");
    } finally {
      setAddLoading(false);
    }
  }

  async function handleRedeemConfirm() {
    if (!selectedClientData || !confirmReward) return;
    setRedeemLoading(true);
    setRedeemMessage(null);
    try {
      const res = await fetch("/api/caisse/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: selectedClientData.client.phone,
          rewardId: confirmReward.id,
        }),
      });
      const data = (await res.json()) as {
        client?: ClientRow;
        error?: string;
      };
      if (!res.ok || !data.client) {
        setRedeemMessage({
          type: "error",
          text: data.error ?? "Validation impossible.",
        });
      } else {
        setRedeemMessage({
          type: "success",
          text: `Récompense « ${confirmReward.name} » validée ! Nouveau solde : ${data.client.points_balance} points. Appliquez-la maintenant sur le ticket papier.`,
        });
        setConfirmReward(null);
        await Promise.all([
          refreshStats(),
          loadClientDetails(selectedClientData.client.phone),
        ]);
      }
    } catch {
      setRedeemMessage({ type: "error", text: "Erreur réseau." });
    } finally {
      setRedeemLoading(false);
    }
  }

  async function handleCreateReward(e: React.FormEvent) {
    e.preventDefault();
    setRewardFeedback(null);
    const res = await fetch("/api/caisse/rewards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newRewardName,
        description: newRewardDesc,
        pointsRequired: Number(newRewardPoints),
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setRewardFeedback(data.error ?? "Création impossible.");
      return;
    }
    setNewRewardName("");
    setNewRewardDesc("");
    setNewRewardPoints("");
    setRewardFeedback("Récompense ajoutée.");
    await refreshRewards();
  }

  async function handleSaveEditReward(e: React.FormEvent) {
    e.preventDefault();
    if (!editingReward) return;
    setRewardFeedback(null);
    const res = await fetch(`/api/caisse/rewards/${editingReward.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: editingReward.name,
        description: editingReward.description,
        pointsRequired: editingReward.points_required,
        isActive: editingReward.is_active,
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setRewardFeedback(data.error ?? "Mise à jour impossible.");
      return;
    }
    setEditingReward(null);
    setRewardFeedback("Récompense mise à jour.");
    await refreshRewards();
  }

  async function handleToggleReward(reward: RewardRow) {
    await fetch(`/api/caisse/rewards/${reward.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !reward.is_active }),
    });
    await refreshRewards();
  }

  async function handleDeleteReward(id: number) {
    await fetch(`/api/caisse/rewards/${id}`, { method: "DELETE" });
    setDeleteConfirmId(null);
    setRewardFeedback("Récompense supprimée.");
    await refreshRewards();
  }

  async function handleAdjustment(e: React.FormEvent) {
    e.preventDefault();
    setAdjFeedback(null);
    const res = await fetch("/api/caisse/adjustments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        phone: adjPhone,
        pointsDelta: Number(adjDelta),
        reason: adjReason,
      }),
    });
    const data = (await res.json()) as {
      client?: ClientRow;
      error?: string;
    };
    if (!res.ok || !data.client) {
      setAdjFeedback({
        type: "error",
        text: data.error ?? "Correction refusée.",
      });
      return;
    }
    setAdjFeedback({
      type: "success",
      text: `Solde de ${data.client.first_name} mis à jour : ${data.client.points_balance} points.`,
    });
    setAdjDelta("");
    setAdjReason("");
    const adjRes = await fetch("/api/caisse/adjustments", {
      cache: "no-store",
    });
    if (adjRes.ok) {
      const list = (await adjRes.json()) as {
        adjustments: typeof adjustmentsList;
      };
      setAdjustmentsList(list.adjustments);
    }
    await refreshStats();
  }

  async function handleCreateStaff(e: React.FormEvent) {
    e.preventDefault();
    setStaffFeedback(null);
    const res = await fetch("/api/caisse/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: newStaffUsername,
        displayName: newStaffDisplayName,
        password: newStaffPassword,
        role: newStaffRole,
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setStaffFeedback(data.error ?? "Création impossible.");
      return;
    }
    setNewStaffUsername("");
    setNewStaffDisplayName("");
    setNewStaffPassword("");
    setStaffFeedback("Compte créé avec succès.");
    const listRes = await fetch("/api/caisse/staff", { cache: "no-store" });
    if (listRes.ok) {
      const d = (await listRes.json()) as { accounts: StaffAccount[] };
      setStaffAccounts(d.accounts);
    }
  }

  async function handleLogout() {
    await fetch("/api/caisse/logout", { method: "POST" });
    router.push("/caisse/connexion");
    router.refresh();
  }

  const activeRewards = rewards.filter((r) => r.is_active);

  return (
    <div className="min-h-dvh bg-[#F6F2EA] pb-12">
      {/* Barre supérieure simple */}
      <header className="no-print border-b border-[#DDD2BE] bg-[#143628] text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="rounded-xl bg-white/12 px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {RESTAURANT_NAME}
            </Link>
            <div className="text-sm">
              <span className="font-bold">{staff.displayName}</span>
              <span className="ml-2 rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold">
                {isAdmin ? "Administrateur" : "Caissier"}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/12 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Déconnexion</span>
          </button>
        </div>

        {/* Navigation claire par onglets */}
        <nav
          aria-label="Sections de l’espace caisse"
          className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 pb-3"
        >
          <button
            type="button"
            onClick={() => setActiveTab("caisse")}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
              activeTab === "caisse"
                ? "bg-white text-[#143628]"
                : "bg-white/10 text-white hover:bg-white/20"
            }`}
          >
            <Receipt className="h-4 w-4" aria-hidden="true" />
            <span>Caisse rapide</span>
          </button>

          {isAdmin ? (
            <button
              type="button"
              onClick={() => setActiveTab("recompenses")}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                activeTab === "recompenses"
                  ? "bg-white text-[#143628]"
                  : "bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              <Gift className="h-4 w-4" aria-hidden="true" />
              <span>Gérer les récompenses</span>
            </button>
          ) : null}

          {isAdmin ? (
            <button
              type="button"
              onClick={() => setActiveTab("audit")}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                activeTab === "audit"
                  ? "bg-white text-[#143628]"
                  : "bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              <span>Corrections &amp; Équipe</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => setActiveTab("qrcode")}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
              activeTab === "qrcode"
                ? "bg-white text-[#143628]"
                : "bg-white/10 text-white hover:bg-white/20"
            }`}
          >
            <QrCode className="h-4 w-4" aria-hidden="true" />
            <span>QR Code tables</span>
          </button>
        </nav>
      </header>

      <main id="contenu-principal" className="mx-auto max-w-6xl px-4 pt-6 space-y-6">
        {/* D. Statistiques simples */}
        <section
          aria-label="Statistiques du restaurant"
          className="no-print grid grid-cols-2 gap-3 lg:grid-cols-4"
        >
          <div className="rounded-2xl border border-[#DDD2BE] bg-white p-4">
            <p className="text-xs font-semibold text-[#4E6155]">
              Clients inscrits
            </p>
            <p className="mt-1 text-2xl font-bold text-[#143628] tabular-nums">
              {stats.totalClients}
            </p>
          </div>
          <div className="rounded-2xl border border-[#DDD2BE] bg-white p-4">
            <p className="text-xs font-semibold text-[#4E6155]">
              Points distribués
            </p>
            <p className="mt-1 text-2xl font-bold text-[#143628] tabular-nums">
              {stats.totalPointsDistributed}
            </p>
          </div>
          <div className="rounded-2xl border border-[#DDD2BE] bg-white p-4">
            <p className="text-xs font-semibold text-[#4E6155]">
              Récompenses utilisées
            </p>
            <p className="mt-1 text-2xl font-bold text-[#143628] tabular-nums">
              {stats.totalRedemptions}
            </p>
          </div>
          <div className="rounded-2xl border border-[#DDD2BE] bg-white p-4">
            <p className="text-xs font-semibold text-[#4E6155]">
              Transactions enregistrées
            </p>
            <p className="mt-1 text-2xl font-bold text-[#143628] tabular-nums">
              {stats.totalTransactions}
            </p>
          </div>
        </section>

        {/* ONGLET 1 : CAISSE RAPIDE */}
        {activeTab === "caisse" ? (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* A. Ajouter des points */}
            <section
              aria-labelledby="titre-ajouter-points"
              className="rounded-2xl border border-[#DDD2BE] bg-white p-5 sm:p-6 lg:col-span-6"
            >
              <div className="mb-5 flex items-center gap-2.5 border-b border-[#ECE4D4] pb-3">
                <PlusCircle
                  className="h-6 w-6 text-[#1E563D]"
                  aria-hidden="true"
                />
                <h1
                  id="titre-ajouter-points"
                  className="font-display text-2xl font-semibold text-[#143628]"
                >
                  Ajouter des points
                </h1>
              </div>

              <form onSubmit={handleAddPoints} className="space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="caisse-add-phone"
                    className="mb-1.5 block text-sm font-bold text-[#143628]"
                  >
                    1. Numéro de téléphone du client
                  </label>
                  <input
                    id="caisse-add-phone"
                    name="phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="off"
                    spellCheck={false}
                    required
                    value={addPhone}
                    onChange={(e) => {
                      setAddPhone(e.target.value);
                      setAddSuccess(null);
                    }}
                    placeholder="Ex. 22123456…"
                    className="w-full rounded-xl border border-[#DDD2BE] bg-[#F6F2EA]/40 px-4 py-3.5 text-lg font-semibold text-[#18201B] tabular-nums focus-visible:border-[#143628] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143628]"
                  />

                  {addPreviewClient ? (
                    <div className="mt-2 flex items-center justify-between rounded-xl bg-[#ECE4D4]/80 px-3.5 py-2.5 text-sm">
                      <span className="font-bold text-[#143628]">
                        Client : {addPreviewClient.first_name}
                      </span>
                      <span className="font-bold text-[#1E563D] tabular-nums">
                        Solde : {addPreviewClient.points_balance} pts
                      </span>
                    </div>
                  ) : null}
                </div>

                {/* Inscription express si le client n'existe pas encore */}
                {addClientMissing ? (
                  <div className="rounded-xl border border-[#DDD2BE] bg-[#F6F2EA] p-4">
                    <p className="text-sm font-semibold text-[#143628]">
                      Ce numéro n’est pas encore inscrit. Inscrivez-le en un
                      clic :
                    </p>
                    <div className="mt-2.5 flex gap-2">
                      <input
                        type="text"
                        aria-label="Prénom du nouveau client"
                        value={quickEnrollName}
                        onChange={(e) => setQuickEnrollName(e.target.value)}
                        placeholder="Prénom du client…"
                        className="min-w-0 flex-1 rounded-xl border border-[#DDD2BE] bg-white px-3 py-2.5 text-sm"
                      />
                      <button
                        type="button"
                        onClick={handleQuickEnroll}
                        disabled={quickEnrollLoading}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#143628] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#1E563D]"
                      >
                        <UserPlus className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {quickEnrollLoading ? "Ajout…" : "Inscrire"}
                        </span>
                      </button>
                    </div>
                  </div>
                ) : null}

                <div>
                  <label
                    htmlFor="caisse-ticket-amount"
                    className="mb-1.5 block text-sm font-bold text-[#143628]"
                  >
                    2. Montant du ticket de caisse (DT)
                  </label>
                  <input
                    id="caisse-ticket-amount"
                    name="ticketAmount"
                    type="number"
                    step="0.5"
                    min="1"
                    inputMode="decimal"
                    autoComplete="off"
                    required
                    value={ticketAmount}
                    onChange={(e) => setTicketAmount(e.target.value)}
                    placeholder="Ex. 32…"
                    className="w-full rounded-xl border border-[#DDD2BE] bg-[#F6F2EA]/40 px-4 py-3.5 text-lg font-semibold text-[#18201B] tabular-nums focus-visible:border-[#143628] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143628]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="caisse-receipt-number"
                    className="mb-1.5 block text-sm font-semibold text-[#4E6155]"
                  >
                    N° du ticket papier (recommandé pour éviter les doublons)
                  </label>
                  <input
                    id="caisse-receipt-number"
                    name="receiptNumber"
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    value={receiptNumber}
                    onChange={(e) => setReceiptNumber(e.target.value)}
                    placeholder="Ex. T-1042…"
                    className="w-full rounded-xl border border-[#DDD2BE] bg-[#F6F2EA]/40 px-4 py-3 text-base text-[#18201B] focus-visible:border-[#143628] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143628]"
                  />
                </div>

                {/* Calcul automatique */}
                <div className="flex items-center justify-between rounded-xl border border-[#DDD2BE] bg-[#F6F2EA] px-4 py-3.5">
                  <span className="text-sm font-semibold text-[#4E6155]">
                    Points calculés (1 DT = 1 pt)
                  </span>
                  <span className="text-2xl font-bold text-[#1E563D] tabular-nums">
                    +{computedPoints} point{computedPoints > 1 ? "s" : ""}
                  </span>
                </div>

                <div aria-live="polite">
                  {addError ? (
                    <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
                      {addError}
                    </p>
                  ) : null}
                  {addSuccess ? (
                    <div className="rounded-xl border border-[#1E563D]/30 bg-[#1E563D]/10 px-4 py-3.5 text-[#143628]">
                      <p className="flex items-center gap-2 text-base font-bold">
                        <CheckCircle2
                          className="h-5 w-5 text-[#1E563D]"
                          aria-hidden="true"
                        />
                        <span>
                          +{addSuccess.pointsAdded} points ajoutés à{" "}
                          {addSuccess.firstName} !
                        </span>
                      </p>
                      <p className="mt-1 text-sm font-semibold tabular-nums">
                        Nouveau solde : {addSuccess.newBalance} points
                      </p>
                    </div>
                  ) : null}
                </div>

                <button
                  type="submit"
                  disabled={addLoading}
                  className="w-full rounded-xl bg-[#1E563D] px-6 py-4 text-lg font-bold tracking-wide text-white shadow-xs transition-colors hover:bg-[#143628] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143628] focus-visible:ring-offset-2"
                >
                  {addLoading
                    ? "VALIDATION EN COURS…"
                    : "VALIDER ET AJOUTER LES POINTS"}
                </button>
              </form>

              {/* Dernières transactions globales */}
              <div className="mt-7 border-t border-[#ECE4D4] pt-5">
                <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#143628]">
                  <ClipboardList className="h-4 w-4" aria-hidden="true" />
                  <span>Derniers passages en caisse</span>
                </h2>
                {stats.recentTransactions.length === 0 ? (
                  <p className="text-sm text-[#4E6155]">
                    Aucune transaction enregistrée pour le moment.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#ECE4D4]">
                    {stats.recentTransactions.slice(0, 5).map((tx) => (
                      <li
                        key={tx.id}
                        className="flex items-center justify-between gap-2 py-2.5 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#18201B]">
                            {tx.client_first_name} •{" "}
                            <span className="tabular-nums text-[#4E6155]">
                              {formatPhoneDisplay(tx.client_phone)}
                            </span>
                          </p>
                          <p className="text-xs text-[#4E6155]">
                            {formatDt(tx.ticket_amount)}
                            {tx.receipt_number
                              ? ` • #${tx.receipt_number}`
                              : ""}{" "}
                            • {formatDateTimeFr(tx.created_at)}
                          </p>
                        </div>
                        <span className="shrink-0 font-bold text-[#1E563D] tabular-nums">
                          +{tx.points_earned} pts
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            {/* B & C. Rechercher un client & Utiliser une récompense */}
            <section
              aria-labelledby="titre-rechercher-client"
              className="rounded-2xl border border-[#DDD2BE] bg-white p-5 sm:p-6 lg:col-span-6"
            >
              <div className="mb-5 flex items-center gap-2.5 border-b border-[#ECE4D4] pb-3">
                <Search className="h-6 w-6 text-[#143628]" aria-hidden="true" />
                <h2
                  id="titre-rechercher-client"
                  className="font-display text-2xl font-semibold text-[#143628]"
                >
                  Rechercher un client &amp; Récompenses
                </h2>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  loadClientDetails(searchPhone);
                }}
                className="flex gap-2"
              >
                <label htmlFor="caisse-search-phone" className="sr-only">
                  Numéro de téléphone du client à rechercher
                </label>
                <input
                  id="caisse-search-phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="off"
                  value={searchPhone}
                  onChange={(e) => setSearchPhone(e.target.value)}
                  placeholder="N° de téléphone (ex. 22123456)…"
                  className="min-w-0 flex-1 rounded-xl border border-[#DDD2BE] bg-[#F6F2EA]/40 px-4 py-3 text-base font-semibold text-[#18201B] tabular-nums focus-visible:border-[#143628] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143628]"
                />
                <button
                  type="submit"
                  disabled={searchLoading}
                  className="shrink-0 rounded-xl bg-[#143628] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#1E563D] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143628]"
                >
                  {searchLoading ? "Recherche…" : "Rechercher"}
                </button>
              </form>

              <div aria-live="polite" className="mt-3">
                {searchError ? (
                  <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
                    {searchError}
                  </p>
                ) : null}
              </div>

              {selectedClientData ? (
                <div className="mt-5 space-y-5">
                  {/* Fiche résumé client */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#143628] p-5 text-white">
                    <div>
                      <p className="font-display text-2xl font-semibold">
                        {selectedClientData.client.first_name}
                      </p>
                      <p className="text-sm text-white/80 tabular-nums">
                        {formatPhoneDisplay(selectedClientData.client.phone)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-white/15 px-4 py-2 text-right">
                      <p className="text-xs text-white/80">Solde actuel</p>
                      <p className="text-2xl font-bold tabular-nums">
                        {selectedClientData.client.points_balance} pts
                      </p>
                    </div>
                  </div>

                  {/* Utiliser une récompense */}
                  <div>
                    <h3 className="mb-2.5 text-sm font-bold text-[#143628]">
                      Utiliser une récompense
                    </h3>

                    <div aria-live="polite" className="mb-3">
                      {redeemMessage ? (
                        <p
                          className={`rounded-xl px-4 py-3 text-sm font-semibold ${
                            redeemMessage.type === "success"
                              ? "border border-[#1E563D]/30 bg-[#1E563D]/10 text-[#143628]"
                              : "border border-red-200 bg-red-50 text-red-800"
                          }`}
                        >
                          {redeemMessage.text}
                        </p>
                      ) : null}
                    </div>

                    {confirmReward ? (
                      <div className="mb-3 rounded-xl border-2 border-[#143628] bg-[#ECE4D4] p-4">
                        <p className="text-sm font-bold text-[#143628]">
                          Confirmer l’utilisation de « {confirmReward.name} » (
                          {confirmReward.points_required} points) ?
                        </p>
                        <div className="mt-3 flex gap-2">
                          <button
                            type="button"
                            onClick={handleRedeemConfirm}
                            disabled={redeemLoading}
                            className="rounded-xl bg-[#1E563D] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#143628]"
                          >
                            {redeemLoading
                              ? "Validation…"
                              : "Valider la récompense"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmReward(null)}
                            className="rounded-xl border border-[#DDD2BE] bg-white px-4 py-2.5 text-sm font-semibold text-[#18201B]"
                          >
                            Annuler
                          </button>
                        </div>
                      </div>
                    ) : null}

                    <ul className="space-y-2">
                      {activeRewards.map((reward) => {
                        const eligible =
                          selectedClientData.client.points_balance >=
                          reward.points_required;
                        return (
                          <li
                            key={reward.id}
                            className="flex items-center justify-between gap-3 rounded-xl border border-[#DDD2BE] bg-[#F6F2EA]/50 px-3.5 py-3"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-[#18201B]">
                                {reward.name}
                              </p>
                              <p className="text-xs text-[#4E6155] tabular-nums">
                                {reward.points_required} points requis
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={!eligible}
                              onClick={() => setConfirmReward(reward)}
                              className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143628] ${
                                eligible
                                  ? "bg-[#1E563D] text-white hover:bg-[#143628]"
                                  : "cursor-not-allowed bg-[#ECE4D4] text-[#4E6155]/70"
                              }`}
                            >
                              {eligible
                                ? "Valider la récompense"
                                : `Manque ${
                                    reward.points_required -
                                    selectedClientData.client.points_balance
                                  } pts`}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  {/* Historique du client */}
                  <div className="border-t border-[#ECE4D4] pt-4">
                    <h3 className="mb-2 text-sm font-bold text-[#143628]">
                      Historique du client
                    </h3>
                    {selectedClientData.transactions.length === 0 &&
                    selectedClientData.redemptions.length === 0 ? (
                      <p className="text-sm text-[#4E6155]">
                        Aucun mouvement enregistré.
                      </p>
                    ) : (
                      <ul className="max-h-64 divide-y divide-[#ECE4D4] overflow-y-auto pr-1">
                        {selectedClientData.transactions.map((t) => (
                          <li
                            key={`tx-${t.id}`}
                            className="flex items-center justify-between py-2 text-sm"
                          >
                            <div>
                              <p className="font-medium text-[#18201B]">
                                Ticket {formatDt(t.ticket_amount)}
                                {t.receipt_number
                                  ? ` (#${t.receipt_number})`
                                  : ""}
                              </p>
                              <p className="text-xs text-[#4E6155]">
                                {formatDateTimeFr(t.created_at)} • par{" "}
                                {t.staff_username}
                              </p>
                            </div>
                            <span className="font-bold text-[#1E563D] tabular-nums">
                              +{t.points_earned} pts
                            </span>
                          </li>
                        ))}
                        {selectedClientData.redemptions.map((r) => (
                          <li
                            key={`red-${r.id}`}
                            className="flex items-center justify-between py-2 text-sm"
                          >
                            <div>
                              <p className="font-medium text-[#18201B]">
                                Récompense : {r.reward_name}
                              </p>
                              <p className="text-xs text-[#4E6155]">
                                {formatDateTimeFr(r.created_at)} • par{" "}
                                {r.staff_username}
                              </p>
                            </div>
                            <span className="font-bold text-[#9F7432] tabular-nums">
                              −{r.points_deducted} pts
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              ) : (
                <div className="mt-6 rounded-xl border border-dashed border-[#DDD2BE] bg-[#F6F2EA]/60 p-6 text-center text-sm text-[#4E6155]">
                  Entrez le numéro de téléphone d’un client pour afficher son
                  solde, ses récompenses disponibles et son historique.
                </div>
              )}
            </section>
          </div>
        ) : null}

        {/* ONGLET 2 : GESTION DES RÉCOMPENSES (ADMIN) */}
        {activeTab === "recompenses" && isAdmin ? (
          <div className="grid gap-6 lg:grid-cols-12">
            <section className="rounded-2xl border border-[#DDD2BE] bg-white p-6 lg:col-span-5">
              <h2 className="font-display text-2xl font-semibold text-[#143628]">
                {editingReward
                  ? "Modifier la récompense"
                  : "Ajouter une récompense"}
              </h2>

              <form
                onSubmit={
                  editingReward ? handleSaveEditReward : handleCreateReward
                }
                className="mt-4 space-y-4"
              >
                <div>
                  <label
                    htmlFor="rew-name"
                    className="mb-1 block text-sm font-semibold text-[#143628]"
                  >
                    Nom de la récompense
                  </label>
                  <input
                    id="rew-name"
                    type="text"
                    required
                    value={editingReward ? editingReward.name : newRewardName}
                    onChange={(e) =>
                      editingReward
                        ? setEditingReward({
                            ...editingReward,
                            name: e.target.value,
                          })
                        : setNewRewardName(e.target.value)
                    }
                    placeholder="Ex. Boisson gratuite…"
                    className="w-full rounded-xl border border-[#DDD2BE] px-4 py-3 text-base"
                  />
                </div>

                <div>
                  <label
                    htmlFor="rew-desc"
                    className="mb-1 block text-sm font-semibold text-[#143628]"
                  >
                    Description
                  </label>
                  <input
                    id="rew-desc"
                    type="text"
                    value={
                      editingReward ? editingReward.description : newRewardDesc
                    }
                    onChange={(e) =>
                      editingReward
                        ? setEditingReward({
                            ...editingReward,
                            description: e.target.value,
                          })
                        : setNewRewardDesc(e.target.value)
                    }
                    placeholder="Ex. Un thé à la menthe ou jus frais offert…"
                    className="w-full rounded-xl border border-[#DDD2BE] px-4 py-3 text-base"
                  />
                </div>

                <div>
                  <label
                    htmlFor="rew-points"
                    className="mb-1 block text-sm font-semibold text-[#143628]"
                  >
                    Points nécessaires
                  </label>
                  <input
                    id="rew-points"
                    type="number"
                    min="1"
                    required
                    value={
                      editingReward
                        ? editingReward.points_required
                        : newRewardPoints
                    }
                    onChange={(e) =>
                      editingReward
                        ? setEditingReward({
                            ...editingReward,
                            points_required: Number(e.target.value),
                          })
                        : setNewRewardPoints(e.target.value)
                    }
                    placeholder="Ex. 50…"
                    className="w-full rounded-xl border border-[#DDD2BE] px-4 py-3 text-base tabular-nums"
                  />
                </div>

                {rewardFeedback ? (
                  <p className="rounded-xl bg-[#ECE4D4] px-3.5 py-2.5 text-sm font-semibold text-[#143628]">
                    {rewardFeedback}
                  </p>
                ) : null}

                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 rounded-xl bg-[#1E563D] px-5 py-3 text-sm font-bold text-white hover:bg-[#143628]"
                  >
                    {editingReward
                      ? "Enregistrer les modifications"
                      : "Ajouter la récompense"}
                  </button>
                  {editingReward ? (
                    <button
                      type="button"
                      onClick={() => setEditingReward(null)}
                      className="rounded-xl border border-[#DDD2BE] px-4 py-3 text-sm font-semibold"
                    >
                      Annuler
                    </button>
                  ) : null}
                </div>
              </form>
            </section>

            <section className="rounded-2xl border border-[#DDD2BE] bg-white p-6 lg:col-span-7">
              <h2 className="font-display text-2xl font-semibold text-[#143628]">
                Récompenses configurées ({rewards.length})
              </h2>
              <ul className="mt-4 divide-y divide-[#ECE4D4]">
                {rewards.map((reward) => (
                  <li
                    key={reward.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-1"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-[#18201B]">
                          {reward.name}
                        </p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                            reward.is_active
                              ? "bg-[#1E563D]/12 text-[#1E563D]"
                              : "bg-gray-200 text-gray-700"
                          }`}
                        >
                          {reward.is_active ? "Active" : "Désactivée"}
                        </span>
                      </div>
                      {reward.description ? (
                        <p className="mt-0.5 text-sm text-[#4E6155]">
                          {reward.description}
                        </p>
                      ) : null}
                      <p className="mt-1 text-xs font-bold text-[#9F7432] tabular-nums">
                        {reward.points_required} points
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleReward(reward)}
                        className="rounded-lg border border-[#DDD2BE] bg-[#F6F2EA] px-3 py-1.5 text-xs font-bold text-[#143628] hover:bg-[#ECE4D4]"
                      >
                        {reward.is_active ? "Désactiver" : "Activer"}
                      </button>
                      <button
                        type="button"
                        aria-label={`Modifier ${reward.name}`}
                        onClick={() => setEditingReward(reward)}
                        className="rounded-lg border border-[#DDD2BE] p-2 text-[#143628] hover:bg-[#ECE4D4]"
                      >
                        <Edit3 className="h-4 w-4" aria-hidden="true" />
                      </button>

                      {deleteConfirmId === reward.id ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteReward(reward.id)}
                          className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-bold text-white"
                        >
                          Confirmer
                        </button>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Supprimer ${reward.name}`}
                          onClick={() => setDeleteConfirmId(reward.id)}
                          className="rounded-lg border border-red-200 p-2 text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        ) : null}

        {/* ONGLET 3 : CORRECTIONS & AUDIT + ÉQUIPE (ADMIN) */}
        {activeTab === "audit" && isAdmin ? (
          <div className="grid gap-6 lg:grid-cols-12">
            <section className="rounded-2xl border border-[#DDD2BE] bg-white p-6 lg:col-span-5 space-y-6">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#143628]">
                  Correction manuelle de solde
                </h2>
                <p className="mt-1 text-xs text-[#4E6155]">
                  Réservée à l’administrateur. Chaque correction est
                  journalisée de façon permanente.
                </p>

                <form onSubmit={handleAdjustment} className="mt-4 space-y-3">
                  <div>
                    <label
                      htmlFor="adj-phone"
                      className="mb-1 block text-sm font-semibold text-[#143628]"
                    >
                      Téléphone du client
                    </label>
                    <input
                      id="adj-phone"
                      type="tel"
                      required
                      value={adjPhone}
                      onChange={(e) => setAdjPhone(e.target.value)}
                      placeholder="Ex. 22123456…"
                      className="w-full rounded-xl border border-[#DDD2BE] px-3.5 py-2.5 text-base tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="adj-delta"
                      className="mb-1 block text-sm font-semibold text-[#143628]"
                    >
                      Points à ajouter ou retirer (ex. 10 ou -10)
                    </label>
                    <input
                      id="adj-delta"
                      type="number"
                      required
                      value={adjDelta}
                      onChange={(e) => setAdjDelta(e.target.value)}
                      placeholder="Ex. -15…"
                      className="w-full rounded-xl border border-[#DDD2BE] px-3.5 py-2.5 text-base tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="adj-reason"
                      className="mb-1 block text-sm font-semibold text-[#143628]"
                    >
                      Motif obligatoire
                    </label>
                    <input
                      id="adj-reason"
                      type="text"
                      required
                      value={adjReason}
                      onChange={(e) => setAdjReason(e.target.value)}
                      placeholder="Ex. Erreur de saisie sur ticket #1042…"
                      className="w-full rounded-xl border border-[#DDD2BE] px-3.5 py-2.5 text-base"
                    />
                  </div>
                  {adjFeedback ? (
                    <p
                      className={`rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                        adjFeedback.type === "success"
                          ? "bg-[#1E563D]/10 text-[#143628]"
                          : "bg-red-50 text-red-800"
                      }`}
                    >
                      {adjFeedback.text}
                    </p>
                  ) : null}
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-[#143628] px-4 py-3 text-sm font-bold text-white hover:bg-[#1E563D]"
                  >
                    Appliquer et journaliser
                  </button>
                </form>
              </div>

              <div className="border-t border-[#ECE4D4] pt-5">
                <h3 className="flex items-center gap-2 font-display text-xl font-semibold text-[#143628]">
                  <Users className="h-5 w-5" aria-hidden="true" />
                  <span>Comptes personnel</span>
                </h3>
                <ul className="mt-3 divide-y divide-[#ECE4D4] text-sm">
                  {staffAccounts.map((acc) => (
                    <li
                      key={acc.id}
                      className="flex items-center justify-between py-2"
                    >
                      <div>
                        <span className="font-bold text-[#18201B]">
                          {acc.display_name}
                        </span>{" "}
                        <span className="text-xs text-[#4E6155]">
                          ({acc.username})
                        </span>
                      </div>
                      <span className="rounded-full bg-[#ECE4D4] px-2.5 py-0.5 text-xs font-bold text-[#143628]">
                        {acc.role}
                      </span>
                    </li>
                  ))}
                </ul>

                <form onSubmit={handleCreateStaff} className="mt-4 space-y-2.5">
                  <p className="text-xs font-bold text-[#4E6155]">
                    Créer un compte caissier / admin
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      aria-label="Identifiant"
                      value={newStaffUsername}
                      onChange={(e) => setNewStaffUsername(e.target.value)}
                      placeholder="Identifiant…"
                      className="rounded-xl border border-[#DDD2BE] px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      required
                      aria-label="Nom affiché"
                      value={newStaffDisplayName}
                      onChange={(e) => setNewStaffDisplayName(e.target.value)}
                      placeholder="Nom (ex. Sami)…"
                      className="rounded-xl border border-[#DDD2BE] px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="password"
                      required
                      aria-label="Mot de passe"
                      value={newStaffPassword}
                      onChange={(e) => setNewStaffPassword(e.target.value)}
                      placeholder="Mot de passe…"
                      className="rounded-xl border border-[#DDD2BE] px-3 py-2 text-sm"
                    />
                    <select
                      aria-label="Rôle"
                      value={newStaffRole}
                      onChange={(e) =>
                        setNewStaffRole(
                          e.target.value === "admin" ? "admin" : "caissier"
                        )
                      }
                      className="rounded-xl border border-[#DDD2BE] bg-white px-3 py-2 text-sm"
                    >
                      <option value="caissier">Caissier</option>
                      <option value="admin">Administrateur</option>
                    </select>
                  </div>
                  {staffFeedback ? (
                    <p className="text-xs font-semibold text-[#1E563D]">
                      {staffFeedback}
                    </p>
                  ) : null}
                  <button
                    type="submit"
                    className="w-full rounded-xl border border-[#143628] bg-[#F6F2EA] px-4 py-2.5 text-sm font-bold text-[#143628] hover:bg-[#ECE4D4]"
                  >
                    Ajouter le compte
                  </button>
                </form>
              </div>
            </section>

            <section className="rounded-2xl border border-[#DDD2BE] bg-white p-6 lg:col-span-7">
              <h2 className="font-display text-2xl font-semibold text-[#143628]">
                Journal des corrections administrateur
              </h2>
              {adjustmentsList.length === 0 ? (
                <p className="mt-4 text-sm text-[#4E6155]">
                  Aucune correction manuelle enregistrée.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-[#ECE4D4]">
                  {adjustmentsList.map((adj) => (
                    <li key={adj.id} className="py-3.5 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-[#18201B]">
                          {adj.client_first_name} (
                          {formatPhoneDisplay(adj.client_phone)})
                        </p>
                        <span
                          className={`font-bold tabular-nums ${
                            adj.points_delta > 0
                              ? "text-[#1E563D]"
                              : "text-red-700"
                          }`}
                        >
                          {adj.points_delta > 0
                            ? `+${adj.points_delta}`
                            : adj.points_delta}{" "}
                          pts
                        </span>
                      </div>
                      <p className="mt-1 text-[#18201B]">
                        Motif : {adj.reason}
                      </p>
                      <p className="mt-0.5 text-xs text-[#4E6155] tabular-nums">
                        Solde : {adj.balance_before} → {adj.balance_after} pts •
                        Par {adj.admin_username} •{" "}
                        {formatDateTimeFr(adj.created_at)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        ) : null}

        {/* ONGLET 4 : QR CODE */}
        {activeTab === "qrcode" ? <QrPosterPanel /> : null}
      </main>
    </div>
  );
}
