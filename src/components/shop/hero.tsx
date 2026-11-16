"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import { siteConfig } from "@/lib/config";

/**
 * El momento visual de la página: el título se "aprieta" (peso y ancho de
 * la tipografía variable) a medida que se scrollea hacia el catálogo,
 * y el mate se dibuja una sola vez al cargar.
 */
export function Hero() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const weight = useTransform(scrollYProgress, [0, 0.9], [780, 320]);
  const width = useTransform(scrollYProgress, [0, 0.9], [100, 76]);
  const variation = useTransform(() => `"wght" ${weight.get()}, "wdth" ${width.get()}`);
  const mateY = useTransform(scrollYProgress, [0, 1], [0, 90]);

  const lines = ["Tienda", "matera", "del Rincón"];

  return (
    <section ref={ref} className="relative overflow-hidden">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 pb-16 pt-14 sm:pt-20 md:grid-cols-[1fr_auto] md:items-end md:pb-24">
        <div>
          <motion.h1
            className="text-[clamp(3.5rem,13vw,9.5rem)] font-extrabold leading-[0.88] tracking-[-0.035em] text-algarrobo"
            style={reduce ? undefined : { fontVariationSettings: variation }}
          >
            {lines.map((line, i) => (
              <span key={line} className="block overflow-hidden pb-[0.06em]">
                <motion.span
                  className="block"
                  initial={{ y: "105%" }}
                  animate={{ y: 0 }}
                  transition={{ duration: 0.9, delay: 0.08 + i * 0.1, ease: [0.22, 1, 0.36, 1] }}
                >
                  {line}
                </motion.span>
              </span>
            ))}
          </motion.h1>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.55, duration: 0.6 }}
            className="mt-8 max-w-xl"
          >
            <p className="text-lg text-tierra sm:text-xl">
              Mates, despolvilladores y accesorios que usamos en el {siteConfig.name}. Elegí lo que te guste,
              armá tu pedido y lo cerramos por WhatsApp.
            </p>
            <p className="mt-5 flex flex-wrap gap-x-6 gap-y-1 text-sm font-medium">
              <span>Retiro en Sanagasta o en La Rioja capital</span>
              <span>Envíos dentro de la provincia</span>
            </p>
          </motion.div>
        </div>

        <motion.div aria-hidden style={reduce ? undefined : { y: mateY }} className="hidden text-cuero md:block">
          <svg viewBox="0 0 64 80" fill="none" className="w-56 lg:w-64">
            <motion.path
              d="M41 4 L33 34"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.7, delay: 1.3, ease: "easeOut" }}
            />
            <motion.path
              d="M14 30c0-3 4-5 18-5s18 2 18 5c0 4 6 10 6 22 0 15-11 24-24 24S8 67 8 52c0-12 6-18 6-22Z"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.4, delay: 0.3, ease: [0.65, 0, 0.35, 1] }}
            />
          </svg>
        </motion.div>
      </div>
    </section>
  );
}
