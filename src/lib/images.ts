import { getSupabaseUrl, IS_DEMO } from "./supabase";

export const PRODUCT_IMAGES_BUCKET = "product-images";
const MAX_INPUT_BYTES = 20 * 1024 * 1024;
const ACCEPTED_INPUT = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

export function productImageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (IS_DEMO) {
    const uploaded = (globalThis as { __rdmDemoImages?: Map<string, string> }).__rdmDemoImages;
    return uploaded?.get(path) ?? `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/${path}`;
  }
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  return `${getSupabaseUrl()}/storage/v1/object/public/${PRODUCT_IMAGES_BUCKET}/${encoded}`;
}

/**
 * Achica y convierte la foto en el navegador antes de subirla: las fotos del
 * celular pesan 3–8 MB y el plan gratis de Supabase tiene 1 GB de storage.
 * Resultado típico: 150–350 KB en WebP (o JPEG si el navegador no codifica WebP).
 */
export async function compressImage(
  file: File,
  { maxSide = 1600, quality = 0.82 }: { maxSide?: number; quality?: number } = {},
): Promise<{ blob: Blob; extension: "webp" | "jpg" }> {
  if (!ACCEPTED_INPUT.includes(file.type) && file.type !== "") {
    throw new Error("Formato no soportado. Usá JPG, PNG o WebP.");
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error("La imagen pesa más de 20 MB.");
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("No se pudo leer la imagen. Si es HEIC, exportala como JPG desde el celular.");
  }

  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Tu navegador no permite procesar imágenes.");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const toBlob = (type: string) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

  const webp = await toBlob("image/webp");
  if (webp && webp.type === "image/webp") return { blob: webp, extension: "webp" };

  // Safari viejo no codifica WebP y devuelve PNG: usamos JPEG.
  const jpeg = await toBlob("image/jpeg");
  if (!jpeg) throw new Error("No se pudo comprimir la imagen.");
  return { blob: jpeg, extension: "jpg" };
}
