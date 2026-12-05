export const RESTAURANT_NAME =
  process.env.NEXT_PUBLIC_RESTAURANT_NAME?.trim() || "Dar El Medina";

export const POINTS_PER_DT = 1;

export const MENU_CATEGORIES = [
  "Entrées & Brik",
  "Plats Traditionnels",
  "Grillades & Poissons",
  "Desserts & Boissons",
] as const;

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("216") && digits.length === 11) {
    return digits.slice(3);
  }
  return digits;
}

export function isValidTunisianPhone(phone: string): boolean {
  // Numéros tunisiens à 8 chiffres (mobiles 2/4/5/9, fixes 7/3)
  return /^[234579]\d{7}$/.test(phone);
}

export function formatPhoneDisplay(phone: string): string {
  const clean = normalizePhone(phone);
  if (clean.length === 8) {
    return `${clean.slice(0, 2)} ${clean.slice(2, 5)} ${clean.slice(5, 8)}`;
  }
  return phone;
}

export function calculatePointsFromAmount(amountDt: number): number {
  if (!Number.isFinite(amountDt) || amountDt <= 0) return 0;
  // 1 DT dépensé = 1 point de fidélité (arrondi à l'entier le plus proche si >= 1, minimum 1 pour >= 1 DT)
  return Math.floor(amountDt * POINTS_PER_DT);
}

export function formatDt(value: number | string): string {
  const num = typeof value === "string" ? Number.parseFloat(value) : value;
  if (!Number.isFinite(num)) return "0,000 DT";
  const formatted = new Intl.NumberFormat("fr-TN", {
    minimumFractionDigits: Number.isInteger(num) ? 0 : 2,
    maximumFractionDigits: 3,
  }).format(num);
  return `${formatted} DT`;
}

export function formatDateTimeFr(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  return new Intl.DateTimeFormat("fr-TN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Tunis",
  }).format(date);
}
