import { siteConfig } from "./config";
import { formatPrice } from "./format";
import type { DeliveryMethod, PaymentMethod } from "./types";

export interface WhatsAppOrder {
  code?: string;
  items: { name: string; quantity: number; line_total: number }[];
  total: number;
  customer: {
    name: string;
    delivery_method: DeliveryMethod;
    address?: string;
    payment_method?: PaymentMethod | "";
    notes?: string;
  };
}

export function buildOrderMessage(order: WhatsAppOrder): string {
  const lines: string[] = [];
  lines.push(`¡Hola! Quiero hacer este pedido en la tienda de ${siteConfig.name} 🧉`);
  if (order.code) lines.push(`Pedido: *${order.code}*`);
  lines.push("");
  for (const item of order.items) {
    lines.push(`• ${item.quantity} × ${item.name}: ${formatPrice(item.line_total)}`);
  }
  lines.push("");
  lines.push(`*Total: ${formatPrice(order.total)}*`);
  lines.push("");
  lines.push(`💳 _Efectivo/Transferencia: precio de lista_`);
  lines.push(`_Tarjeta: +10%_`);
  lines.push("");
  lines.push(`Nombre: ${order.customer.name}`);
  if (order.customer.notes) lines.push(`Nota: ${order.customer.notes}`);
  return lines.join("\n");
}

export function whatsappUrl(text: string, phone: string = siteConfig.whatsappNumber): string {
  const base = phone ? `https://wa.me/${phone.replace(/\D/g, "")}` : "https://wa.me/";
  return `${base}?text=${encodeURIComponent(text)}`;
}

/** Link para que el admin le escriba al cliente. Asume Argentina si falta el código de país. */
export function customerWhatsappUrl(phone: string): string {
  let digits = phone.replace(/\D/g, "");
  if (!digits.startsWith("54")) digits = `549${digits.replace(/^0/, "")}`;
  return `https://wa.me/${digits}`;
}
