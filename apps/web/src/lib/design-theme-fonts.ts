import {
  Bricolage_Grotesque,
  Cormorant_Garamond,
  Fraunces,
  Fredoka,
  Inter,
  Jost,
  Space_Grotesk,
} from "next/font/google";

/**
 * Font families used by the storefront design themes.
 *
 * All theme fonts set `preload: false` so SSR responses under `/stores/[storeSlug]`
 * do not emit 7+ extra `Link: ... rel=preload; as="font"` HTTP headers (which,
 * combined with CSP and root font headers, exceed Nginx's default 4 KB
 * `proxy_buffer_size` and trigger 502 Bad Gateway on page refresh). Next.js still
 * emits the `@font-face` CSS rules and loads each active theme font on demand.
 */
const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-atelier-serif",
  display: "swap",
  preload: false,
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-ds-inter",
  display: "swap",
  preload: false,
});

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  variable: "--font-ds-cormorant",
  weight: ["400", "600"],
  display: "swap",
  preload: false,
});

const jost = Jost({
  subsets: ["latin"],
  variable: "--font-ds-jost",
  weight: ["400", "500"],
  display: "swap",
  preload: false,
});

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-ds-bricolage",
  display: "swap",
  preload: false,
});

const fredoka = Fredoka({
  subsets: ["latin"],
  variable: "--font-ds-fredoka",
  display: "swap",
  preload: false,
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-ds-space-grotesk",
  display: "swap",
  preload: false,
});

export const designThemeFontClassName = [
  fraunces.variable,
  inter.variable,
  cormorant.variable,
  jost.variable,
  bricolage.variable,
  fredoka.variable,
  spaceGrotesk.variable,
].join(" ");
