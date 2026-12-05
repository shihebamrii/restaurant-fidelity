import { cookies } from "next/headers";
import {
  type ClientTokenPayload,
  type StaffTokenPayload,
  signSessionToken,
  verifySessionToken,
} from "./security";

export const STAFF_COOKIE_NAME = "fidelity_staff_session";
export const CLIENT_COOKIE_NAME = "fidelity_client_session";

const STAFF_TTL_MS = 12 * 60 * 60 * 1000; // 12 heures (service journalier)
const CLIENT_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 jours

export function createStaffSessionCookie(staff: {
  id: number;
  username: string;
  displayName: string;
  role: "admin" | "caissier";
}): { name: string; value: string; options: Record<string, unknown> } {
  const payload: StaffTokenPayload = {
    type: "staff",
    id: staff.id,
    username: staff.username,
    displayName: staff.displayName,
    role: staff.role,
    exp: Date.now() + STAFF_TTL_MS,
  };
  return {
    name: STAFF_COOKIE_NAME,
    value: signSessionToken(payload),
    options: {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: Math.floor(STAFF_TTL_MS / 1000),
    },
  };
}

export function createClientSessionCookie(client: {
  id: number;
  phone: string;
}): { name: string; value: string; options: Record<string, unknown> } {
  const payload: ClientTokenPayload = {
    type: "client",
    id: client.id,
    phone: client.phone,
    exp: Date.now() + CLIENT_TTL_MS,
  };
  return {
    name: CLIENT_COOKIE_NAME,
    value: signSessionToken(payload),
    options: {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: Math.floor(CLIENT_TTL_MS / 1000),
    },
  };
}

export async function getStaffSession(): Promise<StaffTokenPayload | null> {
  const store = await cookies();
  const raw = store.get(STAFF_COOKIE_NAME)?.value;
  return verifySessionToken<StaffTokenPayload>(raw, "staff");
}

export async function getClientSession(): Promise<ClientTokenPayload | null> {
  const store = await cookies();
  const raw = store.get(CLIENT_COOKIE_NAME)?.value;
  return verifySessionToken<ClientTokenPayload>(raw, "client");
}
