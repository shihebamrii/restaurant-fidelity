import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { hashPassword } from "./security";

export interface QueryResult<T extends QueryResultRow = QueryResultRow> {
  rows: T[];
  rowCount: number | null;
}

export interface DbExecutor {
  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[]
  ): Promise<QueryResult<T>>;
}

export interface DbAdapter {
  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[]
  ): Promise<QueryResult<T>>;
  withTransaction<T>(fn: (client: DbExecutor) => Promise<T>): Promise<T>;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS clients (
  id SERIAL PRIMARY KEY,
  first_name VARCHAR(80) NOT NULL,
  phone VARCHAR(20) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  points_balance INTEGER NOT NULL DEFAULT 0 CHECK (points_balance >= 0)
);

CREATE TABLE IF NOT EXISTS admins (
  id SERIAL PRIMARY KEY,
  username VARCHAR(60) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'caissier')),
  display_name VARCHAR(80) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS transactions (
  id SERIAL PRIMARY KEY,
  client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
  ticket_amount NUMERIC(10, 3) NOT NULL CHECK (ticket_amount > 0),
  points_earned INTEGER NOT NULL CHECK (points_earned > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  receipt_number VARCHAR(60) NULL,
  staff_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE RESTRICT,
  staff_username VARCHAR(60) NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_receipt_unique
  ON transactions (UPPER(TRIM(receipt_number)))
  WHERE receipt_number IS NOT NULL AND TRIM(receipt_number) <> '';

CREATE INDEX IF NOT EXISTS idx_transactions_client_created
  ON transactions (client_id, created_at DESC);

CREATE TABLE IF NOT EXISTS rewards (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  points_required INTEGER NOT NULL CHECK (points_required > 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reward_redemptions (
  id SERIAL PRIMARY KEY,
  client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
  reward_id INTEGER NULL REFERENCES rewards(id) ON DELETE SET NULL,
  reward_name VARCHAR(120) NOT NULL,
  points_deducted INTEGER NOT NULL CHECK (points_deducted > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  staff_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE RESTRICT,
  staff_username VARCHAR(60) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_redemptions_client_created
  ON reward_redemptions (client_id, created_at DESC);

CREATE TABLE IF NOT EXISTS point_adjustments (
  id SERIAL PRIMARY KEY,
  client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
  points_delta INTEGER NOT NULL CHECK (points_delta <> 0),
  balance_before INTEGER NOT NULL,
  balance_after INTEGER NOT NULL CHECK (balance_after >= 0),
  reason TEXT NOT NULL CHECK (LENGTH(TRIM(reason)) >= 3),
  admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE RESTRICT,
  admin_username VARCHAR(60) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_adjustments_created
  ON point_adjustments (created_at DESC);

CREATE TABLE IF NOT EXISTS menu_items (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category VARCHAR(60) NOT NULL,
  price_dt NUMERIC(10, 3) NOT NULL CHECK (price_dt > 0),
  display_order INTEGER NOT NULL UNIQUE,
  is_available BOOLEAN NOT NULL DEFAULT TRUE
);

INSERT INTO rewards (name, description, points_required, is_active)
SELECT v.name, v.description, v.points_required, TRUE
FROM (
  VALUES
    ('Boisson gratuite', 'Une boisson fraîche ou un thé à la menthe offert.', 50),
    ('Dessert gratuit', 'Un dessert traditionnel du jour offert.', 100),
    ('Réduction de 5 DT', 'Une remise immédiate de 5 DT sur votre addition.', 150),
    ('Repas gratuit', 'Un plat principal traditionnel au choix offert.', 250)
) AS v(name, description, points_required)
WHERE NOT EXISTS (SELECT 1 FROM rewards);

INSERT INTO menu_items (name, description, category, price_dt, display_order, is_available)
VALUES
  ('Brik à l''œuf et au thon', 'Feuille de malsouka dorée, œuf coulant, thon, persil et câpres.', 'Entrées & Brik', 4.500, 1, TRUE),
  ('Salade méchouia grillée', 'Poivrons et tomates grillés au feu, ail, huile d''olive vierge et olives.', 'Entrées & Brik', 6.000, 2, TRUE),
  ('Salade tunisienne traditionnelle', 'Tomates, concombres, oignons frais, menthe séchée et citron.', 'Entrées & Brik', 5.500, 3, TRUE),
  ('Chorba frik à l''agneau', 'Soupe traditionnelle au blé vert concassé, agneau et céleri.', 'Entrées & Brik', 7.500, 4, TRUE),
  ('Couscous à l''agneau', 'Semoule roulée à la main, collier d''agneau fondant, pois chiches et légumes.', 'Plats Traditionnels', 22.000, 5, TRUE),
  ('Couscous au mérou', 'Couscous rouge parfumé au cumin et poisson mérou frais du jour.', 'Plats Traditionnels', 26.000, 6, TRUE),
  ('Ojja aux merguez', 'Sauce tomate épicée à l''harissa maison, poivrons, œufs et merguez artisanales.', 'Plats Traditionnels', 16.500, 7, TRUE),
  ('Ojja aux fruits de mer', 'Calamars, crevettes et moules mijotés dans une sauce tomate parfumée.', 'Plats Traditionnels', 23.000, 8, TRUE),
  ('Kamounia au foie d''agneau', 'Ragoût onctueux au cumin et foie d''agneau tendre servi avec pain tabouna.', 'Plats Traditionnels', 19.000, 9, TRUE),
  ('Mloukhia traditionnelle', 'Feuilles de corète mijotées longuement avec bœuf tendre et laurier.', 'Plats Traditionnels', 21.000, 10, TRUE),
  ('Kafteji maison', 'Légumes frits finement hachés, œuf, persil et sauce tomate relevée.', 'Plats Traditionnels', 11.000, 11, TRUE),
  ('Dorade royale grillée', 'Dorade fraîche grillée, accompagnée de salade et pommes de terre rôties.', 'Grillades & Poissons', 28.000, 12, TRUE),
  ('Côtelettes d''agneau grillées', 'Côtelettes saisies à la braise, herbes du terroir et légumes grillés.', 'Grillades & Poissons', 27.000, 13, TRUE),
  ('Brochettes de poulet mariné', 'Filet de poulet mariné au citron et curcuma, riz parfumé et salade.', 'Grillades & Poissons', 18.500, 14, TRUE),
  ('Grillade mixte du chef', 'Assortiment d''agneau, merguez et brochette de volaille avec accompagnements.', 'Grillades & Poissons', 32.000, 15, TRUE),
  ('Crème traditionnelle du jour', 'Assida ou zriga préparée chaque matin selon la recette de la maison.', 'Desserts & Boissons', 7.000, 16, TRUE),
  ('Assiette de pâtisseries tunisiennes', 'Sélection de 3 pièces : makroudh aux dattes, samsa et baklawa.', 'Desserts & Boissons', 6.500, 17, TRUE),
  ('Thé à la menthe et pignons', 'Thé vert infusé à la menthe fraîche avec pignons de pin grillés.', 'Desserts & Boissons', 4.000, 18, TRUE),
  ('Citronnade maison ou eau minérale', 'Citronnade pressée fraîchement sucrée ou bouteille d''eau minérale 1 L.', 'Desserts & Boissons', 4.500, 19, TRUE)
ON CONFLICT (display_order) DO NOTHING;
`;

let pgPool: Pool | null = null;
let customAdapter: DbAdapter | null = null;
let initPromise: Promise<void> | null = null;

function shouldUseSsl(databaseUrl: string): boolean {
  if (databaseUrl.includes("sslmode=disable")) return false;
  if (databaseUrl.includes("sslmode=require")) return true;
  if (
    databaseUrl.includes("localhost") ||
    databaseUrl.includes("127.0.0.1") ||
    // Render internal hostname (no dot, e.g. dpg-xxxx-a)
    /^postgres(ql)?:\/\/[^@]+@[^.:/]+(:\d+)?\//.test(databaseUrl)
  ) {
    return false;
  }
  return true;
}

function getPgPool(): Pool {
  if (pgPool) return pgPool;
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL est manquant. Configurez une base PostgreSQL (Supabase ou Render PostgreSQL)."
    );
  }
  pgPool = new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    ssl: shouldUseSsl(connectionString)
      ? { rejectUnauthorized: false }
      : undefined,
  });
  return pgPool;
}

const defaultPgAdapter: DbAdapter = {
  async query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[]
  ): Promise<QueryResult<T>> {
    const pool = getPgPool();
    const res = await pool.query<T>(text, params);
    return { rows: res.rows, rowCount: res.rowCount };
  },
  async withTransaction<T>(fn: (client: DbExecutor) => Promise<T>): Promise<T> {
    const pool = getPgPool();
    const client: PoolClient = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await fn(client);
      await client.query("COMMIT");
      return result;
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  },
};

export function setDbAdapterForTesting(adapter: DbAdapter | null): void {
  customAdapter = adapter;
  initPromise = null;
}

export function getDbAdapter(): DbAdapter {
  if (customAdapter) return customAdapter;
  return defaultPgAdapter;
}

async function seedDefaultStaff(adapter: DbAdapter): Promise<void> {
  const existing = await adapter.query<{ count: string }>(
    "SELECT COUNT(*)::text AS count FROM admins"
  );
  if (Number(existing.rows[0]?.count ?? "0") > 0) {
    return;
  }

  const adminUsername = (process.env.SEED_ADMIN_USERNAME?.trim() || "admin").toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD?.trim() || "Admin@2026!";
  const caissierUsername = (
    process.env.SEED_CAISSIER_USERNAME?.trim() || "caisse"
  ).toLowerCase();
  const caissierPassword =
    process.env.SEED_CAISSIER_PASSWORD?.trim() || "Caisse@2026!";

  await adapter.query(
    `INSERT INTO admins (username, password_hash, role, display_name, is_active)
     VALUES ($1, $2, 'admin', $3, TRUE), ($4, $5, 'caissier', $6, TRUE)
     ON CONFLICT (username) DO NOTHING`,
    [
      adminUsername,
      hashPassword(adminPassword),
      "Administrateur",
      caissierUsername,
      hashPassword(caissierPassword),
      "Caissier Principal",
    ]
  );
}

export async function ensureDbReady(): Promise<DbAdapter> {
  const adapter = getDbAdapter();
  if (!initPromise) {
    initPromise = (async () => {
      const statements = SCHEMA_SQL.split(/;\s*\n/)
        .map((s) => s.trim())
        .filter((s) => s.length > 0 && !s.startsWith("--"));

      for (const stmt of statements) {
        await adapter.query(stmt);
      }
      await seedDefaultStaff(adapter);
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
  return adapter;
}
