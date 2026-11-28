/**
 * Recettes Marmiton récupérées en local par `npm run scrape:marmiton`.
 *
 * Les fichiers de scripts/marmiton/output/ ne sont pas versionnés (pas de republication du contenu
 * de Marmiton) : ce glob les inclut au build s'ils existent, et vaut {} sinon (CI, clone neuf).
 */
import { importMarmiton, type MarmitonFile } from "@/features/recipes/marmitonImport";

const files = import.meta.glob<MarmitonFile>("/scripts/marmiton/output/*.json", {
  eager: true,
  import: "default",
});

export const MARMITON_RECIPES = importMarmiton(Object.values(files));
