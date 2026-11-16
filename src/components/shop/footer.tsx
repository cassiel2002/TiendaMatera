import { siteConfig } from "@/lib/config";

export function Footer() {
  return (
    <footer className="mt-24 border-t border-arcilla">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 sm:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <p className="font-display text-2xl font-bold">{siteConfig.name}</p>
          <p className="mt-2 max-w-sm text-tierra">
            Cafetería y tienda matera en Villa Sanagasta, La Rioja. Vendemos dentro de la provincia.
          </p>
        </div>
        <div>
          <p className="font-semibold">Dónde estamos</p>
          <p className="mt-2 text-tierra">{siteConfig.address}</p>
          <p className="text-tierra">{siteConfig.hours}</p>
        </div>
        <div>
          <p className="font-semibold">Contacto</p>
          <ul className="mt-2 space-y-1 text-tierra">
            {siteConfig.whatsappNumber && (
              <li>
                <a className="hover:text-algarrobo" href={`https://wa.me/${siteConfig.whatsappNumber}`}>
                  WhatsApp
                </a>
              </li>
            )}
            {siteConfig.instagram && (
              <li>
                <a
                  className="hover:text-algarrobo"
                  href={`https://instagram.com/${siteConfig.instagram}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  @{siteConfig.instagram}
                </a>
              </li>
            )}
            <li>
              <a className="hover:text-algarrobo" href={siteConfig.siteUrl}>
                rinconmate.com.ar
              </a>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
