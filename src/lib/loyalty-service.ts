import {
  calculatePointsFromAmount,
  isValidTunisianPhone,
  normalizePhone,
} from "./constants";
import { ensureDbReady } from "./db";
import { hashPassword, verifyPassword } from "./security";

export class AppError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 400, code = "BAD_REQUEST") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface ClientRow {
  id: number;
  first_name: string;
  phone: string;
  created_at: string;
  points_balance: number;
}

export interface TransactionRow {
  id: number;
  client_id: number;
  ticket_amount: string;
  points_earned: number;
  created_at: string;
  receipt_number: string | null;
  staff_id: number;
  staff_username: string;
}

export interface RewardRow {
  id: number;
  name: string;
  description: string;
  points_required: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface RedemptionRow {
  id: number;
  client_id: number;
  reward_id: number | null;
  reward_name: string;
  points_deducted: number;
  created_at: string;
  staff_id: number;
  staff_username: string;
}

export interface AdjustmentRow {
  id: number;
  client_id: number;
  points_delta: number;
  balance_before: number;
  balance_after: number;
  reason: string;
  admin_id: number;
  admin_username: string;
  created_at: string;
}

export interface MenuItemRow {
  id: number;
  name: string;
  description: string;
  category: string;
  price_dt: string;
  display_order: number;
  is_available: boolean;
}

export interface StaffAccount {
  id: number;
  username: string;
  role: "admin" | "caissier";
  display_name: string;
  is_active: boolean;
  created_at: string;
}

function validatePhoneInput(rawPhone: string): string {
  const normalized = normalizePhone(rawPhone);
  if (!isValidTunisianPhone(normalized)) {
    throw new AppError(
      "Veuillez saisir un numéro de téléphone tunisien valide à 8 chiffres (ex. 22 123 456).",
      400,
      "INVALID_PHONE"
    );
  }
  return normalized;
}

export async function getMenuItems(): Promise<MenuItemRow[]> {
  const db = await ensureDbReady();
  const res = await db.query<MenuItemRow>(
    `SELECT id, name, description, category, price_dt::text, display_order, is_available
     FROM menu_items
     WHERE is_available = TRUE
     ORDER BY display_order ASC`
  );
  return res.rows;
}

export async function listActiveRewards(): Promise<RewardRow[]> {
  const db = await ensureDbReady();
  const res = await db.query<RewardRow>(
    `SELECT id, name, description, points_required, is_active, created_at, updated_at
     FROM rewards
     WHERE is_active = TRUE
     ORDER BY points_required ASC, id ASC`
  );
  return res.rows;
}

export async function listAllRewards(): Promise<RewardRow[]> {
  const db = await ensureDbReady();
  const res = await db.query<RewardRow>(
    `SELECT id, name, description, points_required, is_active, created_at, updated_at
     FROM rewards
     ORDER BY points_required ASC, id ASC`
  );
  return res.rows;
}

export async function registerClient(input: {
  firstName: string;
  phone: string;
}): Promise<ClientRow> {
  const firstName = input.firstName.trim();
  if (firstName.length < 2 || firstName.length > 80) {
    throw new AppError(
      "Le prénom doit contenir entre 2 et 80 caractères.",
      400,
      "INVALID_NAME"
    );
  }
  const phone = validatePhoneInput(input.phone);
  const db = await ensureDbReady();

  const existing = await db.query<ClientRow>(
    `SELECT id, first_name, phone, created_at, points_balance
     FROM clients WHERE phone = $1`,
    [phone]
  );
  if (existing.rows.length > 0) {
    throw new AppError(
      "Ce numéro de téléphone est déjà inscrit. Utilisez l'onglet « Déjà inscrit » pour consulter vos points.",
      409,
      "PHONE_EXISTS"
    );
  }

  const inserted = await db.query<ClientRow>(
    `INSERT INTO clients (first_name, phone, points_balance)
     VALUES ($1, $2, 0)
     RETURNING id, first_name, phone, created_at, points_balance`,
    [firstName, phone]
  );
  return inserted.rows[0];
}

export async function loginClientByPhone(rawPhone: string): Promise<ClientRow> {
  const phone = validatePhoneInput(rawPhone);
  const db = await ensureDbReady();
  const res = await db.query<ClientRow>(
    `SELECT id, first_name, phone, created_at, points_balance
     FROM clients WHERE phone = $1`,
    [phone]
  );
  if (res.rows.length === 0) {
    throw new AppError(
      "Aucun compte trouvé pour ce numéro. Inscrivez-vous en quelques secondes.",
      404,
      "CLIENT_NOT_FOUND"
    );
  }
  return res.rows[0];
}

export async function getClientDashboard(clientId: number): Promise<{
  client: ClientRow;
  transactions: TransactionRow[];
  redemptions: RedemptionRow[];
  rewards: RewardRow[];
}> {
  const db = await ensureDbReady();
  const clientRes = await db.query<ClientRow>(
    `SELECT id, first_name, phone, created_at, points_balance
     FROM clients WHERE id = $1`,
    [clientId]
  );
  if (clientRes.rows.length === 0) {
    throw new AppError("Client introuvable.", 404, "CLIENT_NOT_FOUND");
  }

  const [txRes, redRes, rewRes] = await Promise.all([
    db.query<TransactionRow>(
      `SELECT id, client_id, ticket_amount::text, points_earned, created_at, receipt_number, staff_id, staff_username
       FROM transactions
       WHERE client_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [clientId]
    ),
    db.query<RedemptionRow>(
      `SELECT id, client_id, reward_id, reward_name, points_deducted, created_at, staff_id, staff_username
       FROM reward_redemptions
       WHERE client_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [clientId]
    ),
    db.query<RewardRow>(
      `SELECT id, name, description, points_required, is_active, created_at, updated_at
       FROM rewards
       WHERE is_active = TRUE
       ORDER BY points_required ASC, id ASC`
    ),
  ]);

  return {
    client: clientRes.rows[0],
    transactions: txRes.rows,
    redemptions: redRes.rows,
    rewards: rewRes.rows,
  };
}

export async function authenticateStaff(input: {
  username: string;
  password: string;
}): Promise<{
  id: number;
  username: string;
  displayName: string;
  role: "admin" | "caissier";
}> {
  const username = input.username.trim().toLowerCase();
  const password = input.password;
  if (!username || !password) {
    throw new AppError(
      "Identifiant et mot de passe requis.",
      400,
      "MISSING_CREDENTIALS"
    );
  }

  const db = await ensureDbReady();
  const res = await db.query<{
    id: number;
    username: string;
    password_hash: string;
    role: "admin" | "caissier";
    display_name: string;
    is_active: boolean;
  }>(
    `SELECT id, username, password_hash, role, display_name, is_active
     FROM admins WHERE username = $1`,
    [username]
  );

  const staff = res.rows[0];
  if (!staff || !staff.is_active || !verifyPassword(password, staff.password_hash)) {
    throw new AppError(
      "Identifiant ou mot de passe incorrect.",
      401,
      "INVALID_CREDENTIALS"
    );
  }

  return {
    id: staff.id,
    username: staff.username,
    displayName: staff.display_name,
    role: staff.role,
  };
}

export async function findClientForCashier(rawPhone: string): Promise<{
  client: ClientRow;
  transactions: TransactionRow[];
  redemptions: RedemptionRow[];
  adjustments: AdjustmentRow[];
}> {
  const phone = validatePhoneInput(rawPhone);
  const db = await ensureDbReady();
  const clientRes = await db.query<ClientRow>(
    `SELECT id, first_name, phone, created_at, points_balance
     FROM clients WHERE phone = $1`,
    [phone]
  );
  if (clientRes.rows.length === 0) {
    throw new AppError(
      "Aucun client inscrit avec ce numéro de téléphone.",
      404,
      "CLIENT_NOT_FOUND"
    );
  }
  const client = clientRes.rows[0];

  const [txRes, redRes, adjRes] = await Promise.all([
    db.query<TransactionRow>(
      `SELECT id, client_id, ticket_amount::text, points_earned, created_at, receipt_number, staff_id, staff_username
       FROM transactions WHERE client_id = $1 ORDER BY created_at DESC LIMIT 30`,
      [client.id]
    ),
    db.query<RedemptionRow>(
      `SELECT id, client_id, reward_id, reward_name, points_deducted, created_at, staff_id, staff_username
       FROM reward_redemptions WHERE client_id = $1 ORDER BY created_at DESC LIMIT 30`,
      [client.id]
    ),
    db.query<AdjustmentRow>(
      `SELECT id, client_id, points_delta, balance_before, balance_after, reason, admin_id, admin_username, created_at
       FROM point_adjustments WHERE client_id = $1 ORDER BY created_at DESC LIMIT 20`,
      [client.id]
    ),
  ]);

  return {
    client,
    transactions: txRes.rows,
    redemptions: redRes.rows,
    adjustments: adjRes.rows,
  };
}

export async function addPointsFromTicket(input: {
  phone: string;
  ticketAmountDt: number;
  receiptNumber?: string;
  staffId: number;
  staffUsername: string;
}): Promise<{
  client: ClientRow;
  transaction: TransactionRow;
  pointsAdded: number;
}> {
  const phone = validatePhoneInput(input.phone);
  const amount = Number(input.ticketAmountDt);
  if (!Number.isFinite(amount) || amount < 1 || amount > 10000) {
    throw new AppError(
      "Le montant du ticket doit être d'au moins 1 DT.",
      400,
      "INVALID_AMOUNT"
    );
  }
  const pointsEarned = calculatePointsFromAmount(amount);
  if (pointsEarned <= 0) {
    throw new AppError(
      "Le montant saisi ne permet pas d'attribuer de points (1 DT = 1 point).",
      400,
      "INVALID_POINTS"
    );
  }

  const receiptNumber = input.receiptNumber?.trim()
    ? input.receiptNumber.trim().slice(0, 60)
    : null;

  const db = await ensureDbReady();
  try {
    return await db.withTransaction(async (tx) => {
      const clientRes = await tx.query<ClientRow>(
        `SELECT id, first_name, phone, created_at, points_balance
         FROM clients WHERE phone = $1 FOR UPDATE`,
        [phone]
      );
      if (clientRes.rows.length === 0) {
        throw new AppError(
          "Client introuvable. Vérifiez le numéro ou inscrivez le client d'abord.",
          404,
          "CLIENT_NOT_FOUND"
        );
      }
      const client = clientRes.rows[0];

      if (receiptNumber) {
        const dupRes = await tx.query<{ id: number }>(
          `SELECT id FROM transactions
           WHERE receipt_number IS NOT NULL
             AND UPPER(TRIM(receipt_number)) = UPPER(TRIM($1))
           LIMIT 1`,
          [receiptNumber]
        );
        if (dupRes.rows.length > 0) {
          throw new AppError(
            `Le ticket n° ${receiptNumber} a déjà été enregistré. Impossible de l'enregistrer deux fois.`,
            409,
            "DUPLICATE_RECEIPT"
          );
        }
      }

      const txInsert = await tx.query<TransactionRow>(
        `INSERT INTO transactions (client_id, ticket_amount, points_earned, receipt_number, staff_id, staff_username)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, client_id, ticket_amount::text, points_earned, created_at, receipt_number, staff_id, staff_username`,
        [
          client.id,
          amount.toFixed(3),
          pointsEarned,
          receiptNumber,
          input.staffId,
          input.staffUsername,
        ]
      );

      const updatedClient = await tx.query<ClientRow>(
        `UPDATE clients
         SET points_balance = points_balance + $1
         WHERE id = $2
         RETURNING id, first_name, phone, created_at, points_balance`,
        [pointsEarned, client.id]
      );

      return {
        client: updatedClient.rows[0],
        transaction: txInsert.rows[0],
        pointsAdded: pointsEarned,
      };
    });
  } catch (err: unknown) {
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code?: string }).code === "23505"
    ) {
      throw new AppError(
        `Ce numéro de ticket a déjà été enregistré.`,
        409,
        "DUPLICATE_RECEIPT"
      );
    }
    throw err;
  }
}

