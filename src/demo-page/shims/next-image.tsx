import type { CSSProperties, ImgHTMLAttributes } from "react";

type Src = string | { src: string; width?: number; height?: number };
type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src: Src;
  fill?: boolean;
  priority?: boolean;
  sizes?: string;
};

/** Reemplazo de next/image para la demo: un <img> común. */
export default function Image({ src, fill, priority, style, width, height, ...rest }: Props) {
  const url = typeof src === "string" ? src : src.src;
  const w = width ?? (typeof src === "object" ? src.width : undefined);
  const h = height ?? (typeof src === "object" ? src.height : undefined);
  const fillStyle: CSSProperties = fill ? { position: "absolute", inset: 0, width: "100%", height: "100%" } : {};
  return (
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    <img
      src={url}
      width={fill ? undefined : w}
      height={fill ? undefined : h}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      style={{ ...fillStyle, ...style }}
      {...rest}
    />
  );
}
