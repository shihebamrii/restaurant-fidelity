import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-helpers";
import { getMenuItems } from "@/lib/loyalty-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const items = await getMenuItems();
    return NextResponse.json({ items });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
