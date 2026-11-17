import bombilla from "../../demo-assets/bombilla.webp";
import cuna from "../../demo-assets/cuna.webp";
import despolvillador from "../../demo-assets/despolvillador.webp";
import mateCiruela from "../../demo-assets/mate-ciruela.webp";
import mateTerracota from "../../demo-assets/mate-terracota.webp";
import mateVerde from "../../demo-assets/mate-verde.webp";

// En el build de la demo (esbuild) cada import es un data: URL.
const url = (x: unknown) => (typeof x === "string" ? x : (x as { src: string }).src);

export const demoImages: Record<string, string> = {
  "demo/bombilla.webp": url(bombilla),
  "demo/cuna.webp": url(cuna),
  "demo/despolvillador.webp": url(despolvillador),
  "demo/mate-ciruela.webp": url(mateCiruela),
  "demo/mate-terracota.webp": url(mateTerracota),
  "demo/mate-verde.webp": url(mateVerde),
};
