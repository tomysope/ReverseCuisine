import { PRICES } from "@/data/prices";
import { ingredientLabel } from "@/lib/ingredients";
import { formatAmount } from "@/lib/text";
import type { ShoppingLine } from "./planner";

export const packLabel = (line: ShoppingLine) =>
  `${line.packs > 1 ? `${line.packs} × ` : ""}${PRICES[line.key]!.packLabel}`;

export function amountLabel(line: ShoppingLine) {
  if (PRICES[line.key]!.unit === "piece")
    return `${formatAmount(line.amount)} ${line.amount > 1 ? "pièces" : "pièce"}`;
  return line.amount >= 1000
    ? `${formatAmount(line.amount / 1000)} kg`
    : `${Math.round(line.amount)} g`;
}

/** Lignes du menu -> articles pour la liste de courses (hors ce qui est déjà au frigo). */
export function toShoppingItems(lines: ShoppingLine[]) {
  return lines
    .filter((l) => l.status !== "owned")
    .map((l) => ({
      name: ingredientLabel(l.key),
      qty: l.status === "buy" ? packLabel(l) : "placard, vérifier",
    }));
}
