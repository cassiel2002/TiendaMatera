// Tipos que reflejan supabase/migrations/0001_schema.sql.
// Si cambiás el esquema, actualizá esto (o generalos con `supabase gen types`).

export type OrderStatus = "pending" | "confirmed" | "completed" | "cancelled";
export type OrderChannel = "web" | "whatsapp" | "instagram" | "local" | "other";
export type PaymentStatus = "unpaid" | "paid" | "refunded";
export type DeliveryMethod = "pickup_local" | "pickup_capital" | "delivery";
export type PaymentMethod = "efectivo" | "transferencia" | "mercadopago" | "tarjeta" | "otro";

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  position: number;
  is_active: boolean;
}

export interface ProductImage {
  id: string;
  product_id?: string;
  path: string;
  alt: string | null;
  position: number;
}

export interface Product {
  id: string;
  category_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  compare_at_price: number | null;
  stock: number;
  is_featured: boolean;
  position: number;
  product_images: ProductImage[];
}

export interface AdminProduct extends Product {
  sku: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  product_costs: { unit_cost: number } | null;
}

export interface OrderItem {
  id: string;
  product_id: string | null;
  product_name: string;
  unit_price: number;
  unit_cost: number | null;
  quantity: number;
  line_total: number;
}

export interface Order {
  id: string;
  order_number: number;
  code: string;
  status: OrderStatus;
  channel: OrderChannel;
  customer_name: string | null;
  customer_phone: string | null;
  delivery_method: DeliveryMethod | null;
  delivery_address: string | null;
  notes: string | null;
  payment_method: PaymentMethod | null;
  payment_status: PaymentStatus;
  payment_provider: string | null;
  payment_reference: string | null;
  subtotal: number;
  discount: number;
  total: number;
  stock_applied: boolean;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  referrer_domain: string | null;
  created_at: string;
  confirmed_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  order_items: OrderItem[];
}

export interface CreateOrderResult {
  code: string;
  total: number;
  items: { name: string; quantity: number; unit_price: number; line_total: number }[];
}

export interface DashboardStats {
  revenue: number;
  orders: number;
  units: number;
  avg_ticket: number;
  cost: number;
  items_without_cost: number;
  pending_orders: number;
  by_day: { day: string; revenue: number; orders: number }[];
  by_channel: { channel: OrderChannel; revenue: number; orders: number }[];
  by_source: { source: string; revenue: number; orders: number }[];
  top_products: { name: string; units: number; revenue: number }[];
  low_stock: { id: string; name: string; stock: number }[];
}
