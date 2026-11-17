import { CartDrawer } from "@/components/shop/cart-drawer";
import { DemoBanner } from "@/components/shop/demo-banner";
import { Footer } from "@/components/shop/footer";
import { Header } from "@/components/shop/header";
import { SmoothScroll } from "@/components/shop/smooth-scroll";

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <SmoothScroll>
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-plum focus:px-4 focus:py-2 focus:text-paper"
      >
        Ir al contenido
      </a>
      <DemoBanner />
      <Header />
      <main id="contenido" className="min-h-[60dvh]">
        {children}
      </main>
      <Footer />
      <CartDrawer />
    </SmoothScroll>
  );
}
