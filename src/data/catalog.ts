import { MARMITON_RECIPES } from "./marmiton";
import { RECIPES } from "./recipes";

/** Toutes les recettes disponibles hors ligne : intégrées + Marmiton (si récupérées). */
export const CATALOG = [...RECIPES, ...MARMITON_RECIPES];
