"use client";

import { useQuery } from "@tanstack/react-query";
import { getSupabase } from "./supabase";
import type { Category, Product } from "./types";

// Columnas públicas explícitas: nunca `select('*')` en la tienda.
const PRODUCT_FIELDS =
  "id, category_id, name, slug, description, price, compare_at_price, stock, is_featured, position, product_images(id, path, alt, position)";

function sortImages<T extends { product_images: { position: number }[] }>(p: T): T {
  return { ...p, product_images: [...(p.product_images ?? [])].sort((a, b) => a.position - b.position) };
}

export async function fetchCategories(): Promise<Category[]> {
  const { data, error } = await getSupabase()
    .from("categories")
    .select("id, name, slug, description, position, is_active")
    .eq("is_active", true)
    .order("position")
    .order("name");
  if (error) throw error;
  return data ?? [];
}

export async function fetchProducts(): Promise<Product[]> {
  const { data, error } = await getSupabase()
    .from("products")
    .select(PRODUCT_FIELDS)
    .eq("is_active", true)
    .order("position")
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw error;
  return (data ?? []).map(sortImages) as Product[];
}

export async function fetchProductBySlug(slug: string): Promise<Product | null> {
  const { data, error } = await getSupabase()
    .from("products")
    .select(PRODUCT_FIELDS)
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();
  if (error) throw error;
  return data ? (sortImages(data) as Product) : null;
}

export function useCategories() {
  return useQuery({ queryKey: ["catalog", "categories"], queryFn: fetchCategories });
}

/**
 * Productos visibles: activos y cuya categoría también está activa
 * (si la categoría está oculta, el visitante no la recibe).
 */
export function useCatalog() {
  const categories = useCategories();
  const products = useQuery({ queryKey: ["catalog", "products"], queryFn: fetchProducts });

  const visibleCategoryIds = new Set((categories.data ?? []).map((c) => c.id));
  const visibleProducts = categories.data
    ? (products.data ?? []).filter((p) => !p.category_id || visibleCategoryIds.has(p.category_id))
    : (products.data ?? []);

  return {
    categories: categories.data ?? [],
    products: visibleProducts,
    isLoading: categories.isLoading || products.isLoading,
    error: categories.error ?? products.error,
    refetch: () => Promise.all([categories.refetch(), products.refetch()]),
  };
}

export function useProduct(slug: string | null) {
  return useQuery({
    queryKey: ["catalog", "product", slug],
    queryFn: () => fetchProductBySlug(slug!),
    enabled: Boolean(slug),
  });
}
