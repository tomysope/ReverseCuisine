import { groupByAisle } from "@/lib/ingredients";
import type { ShoppingItem } from "@/types";

type Shareable = Pick<ShoppingItem, "name" | "qty">;

const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

/** Encode une liste dans une chaîne compacte pour l'URL : nom⇥quantité par ligne, en base64url. */
export function encodeList(items: readonly Shareable[]): string {
  const text = items.map((i) => (i.qty ? `${i.name}\t${i.qty}` : i.name)).join("\n");
  return toBase64Url(new TextEncoder().encode(text));
}

export function decodeList(code: string): Shareable[] {
  const bin = atob(code.replace(/-/g, "+").replace(/_/g, "/"));
  const text = new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const [name = "", qty] = line.split("\t");
      return qty ? { name, qty } : { name };
    });
}

/** Version texte, rangée par rayon, pour SMS / WhatsApp / e-mail. */
export function listAsText(items: readonly Shareable[]): string {
  const blocks = groupByAisle(items, (i) => i.name).map(
    ({ aisle, items: rows }) =>
      `${aisle.name.toUpperCase()}\n` +
      rows.map((i) => `- ${i.name}${i.qty ? ` (${i.qty})` : ""}`).join("\n"),
  );
  return `Liste de courses\n\n${blocks.join("\n\n")}`;
}

/** Lien qui ouvre la liste à cocher sur un autre appareil. */
export function shareUrl(
  items: readonly Shareable[],
  location: Location = window.location,
): string {
  const base = `${location.origin}${location.pathname}`;
  return `${base}#/liste?l=${encodeList(items)}`;
}