export async function redeemRewardForClient(input: {
  phone: string;
  rewardId: number;
  staffId: number;
  staffUsername: string;
}): Promise<{
  client: ClientRow;
  redemption: RedemptionRow;
}> {
  const phone = validatePhoneInput(input.phone);
  const rewardId = Number(input.rewardId);
  if (!Number.isInteger(rewardId) || rewardId <= 0) {
    throw new AppError("Récompense invalide.", 400, "INVALID_REWARD");
  }

  const db = await ensureDbReady();
  return db.withTransaction(async (tx) => {
    const rewardRes = await tx.query<RewardRow>(
      `SELECT id, name, description, points_required, is_active, created_at, updated_at
       FROM rewards WHERE id = $1`,
      [rewardId]
    );
    const reward = rewardRes.rows[0];
    if (!reward || !reward.is_active) {
      throw new AppError(
        "Cette récompense n'est plus disponible.",
        404,
        "REWARD_UNAVAILABLE"
      );
    }

    const clientRes = await tx.query<ClientRow>(
      `SELECT id, first_name, phone, created_at, points_balance
       FROM clients WHERE phone = $1 FOR UPDATE`,
      [phone]
    );
    if (clientRes.rows.length === 0) {
      throw new AppError("Client introuvable.", 404, "CLIENT_NOT_FOUND");
    }
    const client = clientRes.rows[0];

    const updatedClient = await tx.query<ClientRow>(
      `UPDATE clients
       SET points_balance = points_balance - $1
       WHERE id = $2 AND points_balance >= $1
       RETURNING id, first_name, phone, created_at, points_balance`,
      [reward.points_required, client.id]
    );

    if (updatedClient.rows.length === 0) {
      const missing = reward.points_required - client.points_balance;
      throw new AppError(
        `Solde insuffisant : il manque ${missing} point${missing > 1 ? "s" : ""} pour « ${reward.name} ».`,
        400,
        "INSUFFICIENT_POINTS"
      );
    }

    const redemptionInsert = await tx.query<RedemptionRow>(
      `INSERT INTO reward_redemptions (client_id, reward_id, reward_name, points_deducted, staff_id, staff_username)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, client_id, reward_id, reward_name, points_deducted, created_at, staff_id, staff_username`,
      [
        client.id,
        reward.id,
        reward.name,
        reward.points_required,
        input.staffId,
        input.staffUsername,
      ]
    );

    return {
      client: updatedClient.rows[0],
      redemption: redemptionInsert.rows[0],
    };
  });
}

