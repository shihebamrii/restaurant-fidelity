"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download, Printer, QrCode } from "lucide-react";
import { RESTAURANT_NAME } from "@/lib/constants";

export function QrPosterPanel() {
  const [targetUrl, setTargetUrl] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  useEffect(() => {
    const origin = window.location.origin;
    setTargetUrl(origin);
    QRCode.toDataURL(origin, {
      width: 360,
      margin: 2,
      color: {
        dark: "#143628",
        light: "#FFFFFF",
      },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => {});
  }, []);

  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-[#DDD2BE] bg-white p-6 text-center sm:p-8">
      <div className="no-print mb-4 flex items-center justify-center gap-2 text-[#143628]">
        <QrCode className="h-5 w-5" aria-hidden="true" />
        <h2 className="font-display text-2xl font-semibold">
          QR Code du restaurant
        </h2>
      </div>
      <p className="no-print mx-auto max-w-md text-sm text-[#4E6155]">
        Imprimez cette fiche et placez-la sur vos tables ou au comptoir pour que
        les clients consultent le menu et rejoignent le programme fidélité.
      </p>

      <div className="mx-auto my-6 max-w-sm rounded-2xl border-2 border-[#143628] bg-[#F6F2EA] p-6">
        <p className="font-display text-2xl font-bold text-[#143628]">
          {RESTAURANT_NAME}
        </p>
        <p className="mt-1 text-sm font-medium text-[#4E6155]">
          Menu &amp; Programme Fidélité
        </p>

        <div className="mx-auto my-5 inline-block rounded-2xl border border-[#DDD2BE] bg-white p-3">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR Code vers ${targetUrl}`}
              width={240}
              height={240}
              className="h-60 w-60"
            />
          ) : (
            <div className="flex h-60 w-60 items-center justify-center text-sm text-[#4E6155]">
              Génération…
            </div>
          )}
        </div>

        <p className="text-sm font-bold text-[#143628]">
          1&nbsp;DT dépensé = 1&nbsp;point de fidélité
        </p>
        <p className="mt-1 break-all text-xs text-[#4E6155]">{targetUrl}</p>
      </div>

      <div className="no-print flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#143628] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#1E563D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143628]"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          <span>Imprimer l’affiche</span>
        </button>

        {qrDataUrl ? (
          <a
            href={qrDataUrl}
            download="qr-code-fidelite.png"
            className="inline-flex items-center gap-2 rounded-xl border border-[#DDD2BE] bg-[#F6F2EA] px-5 py-3 text-sm font-bold text-[#143628] transition-colors hover:bg-[#ECE4D4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143628]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Télécharger PNG</span>
          </a>
        ) : null}
      </div>
    </div>
  );
}
