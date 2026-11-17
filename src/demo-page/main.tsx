/**
 * Demo de una sola página (npm run build:demo-page): la misma tienda y el mismo
 * panel, con navegación por #hash y datos de prueba en memoria. Sirve para
 * mostrarla en lugares donde no se puede subir un sitio de varias páginas.
 */
import { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { AdminGate } from "@/components/admin/admin-gate";
import { Categories } from "@/components/admin/categories";
import { Dashboard } from "@/components/admin/dashboard";
import { Orders } from "@/components/admin/orders";
import { ProductEditor } from "@/components/admin/product-editor";
import { Products } from "@/components/admin/products";
import { RegisterSale } from "@/components/admin/register-sale";
import { Providers } from "@/components/providers";
import { CartDrawer } from "@/components/shop/cart-drawer";
import { Catalog } from "@/components/shop/catalog";
import { Checkout } from "@/components/shop/checkout";
import { DemoBanner } from "@/components/shop/demo-banner";
import { Footer } from "@/components/shop/footer";
import { Header } from "@/components/shop/header";
import { Hero } from "@/components/shop/hero";
import { ProductDetail } from "@/components/shop/product-detail";
import { SmoothScroll } from "@/components/shop/smooth-scroll";
import { hashToLocation, useHash } from "./router";
import { demoImages } from "./images";

// Fotos de ejemplo embebidas en la página
const store = globalThis as { __rdmDemoImages?: Map<string, string> };
store.__rdmDemoImages ??= new Map();
for (const [path, url] of Object.entries(demoImages)) store.__rdmDemoImages.set(path, url);

function ShopView({ pathname, anchor }: { pathname: string; anchor: string | null }) {
  useEffect(() => {
    if (anchor) document.getElementById(anchor)?.scrollIntoView({ behavior: "smooth" });
  }, [anchor]);
  return (
    <SmoothScroll>
      <DemoBanner />
      <Header />
      <main id="contenido" className="min-h-[60dvh]">
        {pathname === "/producto/" ? (
          <ProductDetail />
        ) : pathname === "/carrito/" ? (
          <Checkout />
        ) : (
          <>
            <Hero />
            <Catalog />
          </>
        )}
      </main>
      <Footer />
      <CartDrawer />
    </SmoothScroll>
  );
}

function AdminView({ pathname }: { pathname: string }) {
  const page =
    pathname === "/admin/pedidos/" ? <Orders /> :
    pathname === "/admin/registrar-venta/" ? <RegisterSale /> :
    pathname === "/admin/productos/" ? <Products /> :
    pathname === "/admin/productos/editar/" ? <ProductEditor /> :
    pathname === "/admin/categorias/" ? <Categories /> :
    <Dashboard />;
  return <AdminGate>{page}</AdminGate>;
}

function App() {
  const { pathname, anchor } = hashToLocation(useHash());
  return (
    <Providers>
      {pathname.startsWith("/admin") ? <AdminView pathname={pathname} /> : <ShopView pathname={pathname} anchor={anchor} />}
    </Providers>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
