import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-helpers";
import { getStaffSession } from "@/lib/auth";
import { deleteReward, updateReward } from "@/lib/loyalty-service";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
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
        { error: "Action réservée à l'administrateur.", code: "FORBIDDEN" },
        { status: 403 }
      );
    }
    const { id } = await context.params;
    const body = (await req.json()) as {
      name?: string;
      description?: string;
      pointsRequired?: number;
      isActive?: boolean;
    };
    const reward = await updateReward(Number(id), body);
    return NextResponse.json({ reward });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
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
        { error: "Action réservée à l'administrateur.", code: "FORBIDDEN" },
        { status: 403 }
      );
    }
    const { id } = await context.params;
    await deleteReward(Number(id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
