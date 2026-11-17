import type { DeliveryMethod, OrderChannel, OrderStatus, PaymentMethod, PaymentStatus } from "./types";

// Las variables NEXT_PUBLIC_* se incrustan en el build: hay que leerlas con
// acceso directo (process.env.NOMBRE) para que Next las reemplace.
export const siteConfig = {
  name: "El Rincón del Mate",
  shopName: "Tienda matera",
  siteUrl: (process.env.NEXT_PUBLIC_SITE_URL ?? "https://rinconmate.com.ar").replace(/\/$/, ""),
  basePath: process.env.NEXT_PUBLIC_BASE_PATH ?? "/productos",
  whatsappNumber: (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "").replace(/\D/g, ""),
  instagram: process.env.NEXT_PUBLIC_INSTAGRAM ?? "",
  address: "Av. Carlos Álvarez, Villa Sanagasta, La Rioja",
  hours: "Fines de semana desde las 16 h",
} as const;

export const deliveryOptions: { value: DeliveryMethod; label: string; detail: string }[] = [
  {
    value: "pickup_local",
    label: "Retiro en el Rincón",
    detail: `${siteConfig.address}. ${siteConfig.hours}.`,
  },
  {
    value: "pickup_capital",
    label: "Retiro en La Rioja capital",
    detail: "Coordinamos el punto y el horario por WhatsApp.",
  },
  {
    value: "delivery",
    label: "Envío",
    detail: "Dentro de la provincia. El costo lo coordinamos por WhatsApp.",
  },
];

// Medios aceptados en pedidos web (la base valida lo mismo).
export const webPaymentOptions: { value: PaymentMethod; label: string }[] = [
  { value: "efectivo", label: "Efectivo" },
  { value: "transferencia", label: "Transferencia" },
];

export const paymentLabels: Record<PaymentMethod, string> = {
  efectivo: "Efectivo",
  transferencia: "Transferencia",
  mercadopago: "Mercado Pago",
  tarjeta: "Tarjeta",
  otro: "Otro",
};

export const deliveryLabels: Record<DeliveryMethod, string> = Object.fromEntries(
  deliveryOptions.map((o) => [o.value, o.label]),
) as Record<DeliveryMethod, string>;

export const channelLabels: Record<OrderChannel, string> = {
  web: "Web",
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  local: "En el local",
  other: "Otro",
};

export const statusLabels: Record<OrderStatus, string> = {
  pending: "Pendiente",
  confirmed: "Confirmado",
  completed: "Entregado",
  cancelled: "Cancelado",
};

export const paymentStatusLabels: Record<PaymentStatus, string> = {
  unpaid: "Sin pagar",
  paid: "Pagado",
  refunded: "Devuelto",
};

export const LOW_STOCK_THRESHOLD = 3;
