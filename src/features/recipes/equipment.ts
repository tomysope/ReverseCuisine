import type { Recipe } from "@/types";

export type Equipment = "oven" | "microwave" | "stovetop";

/** Appareils de cuisson que l'utilisateur possède. */
export type OwnedEquipment = Record<Equipment, boolean>;

export const ALL_EQUIPMENT: OwnedEquipment = { oven: true, microwave: true, stovetop: true };

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  oven: "Four",
  microwave: "Micro-ondes",
  stovetop: "Plaques de cuisson",
};

/** Minuscules, sans accents (les mots restent entiers, contrairement à `normalize`). */
const simplify = (s: string) =>
  s.toLowerCase().replace(/œ/g, "oe").normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Mots-clés repérés dans les étapes (français et anglais pour TheMealDB). */
const STEP_PATTERNS: Record<Equipment, RegExp> = {
  microwave: /micro[- ]?ondes?|microwave/,
  oven: new RegExp(
    [
      "\\bfours?\\b",
      "enfourn",
      "prechauff",
      "gratin",
      "\\bth\\.? ?\\d",
      "\\d ?°",
      "\\boven",
      "\\bbak(e|ed|ing)\\b",
      "\\broast",
      "preheat",
      "\\bbroil",
    ].join("|"),
  ),
  stovetop: new RegExp(
    [
      "poele",
      "casserole",
      "sauteuse",
      "faitout",
      "marmite",
      "\\bwok",
      "\\bfeu\\b",
      "ebullition",
      "bouillante",
      "\\bbouill(ir|ie)",
      "mijot",
      "faire (revenir|sauter|rissoler|frire|suer|tomber)",
      "\\bdorer (a la poele|au beurre)|faire dorer|les dorer au",
      "laisser carameliser",
      "rissol",
      "\\bsaisi",
      "\\bfrire\\b",
      "bain[- ]marie",
      "\\bfrying pan",
      "\\bskillet",
      "saucepan",
      "\\bpan\\b",
      "\\bpot\\b",
      "\\bboil",
      "simmer",
      "\\bfry",
      "\\bsaute",
      "stir[- ]fry",
      "(medium|high|low) heat",
    ].join("|"),
  ),
};

/** Faire fondre ou réchauffer : au micro-ondes comme sur le feu. */
const MELT = /fondre|rechauff|\bmelt|reheat/;
/** Cuisson sans appareil précisé : sur le feu, faute de mieux. */
const COOK = /\bcuire(?! dans un gaufrier)|\bcuisson|\bcook/;

/** Recettes sans étapes (Marmiton) : on se fie au nom du plat. */
const NAME_PATTERNS: Record<Equipment, RegExp> = {
  microwave: STEP_PATTERNS.microwave,
  oven: /\bau four\b|gratin|tartiflette|quiche|\btartes?\b|gateau|cake|clafoutis|crumble|cookie|madeleine|financier|fondant|brownie|muffin|lasagne|pizza|papillote|\brotie?s?\b|parmentier|feuillete|\bbuche|croustillant/,
  stovetop:
    /poelee?s?|saute|cotes? de porc|poulet|steak|carottes|\bwok|blanquette|ragout|ratatouille|risotto|puree|\bpates\b|\briz\b|bolognaise|carbonara|\bsauce|crepe|soupe|veloute|curry|chili|omelette|cassoulet|dahl|lentilles/,
};

/**
 * Besoins en équipement d'une recette. Chaque besoin est une liste d'alternatives :
 * « cuire à 200 °C ou à la poêle » donne [four, plaques].
 * Heuristique sur le texte des étapes (ou le nom du plat quand il n'y en a pas).
 */
export function equipmentNeeds(recipe: Recipe): Equipment[][] {
  const needs: Equipment[][] = [];
  const add = (found: Equipment[], text: string) => {
    // « à 200 °C ou à la poêle » : l'un ou l'autre suffit
    if (found.length > 1 && /\b(ou|or)\b/.test(text)) {
      needs.push(found);
    } else for (const e of found) needs.push([e]);
  };
  const detect = (text: string, patterns: Record<Equipment, RegExp>) =>
    (Object.keys(patterns) as Equipment[]).filter((e) => patterns[e].test(text));

  for (const step of recipe.steps) {
    let text = simplify(step).replace(/hors du feu/g, "");
    // Un bain-marie à 180 °C se fait au four.
    if (STEP_PATTERNS.oven.test(text)) text = text.replace(/bain[- ]marie/g, "");
    const found = detect(text, STEP_PATTERNS);
    if (!found.length && MELT.test(text)) needs.push(["microwave", "stovetop"]);
    else add(found, text);
  }
  if (!needs.length && recipe.steps.some((s) => COOK.test(simplify(s)))) needs.push(["stovetop"]);
  if (!recipe.steps.length) {
    const name = simplify(recipe.name);
    add(detect(name, NAME_PATTERNS), name);
  }
  return needs;
}

const cache = new WeakMap<Recipe, Equipment[][]>();

/** La recette est-elle faisable avec l'équipement possédé ? */
export function canCook(recipe: Recipe, owned: OwnedEquipment): boolean {
  if (owned.oven && owned.microwave && owned.stovetop) return true;
  let needs = cache.get(recipe);
  if (!needs) cache.set(recipe, (needs = equipmentNeeds(recipe)));
  return needs.every((alternatives) => alternatives.some((e) => owned[e]));
}
