import { Suspense } from "react";
import { Catalog } from "@/components/shop/catalog";
import { Hero } from "@/components/shop/hero";

export default function ShopHome() {
  return (
    <>
      <Hero />
      {/* useSearchParams necesita Suspense en un export estático */}
      <Suspense>
        <Catalog />
      </Suspense>
    </>
  );
}
