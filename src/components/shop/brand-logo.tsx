import Image from "next/image";
import logo from "@/assets/logo.webp";
import logoIcon from "@/assets/logo-icon.webp";
import { cn } from "@/components/ui/primitives";

/** Mate del logo, recortado en círculo (igual que en el header de rinconmate.com.ar). */
export function LogoIcon({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <Image
      src={logoIcon}
      alt=""
      width={size}
      height={size}
      className={cn("rounded-full bg-blush-soft object-cover", className)}
      priority
    />
  );
}

/** Logo completo "El Rincón del Mate". */
export function LogoFull({ className, priority }: { className?: string; priority?: boolean }) {
  return (
    <Image
      src={logo}
      alt="El Rincón del Mate"
      className={className}
      sizes="(min-width: 768px) 320px, 220px"
      priority={priority}
    />
  );
}
