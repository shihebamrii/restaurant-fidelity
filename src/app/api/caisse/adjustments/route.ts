import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-helpers";
import { getStaffSession } from "@/lib/auth";
import {
  adjustClientPointsAdmin,
  listRecentAdjustments,
} from "@/lib/loyalty-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getStaffSession();
    if (!session) {
      return NextResponse.json(
        { error: "Authentification requise.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }
    if (session.role !== "admin") {
      return NextResponse.json(
        { error: "Journal réservé à l'administrateur.", code: "FORBIDDEN" },
        { status: 403 }
      );
    }
    const adjustments = await listRecentAdjustments();
    return NextResponse.json({ adjustments });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getStaffSession();
    if (!session) {
      return NextResponse.json(
        { error: "Authentification requise.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }
    if (session.role !== "admin") {
      return NextResponse.json(
        {
          error:
            "Seul l'administrateur peut effectuer une correction manuelle de solde.",
          code: "FORBIDDEN",
        },
        { status: 403 }
      );
    }
    const body = (await req.json()) as {
      phone?: string;
      pointsDelta?: number;
      reason?: string;
    };
    const result = await adjustClientPointsAdmin({
      phone: body.phone ?? "",
      pointsDelta: Number(body.pointsDelta),
      reason: body.reason ?? "",
      adminId: session.id,
      adminUsername: session.username,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
