import { Suspense } from "react";
import { ProductEditor } from "@/components/admin/product-editor";

export default function Page() {
  return (
    <Suspense>
      <ProductEditor />
    </Suspense>
  );
}
