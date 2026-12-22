"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { compressImage, PRODUCT_IMAGES_BUCKET } from "./images";
import { getSupabase, isSupabaseConfigured } from "./supabase";
import type {
  AdminProduct,
  Category,
  DashboardStats,
  Order,
  OrderChannel,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ProductImage,
} from "./types";

// ---------------------------------------------------------------------
// Sesión y rol. La UI sólo esconde pantallas: quien protege los datos
// son las políticas RLS y las funciones de la base.
// ---------------------------------------------------------------------
export function useSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured());

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = getSupabase();
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  return { session, loading };
}

export function useIsAdmin(userId: string | undefined) {
  return useQuery({
    queryKey: ["admin", "is-admin", userId],
    enabled: Boolean(userId),
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await getSupabase().from("admins").select("user_id").eq("user_id", userId!).maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
  });
}

// ---------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------
export function useDashboard(from: Date, to: Date) {
  return useQuery({
    queryKey: ["admin", "dashboard", from.toISOString(), to.toISOString()],
    queryFn: async () => {
      const { data, error } = await getSupabase().rpc("admin_dashboard", {
        p_from: from.toISOString(),
        p_to: to.toISOString(),
      });
      if (error) throw error;
      return data as DashboardStats;
    },
  });
}

// ---------------------------------------------------------------------
// Pedidos y ventas
// ---------------------------------------------------------------------
const ORDER_FIELDS =
  "id, order_number, code, status, channel, customer_name, customer_phone, delivery_method, delivery_address, notes, payment_method, payment_status, payment_provider, payment_reference, subtotal, discount, total, stock_applied, created_at, confirmed_at, completed_at, cancelled_at, order_items(id, product_id, product_name, unit_price, unit_cost, quantity, line_total)";

export const ORDERS_PAGE_SIZE = 30;

export function useOrders(status: OrderStatus | "all", page: number) {
  return useQuery({
    queryKey: ["admin", "orders", status, page],
    placeholderData: (prev) => prev,
    queryFn: async () => {
      let q = getSupabase()
        .from("orders")
        .select(ORDER_FIELDS, { count: "exact" })
        .order("created_at", { ascending: false })
        .range(page * ORDERS_PAGE_SIZE, page * ORDERS_PAGE_SIZE + ORDERS_PAGE_SIZE - 1);
      if (status !== "all") q = q.eq("status", status);
      const { data, error, count } = await q;
      if (error) throw error;
      return { orders: (data ?? []) as Order[], count: count ?? 0 };
    },
  });
}

function useInvalidateAdmin() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ["admin"] });
    void qc.invalidateQueries({ queryKey: ["catalog"] });
  };
}

export function useSetOrderStatus() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: OrderStatus }) => {
      const { error } = await getSupabase().rpc("set_order_status", { p_order_id: id, p_status: status });
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

export function useUpdateOrderPayment() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async ({
      id,
      payment_status,
      payment_method,
    }: {
      id: string;
      payment_status: PaymentStatus;
      payment_method?: PaymentMethod | null;
    }) => {
      const patch: Record<string, unknown> = { payment_status };
      if (payment_method !== undefined) patch.payment_method = payment_method;
      const { error } = await getSupabase().from("orders").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

export function useDeleteOrder() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async (orderId: string) => {
      const { error } = await getSupabase().rpc("delete_order", { p_order_id: orderId });
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

export interface SaleInput {
  items: { product_id: string; quantity: number; unit_price: number }[];
  channel: Exclude<OrderChannel, "web">;
  payment_method: PaymentMethod | null;
  paid: boolean;
  discount: number;
  customer_name: string;
  customer_phone: string;
  notes: string;
}

export function useRegisterSale() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async (sale: SaleInput) => {
      const { items, ...rest } = sale;
      const { data, error } = await getSupabase().rpc("register_sale", { p_items: items, p_sale: rest });
      if (error) throw error;
      return data as { id: string; code: string; total: number };
    },
    onSettled: invalidate,
  });
}

// ---------------------------------------------------------------------
// Productos
// ---------------------------------------------------------------------
const ADMIN_PRODUCT_FIELDS =
  "id, category_id, name, slug, description, price, compare_at_price, stock, sku, is_active, is_featured, position, created_at, updated_at, product_images(id, product_id, path, alt, position), product_costs(unit_cost)";

export function useAdminProducts() {
  return useQuery({
    queryKey: ["admin", "products"],
    queryFn: async () => {
      const { data, error } = await getSupabase()
        .from("products")
        .select(ADMIN_PRODUCT_FIELDS)
        .order("position")
        .order("created_at", { ascending: false })
        .limit(1000);
      if (error) throw error;
      return (data ?? []).map((p) => ({
        ...p,
        product_images: [...(p.product_images ?? [])].sort((a, b) => a.position - b.position),
      })) as unknown as AdminProduct[];
    },
  });
}

