import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { QueryResultRow } from "pg";
import { type DbAdapter, type DbExecutor, setDbAdapterForTesting } from "../src/lib/db";
import {
  addPointsFromTicket,
  adjustClientPointsAdmin,
  AppError,
  authenticateStaff,
  createReward,
  deleteReward,
  findClientForCashier,
  getCashierStats,
  getClientDashboard,
  getMenuItems,
  listActiveRewards,
  listRecentAdjustments,
  loginClientByPhone,
  redeemRewardForClient,
  registerClient,
  updateReward,
} from "../src/lib/loyalty-service";
import {
  type StaffTokenPayload,
  signSessionToken,
  verifySessionToken,
} from "../src/lib/security";

function createPgliteAdapter(pg: PGlite): DbAdapter {
  return {
    async query<T extends QueryResultRow = QueryResultRow>(
      text: string,
      params?: unknown[]
    ) {
      const res = await pg.query<T>(text, params);
      return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
    },
    async withTransaction<T>(fn: (client: DbExecutor) => Promise<T>): Promise<T> {
      return pg.transaction(async (tx) => {
        const exec: DbExecutor = {
          async query<R extends QueryResultRow = QueryResultRow>(
            text: string,
            params?: unknown[]
          ) {
            const res = await tx.query<R>(text, params);
            return {
              rows: res.rows,
              rowCount: res.affectedRows ?? res.rows.length,
            };
          },
        };
        return fn(exec);
      });
    },
  };
}

