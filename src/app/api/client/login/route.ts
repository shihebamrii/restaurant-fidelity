import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-helpers";
import { createClientSessionCookie } from "@/lib/auth";
import { loginClientByPhone } from "@/lib/loyalty-service";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { phone?: string };
    const client = await loginClientByPhone(body.phone ?? "");
    const cookie = createClientSessionCookie({
      id: client.id,
      phone: client.phone,
    });
    const res = NextResponse.json({ client });
    res.cookies.set(cookie.name, cookie.value, cookie.options);
    return res;
  } catch (err) {
    return apiErrorResponse(err);
  }
}
