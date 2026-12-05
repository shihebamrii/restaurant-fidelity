"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, LogIn, User } from "lucide-react";

export function StaffLoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/caisse/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = (await res.json()) as { error?: string };

      if (!res.ok) {
        setError(data.error ?? "Connexion impossible.");
        setLoading(false);
        return;
      }

      router.push("/caisse");
      router.refresh();
    } catch {
      setError("Erreur réseau. Veuillez réessayer.");
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-[#DDD2BE] bg-white p-6 shadow-xs"
      noValidate
    >
      <div>
        <label
          htmlFor="staff-username"
          className="mb-1.5 block text-sm font-semibold text-[#143628]"
        >
          Identifiant
        </label>
        <div className="relative">
          <User
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#4E6155]"
          />
          <input
            id="staff-username"
            name="username"
            type="text"
            autoComplete="username"
            spellCheck={false}
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Ex. caisse ou admin…"
            className="w-full rounded-xl border border-[#DDD2BE] bg-[#F6F2EA]/40 py-3.5 pl-11 pr-4 text-base text-[#18201B] focus-visible:border-[#143628] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143628]"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="staff-password"
          className="mb-1.5 block text-sm font-semibold text-[#143628]"
        >
          Mot de passe
        </label>
        <div className="relative">
          <Lock
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#4E6155]"
          />
          <input
            id="staff-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full rounded-xl border border-[#DDD2BE] bg-[#F6F2EA]/40 py-3.5 pl-11 pr-4 text-base text-[#18201B] focus-visible:border-[#143628] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143628]"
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
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#143628] px-5 py-4 text-base font-bold text-white transition-colors hover:bg-[#1E563D] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143628] focus-visible:ring-offset-2"
      >
        <LogIn className="h-5 w-5" aria-hidden="true" />
        <span>
          {loading ? "Connexion en cours…" : "Accéder à l’espace caisse"}
        </span>
      </button>
    </form>
  );
}
