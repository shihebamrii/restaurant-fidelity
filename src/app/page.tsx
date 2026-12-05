import Link from "next/link";
import { Award, BookOpenText, Lock } from "lucide-react";
import { RESTAURANT_NAME } from "@/lib/constants";

export default function HomePage() {
  return (
    <main
      id="contenu-principal"
      className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-between px-5 py-8 sm:py-12"
    >
      <header className="flex flex-col items-center pt-4 text-center">
        <div
          aria-hidden="true"
          className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#DDD2BE] bg-white text-[#143628] shadow-xs"
        >
          <span className="font-display text-2xl font-bold">DM</span>
        </div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-[#143628] sm:text-4xl">
          {RESTAURANT_NAME}
        </h1>
        <p className="mt-3 max-w-sm text-base leading-relaxed text-[#4E6155]">
          Cuisine tunisienne traditionnelle. Consultez notre carte ou accédez à
          votre espace fidélité en un geste.
        </p>
      </header>

      <section
        aria-label="Actions principales"
        className="my-8 flex flex-col gap-4"
      >
        <Link
          href="/menu"
          className="group flex items-center gap-4 rounded-2xl border border-[#DDD2BE] bg-white p-5 text-left transition-colors hover:border-[#143628] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143628] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F6F2EA]"
        >
          <span
            aria-hidden="true"
            className="flex h-13 w-13 shrink-0 items-center justify-center rounded-xl bg-[#ECE4D4] text-[#143628] transition-colors group-hover:bg-[#143628] group-hover:text-white"
          >
            <BookOpenText className="h-6 w-6" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-bold text-[#143628]">
              Consulter le menu
            </span>
            <span className="mt-0.5 block text-sm text-[#4E6155]">
              Découvrir nos 19 spécialités et leurs tarifs en DT
            </span>
          </span>
        </Link>

        <Link
          href="/fidelite"
          className="group flex items-center gap-4 rounded-2xl border border-[#143628] bg-[#143628] p-5 text-left text-white shadow-sm transition-colors hover:bg-[#1E563D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143628] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F6F2EA]"
        >
          <span
            aria-hidden="true"
            className="flex h-13 w-13 shrink-0 items-center justify-center rounded-xl bg-white/12 text-white"
          >
            <Award className="h-6 w-6" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-bold">
              Mon programme fidélité
            </span>
            <span className="mt-0.5 block text-sm text-white/85">
              S’inscrire ou consulter mes points et récompenses
            </span>
          </span>
        </Link>

        <div className="rounded-xl border border-[#DDD2BE] bg-[#ECE4D4]/70 px-4 py-3.5 text-center text-sm text-[#143628]">
          <span className="font-semibold">Barème simple :</span> 1&nbsp;DT
          dépensé = 1&nbsp;point de fidélité validé en caisse.
        </div>
      </section>

      <footer className="border-t border-[#DDD2BE] pt-5 text-center">
        <Link
          href="/caisse"
          className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-[#4E6155] transition-colors hover:bg-[#ECE4D4] hover:text-[#143628] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143628]"
        >
          <Lock className="h-4 w-4" aria-hidden="true" />
          <span>Espace caisse &amp; administration</span>
        </Link>
      </footer>
    </main>
  );
}
