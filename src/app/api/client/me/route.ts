import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-helpers";
import { getClientSession } from "@/lib/auth";
import { getClientDashboard } from "@/lib/loyalty-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getClientSession();
    if (!session) {
      return NextResponse.json(
        { error: "Session client non connectée.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }
    const dashboard = await getClientDashboard(session.id);
    return NextResponse.json(dashboard);
  } catch (err) {
    return apiErrorResponse(err);
  }
}
