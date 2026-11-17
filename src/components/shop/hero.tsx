"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import { siteConfig } from "@/lib/config";
import { buttonClass } from "@/components/ui/primitives";
import { LogoFull } from "./brand-logo";

/**
 * Misma composición que "Nosotros" en rinconmate.com.ar: texto a la izquierda
 * y la tarjeta rosa del logo, inclinada, a la derecha. Al scrollear, la tarjeta
 * se endereza y sube un poco (Lenis hace que el movimiento sea suave).
 */
export function Hero() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const rotate = useTransform(scrollYProgress, [0, 1], [4, -2]);
  const y = useTransform(scrollYProgress, [0, 1], [0, -60]);

  return (
    <section ref={ref} className="relative overflow-hidden">
      {/* mancha rosa suave de fondo */}
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-24 size-[28rem] rounded-full bg-blush/60 blur-3xl"
      />
      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-12 sm:pt-16 md:grid-cols-[1.15fr_1fr] md:pb-24">
        <div>
          <motion.p
            className="eyebrow"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            Tienda matera
          </motion.p>
          <motion.h1
            className="mt-3 text-[clamp(2.6rem,7vw,4.5rem)]"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          >
            Llevate el Rincón a tu casa
          </motion.h1>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.35, duration: 0.6 }}
          >
            <p className="mt-5 max-w-xl text-lg text-ink/90">
              Mates, despolvilladores y accesorios que usamos todos los fines de semana en {siteConfig.name}. Elegí lo
              que te guste, armá tu pedido y lo coordinamos por WhatsApp.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a href="#catalogo" className={buttonClass("primary", "lg")}>
                Ver productos
              </a>
              <a href={`${siteConfig.siteUrl}/`} className={buttonClass("secondary", "lg")}>
                Conocer el Rincón
              </a>
            </div>
            <ul className="mt-8 flex flex-wrap gap-2 text-sm font-semibold text-plum">
              <li className="rounded-full bg-paper px-3.5 py-1.5 ring-1 ring-line">Retiro en Sanagasta</li>
              <li className="rounded-full bg-paper px-3.5 py-1.5 ring-1 ring-line">Retiro en La Rioja capital</li>
              <li className="rounded-full bg-paper px-3.5 py-1.5 ring-1 ring-line">Envíos en la provincia</li>
            </ul>
          </motion.div>
        </div>

        <motion.div
          className="mx-auto w-56 sm:w-64 md:w-80"
          initial={{ opacity: 0, rotate: 10, y: 30 }}
          animate={{ opacity: 1, rotate: 4, y: 0 }}
          transition={{ type: "spring", stiffness: 120, damping: 16, delay: 0.15 }}
        >
          <motion.div
            style={reduce ? undefined : { rotate, y }}
            className="overflow-hidden rounded-brand bg-blush-soft shadow-[var(--shadow-brand)] ring-1 ring-line"
          >
            <LogoFull priority className="h-auto w-full" />
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
