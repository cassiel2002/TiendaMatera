import type { Metadata } from "next";
import { Checkout } from "@/components/shop/checkout";

export const metadata: Metadata = { title: "Tu pedido", robots: { index: false } };

export default function CartPage() {
  return <Checkout />;
}