export async function createReward(input: {
  name: string;
  description: string;
  pointsRequired: number;
}): Promise<RewardRow> {
  const name = input.name.trim();
  const description = input.description.trim();
  const points = Number(input.pointsRequired);
  if (name.length < 2 || name.length > 120) {
    throw new AppError(
      "Le nom de la récompense doit contenir entre 2 et 120 caractères.",
      400,
      "INVALID_REWARD_NAME"
    );
  }
  if (!Number.isInteger(points) || points <= 0 || points > 100000) {
    throw new AppError(
      "Le nombre de points requis doit être un entier positif.",
      400,
      "INVALID_POINTS"
    );
  }
  const db = await ensureDbReady();
  const res = await db.query<RewardRow>(
    `INSERT INTO rewards (name, description, points_required, is_active)
     VALUES ($1, $2, $3, TRUE)
     RETURNING id, name, description, points_required, is_active, created_at, updated_at`,
    [name, description, points]
  );
  return res.rows[0];
}

export async function updateReward(
  id: number,
  input: {
    name?: string;
    description?: string;
    pointsRequired?: number;
    isActive?: boolean;
  }
): Promise<RewardRow> {
  const db = await ensureDbReady();
  const currentRes = await db.query<RewardRow>(
    `SELECT id, name, description, points_required, is_active, created_at, updated_at
     FROM rewards WHERE id = $1`,
    [id]
  );
  if (currentRes.rows.length === 0) {
    throw new AppError("Récompense introuvable.", 404, "REWARD_NOT_FOUND");
  }
  const current = currentRes.rows[0];
  const nextName =
    input.name !== undefined ? input.name.trim() : current.name;
  const nextDescription =
    input.description !== undefined ? input.description.trim() : current.description;
  const nextPoints =
    input.pointsRequired !== undefined
      ? Number(input.pointsRequired)
      : current.points_required;
  const nextActive =
    input.isActive !== undefined ? Boolean(input.isActive) : current.is_active;

  if (nextName.length < 2 || nextName.length > 120) {
    throw new AppError("Nom de récompense invalide.", 400, "INVALID_REWARD_NAME");
  }
  if (!Number.isInteger(nextPoints) || nextPoints <= 0) {
    throw new AppError("Nombre de points invalide.", 400, "INVALID_POINTS");
  }

  const res = await db.query<RewardRow>(
    `UPDATE rewards
     SET name = $1, description = $2, points_required = $3, is_active = $4, updated_at = NOW()
     WHERE id = $5
     RETURNING id, name, description, points_required, is_active, created_at, updated_at`,
    [nextName, nextDescription, nextPoints, nextActive, id]
  );
  return res.rows[0];
}