export function useAdminProduct(id: string | null) {
  return useQuery({
    queryKey: ["admin", "product", id],
    enabled: Boolean(id),
    queryFn: async () => {
      const { data, error } = await getSupabase().from("products").select(ADMIN_PRODUCT_FIELDS).eq("id", id!).single();
      if (error) throw error;
      return {
        ...data,
        product_images: [...(data.product_images ?? [])].sort((a, b) => a.position - b.position),
      } as unknown as AdminProduct;
    },
  });
}

export interface ProductInput {
  category_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  compare_at_price: number | null;
  stock: number;
  sku: string | null;
  is_active: boolean;
  is_featured: boolean;
  position: number;
  unit_cost: number | null;
}

export function useSaveProduct() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async ({ id, input }: { id: string | null; input: ProductInput }) => {
      const supabase = getSupabase();
      const { unit_cost, ...product } = input;
      const res = id
        ? await supabase.from("products").update(product).eq("id", id).select("id").single()
        : await supabase.from("products").insert(product).select("id").single();
      if (res.error) throw res.error;
      const productId = res.data.id as string;

      const costRes =
        unit_cost === null
          ? await supabase.from("product_costs").delete().eq("product_id", productId)
          : await supabase.from("product_costs").upsert({ product_id: productId, unit_cost });
      if (costRes.error) throw costRes.error;
      return productId;
    },
    onSettled: invalidate,
  });
}

export function useToggleProduct() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<Pick<AdminProduct, "is_active" | "is_featured" | "stock">> }) => {
      const { error } = await getSupabase().from("products").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

export function useDeleteProduct() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async (product: Pick<AdminProduct, "id" | "product_images">) => {
      const supabase = getSupabase();
      const paths = product.product_images.map((i) => i.path);
      const { error } = await supabase.from("products").delete().eq("id", product.id);
      if (error) throw error;
      // Las filas de imágenes se borran en cascada; los archivos los borramos acá.
      if (paths.length) await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove(paths);
    },
    onSettled: invalidate,
  });
}

// ---------------------------------------------------------------------
// Imágenes
// ---------------------------------------------------------------------
export function useUploadImages(productId: string) {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async ({ files, startPosition, alt }: { files: File[]; startPosition: number; alt: string }) => {
      const supabase = getSupabase();
      const failures: string[] = [];
      let position = startPosition;
      for (const file of files) {
        try {
          const { blob, extension } = await compressImage(file);
          const path = `products/${productId}/${crypto.randomUUID()}.${extension}`;
          const up = await supabase.storage.from(PRODUCT_IMAGES_BUCKET).upload(path, blob, {
            contentType: blob.type,
            cacheControl: "31536000",
            upsert: false,
          });
          if (up.error) throw up.error;
          const row = await supabase.from("product_images").insert({ product_id: productId, path, alt: alt || null, position });
          if (row.error) {
            await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove([path]);
            throw row.error;
          }
          position += 1;
        } catch (err) {
          failures.push(`${file.name}: ${err instanceof Error ? err.message : "error al subir"}`);
        }
      }
      if (failures.length) throw new Error(failures.join(" | "));
    },
    onSettled: invalidate,
  });
}

export function useDeleteImage() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async (image: ProductImage) => {
      const supabase = getSupabase();
      const { error } = await supabase.from("product_images").delete().eq("id", image.id);
      if (error) throw error;
      await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove([image.path]);
    },
    onSettled: invalidate,
  });
}

export function useReorderImages() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async (images: ProductImage[]) => {
      const supabase = getSupabase();
      const results = await Promise.all(
        images.map((img, position) => supabase.from("product_images").update({ position }).eq("id", img.id)),
      );
      const failed = results.find((r) => r.error);
      if (failed?.error) throw failed.error;
    },
    onSettled: invalidate,
  });
}

// ---------------------------------------------------------------------
// Categorías
// ---------------------------------------------------------------------
export function useAdminCategories() {
  return useQuery({
    queryKey: ["admin", "categories"],
    queryFn: async () => {
      const { data, error } = await getSupabase()
        .from("categories")
        .select("id, name, slug, description, position, is_active")
        .order("position")
        .order("name");
      if (error) throw error;
      return (data ?? []) as Category[];
    },
  });
}

export function useSaveCategory() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async ({ id, input }: { id: string | null; input: Omit<Category, "id"> }) => {
      const supabase = getSupabase();
      const { error } = id
        ? await supabase.from("categories").update(input).eq("id", id)
        : await supabase.from("categories").insert(input);
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

export function useDeleteCategory() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await getSupabase().from("categories").delete().eq("id", id);
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}
