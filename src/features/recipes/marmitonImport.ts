/**
 * Conversion des recettes récupérées sur Marmiton (scripts/marmiton) vers le format de l'appli.
 *
 * Les lignes d'ingrédients Marmiton sont du texte libre (« 2 cuillères à soupe d'huile d'olive »,
 * « jambon (4 tranches) »…) : on en extrait une quantité normalisée (« 2 c. à s. ») et l'ingrédient
 * reconnu, pour que le frigo, les prix et la liste de courses fonctionnent comme pour les autres recettes.
 */
import { BASICS } from "@/data/ingredients";
import { resolveIngredient } from "@/lib/ingredients";
import { normalize } from "@/lib/text";
import type { Recipe, RecipeCategory, RecipeIngredient } from "@/types";

/** Forme d'un fichier produit par `npm run scrape:marmiton`. */
export interface MarmitonFile {
  term: string;
  recipes: {
    id: string;
    name: string;
    url: string;
    category?: string;
    servings?: number;
    totalMinutes?: number;
    ingredients: string[];
  }[];
}

const NUMBER = String.raw`(1 demie?|demie?|\d+\/\d+|\d+(?:[.,]\d+)?|une?)`; // « 1 demi » avant « 1 »
/** Unités Marmiton -> unités de l'appli (celles que comprend le calcul des quantités). */
const UNITS: [RegExp, string][] = [
  [/^(?:grosses?\s+|petites?\s+)?cuill[eè]res?\s+(?:à|a|de)\s+soupe/i, "c. à s."],
  [/^(?:petites?\s+)?cuill[eè]res?\s+(?:à|a|de)\s+caf[eé]/i, "c. à c."],
  [/^cuill[eè]res?/i, "c. à s."],
  [/^(kg|g|ml|cl|l)\b\.?/i, "$1"],
  [/^(?:petites?\s+|grandes?\s+)?bo[iî]tes?/i, "boîte"],
  [/^(?:petits?\s+)?verres?/i, "verre"],
  [
    /^(pincées?|gousses?|tranches?|pots?|sachets?|paquets?|tasses?|briques?|briquettes?|cubes?|tablettes?|noisettes?|feuilles?|branches?|bouquets?|morceaux?|filets?)\b/i,
    "$1",
  ],
];

/** Assaisonnements non reconnus : facultatifs (on ne bloque pas une recette pour une feuille de laurier). */
const SEASONING =
  /[ée]pice|laurier|aneth|thym|garni|herbe|persil|ciboulette|basilic|muscade|paprika|piment|vanill|cannelle|curry|selon (le|votre) go[uû]t|facultatif/i;

export interface ParsedLine {
  qty: string;
  name: string;
  optional: boolean;
}