export async function deleteReward(id: number): Promise<void> {
  const db = await ensureDbReady();
  const res = await db.query(`DELETE FROM rewards WHERE id = $1 RETURNING id`, [id]);
  if (res.rows.length === 0) {
    throw new AppError("Récompense introuvable.", 404, "REWARD_NOT_FOUND");
  }
}

export async function adjustClientPointsAdmin(input: {
  phone: string;
  pointsDelta: number;
  reason: string;
  adminId: number;
  adminUsername: string;
}): Promise<{
  client: ClientRow;
  adjustment: AdjustmentRow;
}> {
  const phone = validatePhoneInput(input.phone);
  const delta = Number(input.pointsDelta);
  const reason = input.reason.trim();

  if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 50000) {
    throw new AppError(
      "La correction doit être un nombre entier non nul (ex. +10 ou -10).",
      400,
      "INVALID_DELTA"
    );
  }
  if (reason.length < 3 || reason.length > 300) {
    throw new AppError(
      "Un motif détaillé (minimum 3 caractères) est obligatoire pour toute correction.",
      400,
      "REASON_REQUIRED"
    );
  }

  const db = await ensureDbReady();
  return db.withTransaction(async (tx) => {
    const clientRes = await tx.query<ClientRow>(
      `SELECT id, first_name, phone, created_at, points_balance
       FROM clients WHERE phone = $1 FOR UPDATE`,
      [phone]
    );
    if (clientRes.rows.length === 0) {
      throw new AppError("Client introuvable.", 404, "CLIENT_NOT_FOUND");
    }
    const client = clientRes.rows[0];
    const nextBalance = client.points_balance + delta;
    if (nextBalance < 0) {
      throw new AppError(
        `Correction impossible : le solde ne peut pas devenir négatif (solde actuel : ${client.points_balance} pts).`,
        400,
        "NEGATIVE_BALANCE"
      );
    }

    const updated = await tx.query<ClientRow>(
      `UPDATE clients SET points_balance = $1 WHERE id = $2
       RETURNING id, first_name, phone, created_at, points_balance`,
      [nextBalance, client.id]
    );

    const adjInsert = await tx.query<AdjustmentRow>(
      `INSERT INTO point_adjustments (client_id, points_delta, balance_before, balance_after, reason, admin_id, admin_username)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, client_id, points_delta, balance_before, balance_after, reason, admin_id, admin_username, created_at`,
      [
        client.id,
        delta,
        client.points_balance,
        nextBalance,
        reason,
        input.adminId,
        input.adminUsername,
      ]
    );

    return {
      client: updated.rows[0],
      adjustment: adjInsert.rows[0],
    };
  });
}

