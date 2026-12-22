import Link from "next/link";
import { siteConfig } from "@/lib/config";
import { LogoIcon } from "./brand-logo";

export function Footer() {
  return (
    <footer className="mt-24 bg-ink text-cream">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-3">
            <LogoIcon size={48} />
            <p className="font-display text-2xl font-semibold">{siteConfig.name}</p>
          </div>
          <p className="mt-3 max-w-sm text-cream/75">
            Cafetería y tienda matera en Villa Sanagasta, La Rioja. Vendemos dentro de la provincia.
          </p>
          <p className="mt-4 max-w-sm text-sm text-cream/60">
            No compartimos tus datos de contacto.{" "}
            <Link href="/privacidad" className="underline underline-offset-4 hover:text-cream/80">
              Ver más
            </Link>
          </p>
        </div>
        <div>
          <p className="font-display text-lg font-semibold text-blush">Dónde estamos</p>
          <p className="mt-2 text-cream/75">{siteConfig.address}</p>
          <p className="text-cream/75">{siteConfig.hours}</p>
        </div>
        <div>
          <p className="font-display text-lg font-semibold text-blush">Contacto</p>
          <ul className="mt-2 space-y-1 text-cream/75">
            {siteConfig.whatsappNumber && (
              <li>
                <a className="hover:text-white" href={`https://wa.me/${siteConfig.whatsappNumber}`}>
                  WhatsApp
                </a>
              </li>
            )}
            {siteConfig.instagram && (
              <li>
                <a
                  className="hover:text-white"
                  href={`https://instagram.com/${siteConfig.instagram}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  @{siteConfig.instagram}
                </a>
              </li>
            )}
            <li>
              <a className="hover:text-white" href={`${siteConfig.siteUrl}/`}>
                rinconmate.com.ar
              </a>
            </li>
            <li>
              <a className="text-cream/40 hover:text-cream/60" href={`${siteConfig.basePath}/admin/`}>
                Staff
              </a>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
