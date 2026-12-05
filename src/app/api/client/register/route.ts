import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-helpers";
import { createClientSessionCookie } from "@/lib/auth";
import { registerClient } from "@/lib/loyalty-service";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { firstName?: string; phone?: string };
    const client = await registerClient({
      firstName: body.firstName ?? "",
      phone: body.phone ?? "",
    });
    const cookie = createClientSessionCookie({
      id: client.id,
      phone: client.phone,
    });
    const res = NextResponse.json({ client }, { status: 201 });
    res.cookies.set(cookie.name, cookie.value, cookie.options);
    return res;
  } catch (err) {
    return apiErrorResponse(err);
  }
}
