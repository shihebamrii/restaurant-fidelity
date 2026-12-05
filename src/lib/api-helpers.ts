import { NextResponse } from "next/server";
import { AppError } from "./loyalty-service";

export function apiErrorResponse(err: unknown): NextResponse {
  if (err instanceof AppError) {
    return NextResponse.json(
      { error: err.message, code: err.code },
      { status: err.status }
    );
  }
  console.error("[API Error]", err);
  return NextResponse.json(
    {
      error: "Une erreur interne est survenue. Veuillez réessayer.",
      code: "INTERNAL_ERROR",
    },
    { status: 500 }
  );
}