/** « 2 cuillères à soupe d'huile d'olive » -> { qty: "2 c. à s.", name: "huile d'olive" }. */
export function parseIngredientLine(line: string): ParsedLine {
  let text = line
    .replace(/^[-–•\s]+/, "")
    .replace(/\s+/g, " ")
    .trim();
  const optional = /facultatif|selon (le|votre) go[uû]t/i.test(text);

  // Quantité entre parenthèses : « jambon (4 tranches) », « crème liquide (20 cl) »
  const inParens = text.match(/^([^(]+)\((\d[^)]*)\)\s*$/);
  if (inParens) text = `${inParens[2]!.trim()} ${inParens[1]!.trim()}`;

  let qty = "";
  const num = text.match(new RegExp(`^${NUMBER}\\s*`, "i"));
  if (num) {
    const raw = num[1]!.toLowerCase();
    const value = raw.includes("demi")
      ? "1/2"
      : raw === "un" || raw === "une"
        ? "1"
        : raw.replace(",", ".");
    text = text.slice(num[0].length);
    let unit = "";
    for (const [re, replacement] of UNITS) {
      const m = text.match(re);
      if (m) {
        unit = m[0].replace(re, replacement).toLowerCase();
        text = text.slice(m[0].length).trim();
        break;
      }
    }
    // Grand nombre sans unité (« 100 lait ») : ce sont des grammes / millilitres, pas des pièces.
    if (!unit && Number(value) >= 50) unit = "g";
    qty = unit ? `${value} ${unit}` : value;
  }

  const name = text
    .replace(/^(de |d'|d’|du |des )/i, "")
    .replace(/\([^)]*\)?/g, "") // précisions entre parenthèses, même mal fermées
    .replace(/[,;.!]+.*$/, "") // « herbes , ..) »
    .replace(/\s+/g, " ")
    .trim();
  return { qty, name, optional };
}

const BASIC_WORDS: [RegExp, keyof typeof BASICS][] = [
  [/^sel\b/, "sel"],
  [/^poivre\b/, "poivre"],
  [/^huile\b/, "huile"],
  [/^eau\b/, "eau"],
];

/** Faux amis : ressemblent à un ingrédient connu mais n'en sont pas (« germes de soja » ≠ sauce soja). */
const FALSE_FRIENDS = ["germe de soja", "patate douce"];

/**
 * Nom principal d'un ingrédient, avant ses compléments : « thon à l'huile d'olive » -> « thon »,
 * « côtes de porc ou de veau » -> « côtes de porc ». Évite que « olive » l'emporte sur « thon ».
 */
export const headNoun = (name: string) =>
  name.split(/\s+(?:à|a|aux|au|ou|en|pour|type)\s+/i)[0]!.trim();

/** Ligne Marmiton -> ingrédient de recette (clé connue, ou « ?nom » si non reconnu). */
export function toRecipeIngredient(line: string): RecipeIngredient {
  const parsed = parseIngredientLine(line);
  const { qty, optional } = parsed;
  const name = headNoun(parsed.name);
  const n = normalize(name);
  const basic = BASIC_WORDS.find(([re]) => re.test(n))?.[1];
  const falseFriend = FALSE_FRIENDS.some((f) => n.includes(f));
  const key = basic ?? (falseFriend ? null : resolveIngredient(name));
  if (key)
    return {
      key,
      qty: key === "bouillon" ? bouillonCubes(qty) : qty,
      ...(optional && { optional: true }),
      raw: line,
    };
  return {
    key: `?${name}`,
    qty,
    ...((optional || SEASONING.test(name)) && { optional: true }),
    raw: line,
  };
}

/** « 1 l » de bouillon -> « 2 cubes » (un cube pour 50 cl) : le bouillon est acheté en cubes. */
function bouillonCubes(qty: string): string {
  const m = qty.match(/^([\d.]+) (l|cl|ml)$/);
  if (!m) return qty;
  const ml = Number(m[1]) * { l: 1000, cl: 10, ml: 1 }[m[2] as "l" | "cl" | "ml"];
  return `${Math.max(1, Math.round(ml / 500))} cubes`;
}

const CATEGORY: Record<string, RecipeCategory> = { Entrée: "starter", Dessert: "dessert" };

export function toRecipe(scraped: MarmitonFile["recipes"][number]): Recipe {
  return {
    id: `marmiton-${scraped.id}`,
    name: scraped.name,
    category: CATEGORY[scraped.category ?? ""] ?? "main",
    sourceCategory: scraped.category,
    minutes: scraped.totalMinutes,
    servings: scraped.servings,
    source: "marmiton",
    sourceUrl: scraped.url,
    ingredients: scraped.ingredients.map(toRecipeIngredient),
    steps: [], // la préparation reste sur Marmiton (lien dans la fiche)
  };
}

/** Recettes de plusieurs fichiers, sans doublon (une recette peut sortir pour deux termes). */
export function importMarmiton(files: MarmitonFile[]): Recipe[] {
  const byId = new Map<string, Recipe>();
  for (const file of files)
    for (const r of file.recipes) if (!byId.has(r.id)) byId.set(r.id, toRecipe(r));
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, "fr"));
}
