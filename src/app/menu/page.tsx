import Link from "next/link";
import { ArrowLeft, Award, Utensils } from "lucide-react";
import { formatDt, MENU_CATEGORIES, RESTAURANT_NAME } from "@/lib/constants";
import { getMenuItems, type MenuItemRow } from "@/lib/loyalty-service";

export const dynamic = "force-dynamic";

export default async function MenuPage() {
  const items = await getMenuItems();

  const grouped = MENU_CATEGORIES.map((category) => ({
    category,
    items: items.filter((item) => item.category === category),
  })).filter((group) => group.items.length > 0);

  // Inclure toute catégorie additionnelle éventuelle
  const knownCategories = new Set<string>(MENU_CATEGORIES);
  const extraItems = items.filter((i) => !knownCategories.has(i.category));
  if (extraItems.length > 0) {
    grouped.push({
      category: "Autres spécialités" as (typeof MENU_CATEGORIES)[number],
      items: extraItems,
    });
  }

  return (
    <div className="min-h-dvh bg-[#F6F2EA] pb-28">
      <header className="border-b border-[#DDD2BE] bg-white/90 backdrop-blur-xs">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl border border-[#DDD2BE] bg-[#F6F2EA] px-3.5 py-2 text-sm font-semibold text-[#143628] transition-colors hover:bg-[#ECE4D4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143628]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Accueil</span>
          </Link>
          <div className="text-right">
            <p className="font-display text-base font-semibold text-[#143628]">
              {RESTAURANT_NAME}
            </p>
            <p className="text-xs text-[#4E6155]">
              {items.length} spécialités à la carte
            </p>
          </div>
        </div>
      </header>

      <main id="contenu-principal" className="mx-auto max-w-2xl px-4 pt-6">
        <div className="mb-6 rounded-2xl border border-[#DDD2BE] bg-white p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#ECE4D4] text-[#143628]"
            >
              <Utensils className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-display text-2xl font-semibold text-[#143628] sm:text-3xl">
                La Carte du Restaurant
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-[#4E6155]">
                Commandez directement auprès de notre équipe en salle. Chaque
                dinar réglé en caisse vous rapporte 1&nbsp;point de fidélité.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {grouped.map((group) => (
            <section
              key={group.category}
              aria-labelledby={`cat-${group.category}`}
              className="rounded-2xl border border-[#DDD2BE] bg-white p-5 sm:p-6"
            >
              <div className="mb-4 flex items-baseline justify-between border-b border-[#ECE4D4] pb-3">
                <h2
                  id={`cat-${group.category}`}
                  className="font-display text-xl font-semibold text-[#143628]"
                >
                  {group.category}
                </h2>
                <span className="text-xs font-medium text-[#4E6155] tabular-nums">
                  {group.items.length}{" "}
                  {group.items.length > 1 ? "articles" : "article"}
                </span>
              </div>

              <ul className="divide-y divide-[#ECE4D4]">
                {group.items.map((item: MenuItemRow) => (
                  <li
                    key={item.id}
                    className="flex items-start justify-between gap-4 py-3.5 first:pt-1 last:pb-1"
                  >
                    <div className="min-w-0 flex-1">
                      <h3 className="text-base font-semibold text-[#18201B]">
                        {item.name}
                      </h3>
                      {item.description ? (
                        <p className="mt-1 text-sm leading-relaxed text-[#4E6155]">
                          {item.description}
                        </p>
                      ) : null}
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="inline-block rounded-lg bg-[#F6F2EA] px-2.5 py-1 text-sm font-bold text-[#143628] tabular-nums">
                        {formatDt(item.price_dt)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#DDD2BE] bg-white/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xs">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <p className="text-xs font-medium text-[#4E6155] sm:text-sm">
            <strong className="text-[#143628]">1&nbsp;DT = 1&nbsp;point</strong>{" "}
            après passage en caisse
          </p>
          <Link
            href="/fidelite"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#143628] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#1E563D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143628] focus-visible:ring-offset-2"
          >
            <Award className="h-4 w-4" aria-hidden="true" />
            <span>Mes points</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
