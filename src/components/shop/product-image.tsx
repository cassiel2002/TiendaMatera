import Image from "next/image";
import { productImageUrl } from "@/lib/images";
import { cn } from "@/components/ui/primitives";

/** Foto de producto, o un mate dibujado si todavía no tiene foto. */
export function ProductImage({
  path,
  alt,
  sizes,
  priority,
  className,
}: {
  path: string | null | undefined;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  const src = productImageUrl(path);
  if (!src) {
    return (
      <div className={cn("grid size-full place-items-center bg-arcilla-claro text-arcilla", className)}>
        <MateMark className="w-1/3" />
        <span className="sr-only">{alt} (sin foto)</span>
      </div>
    );
  }
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      className={cn("object-cover", className)}
    />
  );
}

export function MateMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 80" fill="none" aria-hidden className={className}>
      <path
        d="M41 4 L33 34"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M14 30c0-3 4-5 18-5s18 2 18 5c0 4 6 10 6 22 0 15-11 24-24 24S8 67 8 52c0-12 6-18 6-22Z"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
