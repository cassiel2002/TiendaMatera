import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductDetail } from "@/components/shop/product-detail";

// La página es una sola y lee el producto de ?p=slug: así un producto nuevo
// cargado desde el panel aparece sin tener que volver a generar el sitio.
export const metadata: Metadata = { title: "Producto" };

export default function ProductPage() {
  return (
    <Suspense>
      <ProductDetail />
    </Suspense>
  );
}
