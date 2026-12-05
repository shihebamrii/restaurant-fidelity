import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-helpers";
import { createStaffSessionCookie, getStaffSession } from "@/lib/auth";
import { authenticateStaff } from "@/lib/loyalty-service";

export async function GET() {
  const session = await getStaffSession();
  if (!session) {
    return NextResponse.json(
      { error: "Authentification requise.", code: "UNAUTHORIZED" },
      { status: 401 }
    );
  }
  return NextResponse.json({ staff: session });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { username?: string; password?: string };
    const staff = await authenticateStaff({
      username: body.username ?? "",
      password: body.password ?? "",
    });
    const cookie = createStaffSessionCookie(staff);
    const res = NextResponse.json({ staff });
    res.cookies.set(cookie.name, cookie.value, cookie.options);
    return res;
  } catch (err) {
    return apiErrorResponse(err);
  }
}
