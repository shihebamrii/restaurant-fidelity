import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-helpers";
import { getStaffSession } from "@/lib/auth";
import { redeemRewardForClient } from "@/lib/loyalty-service";

export async function POST(req: NextRequest) {
  try {
    const session = await getStaffSession();
    if (!session) {
      return NextResponse.json(
        { error: "Accès réservé au personnel autorisé.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }
    const body = (await req.json()) as { phone?: string; rewardId?: number };
    const result = await redeemRewardForClient({
      phone: body.phone ?? "",
      rewardId: Number(body.rewardId),
      staffId: session.id,
      staffUsername: session.username,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
