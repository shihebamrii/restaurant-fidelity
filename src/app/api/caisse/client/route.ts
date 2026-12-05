import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-helpers";
import { getStaffSession } from "@/lib/auth";
import { findClientForCashier, registerClient } from "@/lib/loyalty-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await getStaffSession();
    if (!session) {
      return NextResponse.json(
        { error: "Accès réservé au personnel.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }
    const phone = req.nextUrl.searchParams.get("phone") ?? "";
    const data = await findClientForCashier(phone);
    return NextResponse.json(data);
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getStaffSession();
    if (!session) {
      return NextResponse.json(
        { error: "Accès réservé au personnel.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }
    const body = (await req.json()) as { firstName?: string; phone?: string };
    const client = await registerClient({
      firstName: body.firstName ?? "",
      phone: body.phone ?? "",
    });
    return NextResponse.json({ client }, { status: 201 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
