import Link from "next/link";
import { siteConfig } from "@/lib/config";
import { buttonClass } from "@/components/ui/primitives";

export const metadata = {
  title: `Privacidad | ${siteConfig.shopName} ${siteConfig.name}`,
  description: "Política de privacidad y uso de datos",
};

export default function PrivacidadPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <h1 className="text-4xl sm:text-5xl">Privacidad</h1>
      <p className="mt-3 text-lg text-muted">Cómo usamos y cuidamos tu información.</p>

      <div className="mt-10 space-y-8 text-lg leading-relaxed">
        <section>
          <h2 className="text-2xl font-bold">Google Analytics</h2>
          <p className="mt-3">
            Usamos <strong>Google Analytics</strong> para entender cómo se usa la tienda: qué productos se ven más,
            desde dónde llegan las visitas, y qué funciona mejor. Esto nos ayuda a mejorar la experiencia.
          </p>
          <p className="mt-3">
            Google Analytics usa cookies para rastrear tu navegación de forma anónima. <strong>No</strong> compartimos
            ningún dato personal con Google: ni tu nombre, ni tu teléfono, ni tu dirección, ni tus notas.
          </p>
          <p className="mt-3">
            Si no querés que Google Analytics registre tu visita, podés usar extensiones del navegador como{" "}
            <a
              href="https://tools.google.com/dlpage/gaoptout"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-orange-ink underline underline-offset-4 hover:text-ink"
            >
              Google Analytics Opt-out
            </a>
            , o configurar tu navegador para bloquear cookies de terceros.
          </p>
        </section>

        <section>
          <h2 className="text-2xl font-bold">Datos de pedidos</h2>
          <p className="mt-3">
            Cuando hacés un pedido, guardamos tu nombre, teléfono, dirección (si la dejás), y las notas para coordinar
            la entrega. Estos datos <strong>se usan únicamente para gestionar tu pedido</strong> y no se comparten con
            nadie más, salvo servicios necesarios para procesar el pedido (como la mensajería de WhatsApp para
            comunicarnos con vos).
          </p>
          <p className="mt-3">
            También guardamos de dónde llegaste a la tienda (Google, Instagram, Facebook, etc.) para saber qué canales
            funcionan mejor. Esta información es agregada y anónima.
          </p>
        </section>

        <section>
          <h2 className="text-2xl font-bold">WhatsApp</h2>
          <p className="mt-3">
            Usamos WhatsApp para coordinar entregas, pagos y responder consultas. Cuando mandás un pedido desde la
            tienda, se abre WhatsApp con el detalle para que lo confirmes y lo mandés. A partir de ahí, la conversación
            sigue en WhatsApp, que tiene{" "}
            <a
              href="https://www.whatsapp.com/legal/privacy-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-orange-ink underline underline-offset-4 hover:text-ink"
            >
              su propia política de privacidad
            </a>
            .
          </p>
        </section>

        <section>
          <h2 className="text-2xl font-bold">Seguridad</h2>
          <p className="mt-3">
            Guardamos los datos de pedidos en una base de datos segura (Supabase) con cifrado y acceso restringido. No
            procesamos pagos en línea, por lo que <strong>nunca</strong> guardamos datos de tarjetas ni cuentas
            bancarias.
          </p>
        </section>

        <section>
          <h2 className="text-2xl font-bold">Tus derechos</h2>
          <p className="mt-3">
            Podés pedirnos que te mostremos, modifiquemos o eliminemos tus datos en cualquier momento. Escribinos por
            WhatsApp y lo resolvemos.
          </p>
        </section>

        <section>
          <h2 className="text-2xl font-bold">Cambios a esta política</h2>
          <p className="mt-3">
            Si cambiamos algo importante en esta política, lo vamos a avisar acá. La última actualización fue en
            noviembre de 2024.
          </p>
        </section>
      </div>

      <Link href="/" className={buttonClass("secondary", "lg", "mt-10")}>
        Volver al catálogo
      </Link>
    </div>
  );
}
