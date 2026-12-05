import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-helpers";
import { getStaffSession } from "@/lib/auth";
import { createReward, listAllRewards } from "@/lib/loyalty-service";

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
    const rewards = await listAllRewards();
    return NextResponse.json({ rewards });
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
          error: "Seul l'administrateur peut créer ou modifier les récompenses.",
          code: "FORBIDDEN",
        },
        { status: 403 }
      );
    }
    const body = (await req.json()) as {
      name?: string;
      description?: string;
      pointsRequired?: number;
    };
    const reward = await createReward({
      name: body.name ?? "",
      description: body.description ?? "",
      pointsRequired: Number(body.pointsRequired),
    });
    return NextResponse.json({ reward }, { status: 201 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
