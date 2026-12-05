import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-helpers";
import { getStaffSession } from "@/lib/auth";
import { createStaffAccount, listStaffAccounts } from "@/lib/loyalty-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getStaffSession();
    if (!session || session.role !== "admin") {
      return NextResponse.json(
        { error: "Accès réservé à l'administrateur.", code: "FORBIDDEN" },
        { status: 403 }
      );
    }
    const accounts = await listStaffAccounts();
    return NextResponse.json({ accounts });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getStaffSession();
    if (!session || session.role !== "admin") {
      return NextResponse.json(
        { error: "Accès réservé à l'administrateur.", code: "FORBIDDEN" },
        { status: 403 }
      );
    }
    const body = (await req.json()) as {
      username?: string;
      password?: string;
      displayName?: string;
      role?: "admin" | "caissier";
    };
    const account = await createStaffAccount({
      username: body.username ?? "",
      password: body.password ?? "",
      displayName: body.displayName ?? "",
      role: body.role === "admin" ? "admin" : "caissier",
    });
    return NextResponse.json({ account }, { status: 201 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
