/**
 * Normalise un texte saisi pour la comparaison : minuscules, sans accents ni ponctuation,
 * pluriels simples retirés. « Pommes de terre » -> « pomme de terre ».
 */
export function normalize(input: string): string {
  return input
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (w.length > 3 ? w.replace(/[sx]$/, "") : w))
    .join(" ");
}

/** Cherche l'alias le plus long contenu (mot entier) dans le texte. */
export function bestAliasMatch<T>(text: string, aliases: Map<string, T>): T | null {
  const u = normalize(text);
  if (!u) return null;
  if (aliases.has(u)) return aliases.get(u) ?? null;
  const padded = ` ${u} `;
  let best: T | null = null;
  let bestLen = 0;
  for (const [alias, value] of aliases) {
    if (alias.length > bestLen && padded.includes(` ${alias} `)) {
      best = value;
      bestLen = alias.length;
    }
  }
  return best;
}

export const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

const euroFmt = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
export const formatEuro = (n: number) => euroFmt.format(n);

/** Arrondi lisible pour une quantité de cuisine : entier au-delà de 10, sinon au demi. */
export function formatAmount(v: number): string {
  const r = v >= 10 ? Math.round(v) : Math.max(0.5, Math.round(v * 2) / 2);
  return r.toLocaleString("fr-FR");
}

export const uid = () => Math.random().toString(36).slice(2, 10);