export async function getCashierStats(): Promise<{
  totalClients: number;
  totalPointsDistributed: number;
  totalRedemptions: number;
  totalTransactions: number;
  recentTransactions: Array<
    TransactionRow & { client_first_name: string; client_phone: string }
  >;
}> {
  const db = await ensureDbReady();
  const [clientsRes, txAggRes, redAggRes, recentRes] = await Promise.all([
    db.query<{ count: string }>("SELECT COUNT(*)::text AS count FROM clients"),
    db.query<{ count: string; total_points: string }>(
      "SELECT COUNT(*)::text AS count, COALESCE(SUM(points_earned), 0)::text AS total_points FROM transactions"
    ),
    db.query<{ count: string }>(
      "SELECT COUNT(*)::text AS count FROM reward_redemptions"
    ),
    db.query<TransactionRow & { client_first_name: string; client_phone: string }>(
      `SELECT t.id, t.client_id, t.ticket_amount::text, t.points_earned, t.created_at,
              t.receipt_number, t.staff_id, t.staff_username,
              c.first_name AS client_first_name, c.phone AS client_phone
       FROM transactions t
       JOIN clients c ON c.id = t.client_id
       ORDER BY t.created_at DESC
       LIMIT 10`
    ),
  ]);

  return {
    totalClients: Number(clientsRes.rows[0]?.count ?? "0"),
    totalTransactions: Number(txAggRes.rows[0]?.count ?? "0"),
    totalPointsDistributed: Number(txAggRes.rows[0]?.total_points ?? "0"),
    totalRedemptions: Number(redAggRes.rows[0]?.count ?? "0"),
    recentTransactions: recentRes.rows,
  };
}

