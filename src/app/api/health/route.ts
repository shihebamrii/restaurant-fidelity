import { NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = await ensureDbReady();
    await db.query("SELECT 1");
    return NextResponse.json({ status: "ok", service: "fidelity-restaurant" });
  } catch (err) {
    console.error("[Healthcheck Failed]", err);
    return NextResponse.json(
      { status: "error", message: "Base de données indisponible" },
      { status: 503 }
    );
  }
}
