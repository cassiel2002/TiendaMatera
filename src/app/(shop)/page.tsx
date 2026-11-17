import { Suspense } from "react";
import { Catalog } from "@/components/shop/catalog";

// /productos muestra directamente la tienda (la web del local sigue en rinconmate.com.ar)
export default function ShopHome() {
  return (
    // useSearchParams necesita Suspense en un export estático
    <Suspense>
      <Catalog />
    </Suspense>
  );
}