export async function listRecentAdjustments(): Promise<
  Array<AdjustmentRow & { client_first_name: string; client_phone: string }>
> {
  const db = await ensureDbReady();
  const res = await db.query<
    AdjustmentRow & { client_first_name: string; client_phone: string }
  >(
    `SELECT a.*, c.first_name AS client_first_name, c.phone AS client_phone
     FROM point_adjustments a
     JOIN clients c ON c.id = a.client_id
     ORDER BY a.created_at DESC
     LIMIT 50`
  );
  return res.rows;
}

export async function listStaffAccounts(): Promise<StaffAccount[]> {
  const db = await ensureDbReady();
  const res = await db.query<StaffAccount>(
    `SELECT id, username, role, display_name, is_active, created_at
     FROM admins
     ORDER BY role ASC, id ASC`
  );
  return res.rows;
}

export async function createStaffAccount(input: {
  username: string;
  password: string;
  displayName: string;
  role: "admin" | "caissier";
}): Promise<StaffAccount> {
  const username = input.username.trim().toLowerCase();
  const displayName = input.displayName.trim();
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
    throw new AppError(
      "L'identifiant doit contenir 3 à 40 caractères (lettres, chiffres, ., _, -).",
      400,
      "INVALID_USERNAME"
    );
  }
  if (input.password.length < 6) {
    throw new AppError(
      "Le mot de passe doit contenir au moins 6 caractères.",
      400,
      "WEAK_PASSWORD"
    );
  }
  if (displayName.length < 2) {
    throw new AppError("Nom affiché requis.", 400, "INVALID_DISPLAY_NAME");
  }
  const db = await ensureDbReady();
  try {
    const res = await db.query<StaffAccount>(
      `INSERT INTO admins (username, password_hash, role, display_name, is_active)
       VALUES ($1, $2, $3, $4, TRUE)
       RETURNING id, username, role, display_name, is_active, created_at`,
      [username, hashPassword(input.password), input.role, displayName]
    );
    return res.rows[0];
  } catch (err: unknown) {
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code?: string }).code === "23505"
    ) {
      throw new AppError("Cet identifiant existe déjà.", 409, "USERNAME_EXISTS");
    }
    throw err;
  }
}
