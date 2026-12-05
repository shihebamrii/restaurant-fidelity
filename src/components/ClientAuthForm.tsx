"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Award, CheckCircle2, Phone, User } from "lucide-react";

type Mode = "register" | "login";

export function ClientAuthForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("register");
  const [firstName, setFirstName] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const endpoint =
        mode === "register" ? "/api/client/register" : "/api/client/login";
      const payload =
        mode === "register" ? { firstName, phone } : { phone };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string; code?: string };

      if (!res.ok) {
        if (data.code === "PHONE_EXISTS") {
          setMode("login");
        }
        setError(data.error ?? "Impossible d'accéder au compte.");
        setLoading(false);
        return;
      }

      router.push("/fidelite/compte");
      router.refresh();
    } catch {
      setError("Erreur de connexion. Vérifiez votre réseau et réessayez.");
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-[#DDD2BE] bg-white p-5 sm:p-7">
      <div
        role="tablist"
        aria-label="Choix inscription ou connexion"
        className="mb-6 grid grid-cols-2 gap-2 rounded-xl bg-[#F6F2EA] p-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "register"}
          onClick={() => {
            setMode("register");
            setError(null);
          }}
          className={`rounded-lg px-3 py-2.5 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143628] ${
            mode === "register"
              ? "bg-[#143628] text-white shadow-xs"
              : "text-[#4E6155] hover:text-[#143628]"
          }`}
        >
          Nouveau client
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "login"}
          onClick={() => {
            setMode("login");
            setError(null);
          }}
          className={`rounded-lg px-3 py-2.5 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143628] ${
            mode === "login"
              ? "bg-[#143628] text-white shadow-xs"
              : "text-[#4E6155] hover:text-[#143628]"
          }`}
        >
          Déjà inscrit
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {mode === "register" ? (
          <div>
            <label
              htmlFor="client-first-name"
              className="mb-1.5 block text-sm font-semibold text-[#143628]"
            >
              Prénom
            </label>
            <div className="relative">
              <User
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#4E6155]"
              />
              <input
                id="client-first-name"
                name="firstName"
                type="text"
                autoComplete="given-name"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Ex. Ahmed…"
                className="w-full rounded-xl border border-[#DDD2BE] bg-[#F6F2EA]/40 py-3.5 pl-11 pr-4 text-base text-[#18201B] placeholder:text-[#4E6155]/70 focus-visible:border-[#143628] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143628]"
              />
            </div>
          </div>
        ) : null}

        <div>
          <label
            htmlFor="client-phone"
            className="mb-1.5 block text-sm font-semibold text-[#143628]"
          >
            Numéro de téléphone (8 chiffres)
          </label>
          <div className="relative">
            <Phone
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#4E6155]"
            />
            <input
              id="client-phone"
              name="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              spellCheck={false}
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Ex. 22 123 456…"
              className="w-full rounded-xl border border-[#DDD2BE] bg-[#F6F2EA]/40 py-3.5 pl-11 pr-4 text-base text-[#18201B] tabular-nums placeholder:text-[#4E6155]/70 focus-visible:border-[#143628] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143628]"
            />
          </div>
        </div>

        <div aria-live="polite" className="min-h-5">
          {error ? (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800">
              {error}
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1E563D] px-5 py-4 text-base font-bold text-white transition-colors hover:bg-[#143628] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143628] focus-visible:ring-offset-2"
        >
          {mode === "register" ? (
            <>
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              <span>
                {loading ? "Inscription en cours…" : "Créer mon compte fidélité"}
              </span>
            </>
          ) : (
            <>
              <Award className="h-5 w-5" aria-hidden="true" />
              <span>
                {loading ? "Connexion en cours…" : "Consulter mes points"}
              </span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}
