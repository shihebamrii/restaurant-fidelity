import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-helpers";
import { getStaffSession } from "@/lib/auth";
import { getCashierStats } from "@/lib/loyalty-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getStaffSession();
    if (!session) {
      return NextResponse.json(
        { error: "Accès réservé au personnel.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }
    const stats = await getCashierStats();
    return NextResponse.json(stats);
  } catch (err) {
    return apiErrorResponse(err);
  }
}