describe("Système de fidélité restaurant — tests complets PostgreSQL", () => {
  let pg: PGlite;

  before(async () => {
    pg = new PGlite();
    setDbAdapterForTesting(createPgliteAdapter(pg));
  });

  it("initialise exactement 19 articles au menu et 4 récompenses par défaut", async () => {
    const menu = await getMenuItems();
    assert.equal(menu.length, 19);

    const rewards = await listActiveRewards();
    assert.equal(rewards.length, 4);
    assert.deepEqual(
      rewards.map((r) => [r.name, r.points_required]),
      [
        ["Boisson gratuite", 50],
        ["Dessert gratuit", 100],
        ["Réduction de 5 DT", 150],
        ["Repas gratuit", 250],
      ]
    );
  });

  it("inscrit un client avec numéro tunisien unique et refuse les doublons", async () => {
    const client = await registerClient({
      firstName: "Ahmed",
      phone: "+216 22 123 456",
    });
    assert.equal(client.first_name, "Ahmed");
    assert.equal(client.phone, "22123456");
    assert.equal(client.points_balance, 0);

    await assert.rejects(
      () => registerClient({ firstName: "Autre", phone: "22123456" }),
      (err: unknown) =>
        err instanceof AppError && err.code === "PHONE_EXISTS" && err.status === 409
    );

    await assert.rejects(
      () => registerClient({ firstName: "Test", phone: "123" }),
      (err: unknown) => err instanceof AppError && err.code === "INVALID_PHONE"
    );

    const logged = await loginClientByPhone("22 123 456");
    assert.equal(logged.id, client.id);
  });

  it("authentifie le personnel avec mot de passe haché et rejette les mauvais identifiants", async () => {
    const caissier = await authenticateStaff({
      username: "caisse",
      password: process.env.SEED_CAISSIER_PASSWORD || "Caisse@2026!",
    });
    assert.equal(caissier.role, "caissier");

    const admin = await authenticateStaff({
      username: "admin",
      password: process.env.SEED_ADMIN_PASSWORD || "Admin@2026!",
    });
    assert.equal(admin.role, "admin");

    await assert.rejects(
      () => authenticateStaff({ username: "admin", password: "wrong" }),
      (err: unknown) =>
        err instanceof AppError && err.code === "INVALID_CREDENTIALS"
    );

    // Vérifie qu'aucun mot de passe en clair n'est stocké en base
    const rawRow = await pg.query<{ password_hash: string }>(
      "SELECT password_hash FROM admins WHERE username = 'admin'"
    );
    assert.ok(rawRow.rows[0].password_hash.includes(":"));
    assert.notEqual(rawRow.rows[0].password_hash, "Admin@2026!");
  });

  it("ajoute des points selon 1 DT = 1 point et empêche le double enregistrement d'un même ticket", async () => {
    const caissier = await authenticateStaff({
      username: "caisse",
      password: process.env.SEED_CAISSIER_PASSWORD || "Caisse@2026!",
    });

    const res1 = await addPointsFromTicket({
      phone: "22123456",
      ticketAmountDt: 32,
      receiptNumber: "T-1042",
      staffId: caissier.id,
      staffUsername: caissier.username,
    });
    assert.equal(res1.pointsAdded, 32);
    assert.equal(res1.client.points_balance, 32);

    // Même numéro de ticket (avec espaces / minuscules) bloqué
    await assert.rejects(
      () =>
        addPointsFromTicket({
          phone: "22123456",
          ticketAmountDt: 15,
          receiptNumber: " t-1042 ",
          staffId: caissier.id,
          staffUsername: caissier.username,
        }),
      (err: unknown) =>
        err instanceof AppError && err.code === "DUPLICATE_RECEIPT"
    );

    const res2 = await addPointsFromTicket({
      phone: "22123456",
      ticketAmountDt: 43,
      receiptNumber: "T-1043",
      staffId: caissier.id,
      staffUsername: caissier.username,
    });
    assert.equal(res2.client.points_balance, 75);
  });

  it("déduit automatiquement les points lors d'une récompense et bloque si solde insuffisant", async () => {
    const caissier = await authenticateStaff({
      username: "caisse",
      password: process.env.SEED_CAISSIER_PASSWORD || "Caisse@2026!",
    });
    const rewards = await listActiveRewards();
    const boisson = rewards.find((r) => r.points_required === 50)!;
    const dessert = rewards.find((r) => r.points_required === 100)!;

    // 75 - 50 = 25 points
    const redeemed = await redeemRewardForClient({
      phone: "22123456",
      rewardId: boisson.id,
      staffId: caissier.id,
      staffUsername: caissier.username,
    });
    assert.equal(redeemed.client.points_balance, 25);
    assert.equal(redeemed.redemption.points_deducted, 50);

    // Solde 25 < 100 -> refusé
    await assert.rejects(
      () =>
        redeemRewardForClient({
          phone: "22123456",
          rewardId: dessert.id,
          staffId: caissier.id,
          staffUsername: caissier.username,
        }),
      (err: unknown) =>
        err instanceof AppError && err.code === "INSUFFICIENT_POINTS"
    );

    const lookup = await findClientForCashier("22123456");
    assert.equal(lookup.client.points_balance, 25);
    assert.equal(lookup.transactions.length, 2);
    assert.equal(lookup.redemptions.length, 1);

    const dash = await getClientDashboard(lookup.client.id);
    assert.equal(dash.client.points_balance, 25);
    assert.equal(dash.transactions.length, 2);
    assert.equal(dash.redemptions.length, 1);
  });

  it("permet à l'admin de gérer les récompenses, corriger un solde avec journalisation et consulter les stats", async () => {
    const admin = await authenticateStaff({
      username: "admin",
      password: process.env.SEED_ADMIN_PASSWORD || "Admin@2026!",
    });

    const created = await createReward({
      name: "Café arabe offert",
      description: "Un café parfumé à la fleur d'oranger.",
      pointsRequired: 30,
    });
    assert.equal(created.points_required, 30);

    const updated = await updateReward(created.id, {
      pointsRequired: 35,
      isActive: false,
    });
    assert.equal(updated.points_required, 35);
    assert.equal(updated.is_active, false);

    await deleteReward(created.id);

    // Correction sans motif -> refusée
    await assert.rejects(
      () =>
        adjustClientPointsAdmin({
          phone: "22123456",
          pointsDelta: 10,
          reason: " ",
          adminId: admin.id,
          adminUsername: admin.username,
        }),
      (err: unknown) =>
        err instanceof AppError && err.code === "REASON_REQUIRED"
    );

    // Correction entraînant un solde négatif -> refusée
    await assert.rejects(
      () =>
        adjustClientPointsAdmin({
          phone: "22123456",
          pointsDelta: -50,
          reason: "Test solde négatif",
          adminId: admin.id,
          adminUsername: admin.username,
        }),
      (err: unknown) =>
        err instanceof AppError && err.code === "NEGATIVE_BALANCE"
    );

    const adj = await adjustClientPointsAdmin({
      phone: "22123456",
      pointsDelta: 15,
      reason: "Régularisation ticket oublié #T-1040",
      adminId: admin.id,
      adminUsername: admin.username,
    });
    assert.equal(adj.client.points_balance, 40);
    assert.equal(adj.adjustment.balance_before, 25);
    assert.equal(adj.adjustment.balance_after, 40);

    const logs = await listRecentAdjustments();
    assert.equal(logs.length, 1);
    assert.equal(logs[0].admin_username, "admin");

    const stats = await getCashierStats();
    assert.equal(stats.totalClients, 1);
    assert.equal(stats.totalTransactions, 2);
    assert.equal(stats.totalPointsDistributed, 75);
    assert.equal(stats.totalRedemptions, 1);
  });

  it("signe et vérifie les jetons de session sans altération possible", () => {
    const token = signSessionToken({
      type: "staff",
      id: 1,
      username: "admin",
      displayName: "Administrateur",
      role: "admin",
      exp: Date.now() + 60_000,
    });
    const valid = verifySessionToken<StaffTokenPayload>(token, "staff");
    assert.ok(valid);
    assert.equal(valid.role, "admin");

    // Falsification du jeton
    const tampered = `${token.slice(0, -4)}xxxx`;
    assert.equal(verifySessionToken(tampered, "staff"), null);
    assert.equal(verifySessionToken(token, "client"), null);
  });
});
