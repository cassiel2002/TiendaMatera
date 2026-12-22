"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import { useState, type FormEvent, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useIsAdmin, useSession } from "@/lib/admin";
import { toUserMessage } from "@/lib/errors";
import { DEMO_LOGIN } from "@/lib/demo/credentials";
import { getSupabase, IS_DEMO, isSupabaseConfigured } from "@/lib/supabase";
import { Button, cn, Field, Input, Spinner } from "@/components/ui/primitives";
import { Toaster } from "./toaster";
import { LogoFull, LogoIcon } from "@/components/shop/brand-logo";

const nav = [
  { href: "/admin/", label: "Resumen" },
  { href: "/admin/pedidos/", label: "Pedidos y ventas" },
  { href: "/admin/registrar-venta/", label: "Registrar venta" },
  { href: "/admin/productos/", label: "Productos" },
  { href: "/admin/categorias/", label: "Categorías" },
];

export function AdminGate({ children }: { children: ReactNode }) {
  const { session, loading } = useSession();
  const isAdmin = useIsAdmin(session?.user.id);

  if (!isSupabaseConfigured()) {
    return <Centered title="Falta configurar Supabase">Completá las variables de .env.local (ver README).</Centered>;
  }
  if (loading || (session && isAdmin.isLoading)) {
    return (
      <Centered title="Cargando panel">
        <Spinner className="size-6" />
      </Centered>
    );
  }
  if (!session) return <LoginForm />;
  if (isAdmin.error) {
    return <Centered title="No pudimos verificar tu usuario">{toUserMessage(isAdmin.error)}</Centered>;
  }
  if (!isAdmin.data) {
    return (
      <Centered title="Este usuario no es administrador">
        <p>
          Ingresaste como {session.user.email}. Pedile a quien administra la tienda que te agregue en la tabla{" "}
          <code>admins</code>.
        </p>
        <Button variant="secondary" className="mt-6" onClick={() => void getSupabase().auth.signOut()}>
          Salir
        </Button>
      </Centered>
    );
  }
  return <AdminShell email={session.user.email ?? ""}>{children}</AdminShell>;
}

function AdminShell({ email, children }: { email: string; children: ReactNode }) {
  const pathname = usePathname();
  const qc = useQueryClient();
  const normalized = pathname.endsWith("/") ? pathname : `${pathname}/`;

  return (
    <div className="min-h-dvh bg-cream md:grid md:grid-cols-[15rem_1fr]">
      <aside className="border-b border-line bg-paper md:sticky md:top-0 md:h-dvh md:border-b-0 md:border-r">
        <div className="flex items-center justify-between px-5 py-4 md:block">
          <p className="flex items-center gap-2 font-display text-lg font-bold text-plum">
            <LogoIcon size={32} />
            Panel del Rincón
          </p>
          <p className="hidden truncate text-sm text-muted md:block">{email}</p>
          <button
            type="button"
            onClick={async () => {
              await getSupabase().auth.signOut();
              qc.clear();
            }}
            className="rounded-lg px-3 py-2 text-sm text-muted hover:bg-blush md:hidden"
          >
            Salir
          </button>
        </div>
        <nav aria-label="Panel" className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:px-3">
          {nav.map((item) => {
            const active = item.href === "/admin/" ? normalized === "/admin/" : normalized.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "shrink-0 rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
                  active ? "bg-plum text-paper" : "text-ink hover:bg-blush",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="hidden flex-col gap-1 px-3 md:flex">
          <Link href="/" className="rounded-lg px-3 py-2 text-sm text-muted hover:bg-blush">
            Ver la tienda
          </Link>
          <button
            type="button"
            onClick={async () => {
              await getSupabase().auth.signOut();
              qc.clear();
            }}
            className="rounded-lg px-3 py-2 text-left text-sm text-muted hover:bg-blush"
          >
            Salir
          </button>
        </div>
      </aside>
      <main className="min-w-0 px-5 py-8 md:px-10">
        <AnimatePresence mode="wait">
          <motion.div
            key={normalized}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>
      <Toaster />
    </div>
  );
}

function LoginForm() {
  // Comparación directa (no IS_DEMO) para que el build real descarte las credenciales de la demo.
  const demo = process.env.NEXT_PUBLIC_DEMO === "1";
  const [email, setEmail] = useState(demo ? DEMO_LOGIN.email : "");
  const [password, setPassword] = useState(demo ? DEMO_LOGIN.password : "");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { error } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    if (error) setError(toUserMessage(error));
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-cream px-5">
      <form onSubmit={onSubmit} className="w-full max-w-sm rounded-brand bg-paper p-8 shadow-[var(--shadow-brand)] ring-1 ring-line">
        <LogoFull className="mx-auto mb-4 h-auto w-28 rounded-xl" priority />
        <h1 className="text-center text-3xl">Panel del Rincón</h1>
        <p className="mt-2 text-center text-sm text-muted">Ingresá con tu usuario de administración.</p>
        {IS_DEMO && (
          <p className="mt-4 rounded-xl bg-blush-soft px-4 py-3 text-center text-sm text-plum">
            Demo: los datos ya están cargados. Tocá <strong>Ingresar</strong>.
          </p>
        )}
        <div className="mt-6 flex flex-col gap-4">
          <Field label="Email">
            {(id) => (
              <Input id={id} type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
            )}
          </Field>
          <Field label="Contraseña">
            {(id) => (
              <Input
                id={id}
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}
          </Field>
          {error && (
            <p role="alert" className="text-sm font-medium text-alerta">
              {error}
            </p>
          )}
          <Button type="submit" loading={loading} className="mt-2">
            Ingresar
          </Button>
          <Link href="/" className="text-center text-sm text-muted hover:text-ink">
            ← Volver a la tienda
          </Link>
        </div>
      </form>
    </div>
  );
}

function Centered({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-cream px-5">
      <div className="max-w-md text-center">
        <p className="font-display text-2xl font-bold">{title}</p>
        <div className="mt-3 flex flex-col items-center text-muted">{children}</div>
      </div>
    </div>
  );
}

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <h1 className="text-4xl font-bold">{title}</h1>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}
