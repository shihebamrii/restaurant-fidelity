import { NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const hasDbUrl = Boolean(process.env.DATABASE_URL?.trim());
  if (!hasDbUrl) {
    return NextResponse.json({
      status: "ok",
      service: "fidelity-restaurant",
      databaseConfigured: false,
    });
  }

  try {
    const db = await ensureDbReady();
    await db.query("SELECT 1");
    return NextResponse.json({
      status: "ok",
      service: "fidelity-restaurant",
      databaseConfigured: true,
    });
  } catch (err) {
    console.error("[Healthcheck Failed]", err);
    return NextResponse.json(
      { status: "error", message: "Base de données indisponible" },
      { status: 503 }
    );
  }
}
