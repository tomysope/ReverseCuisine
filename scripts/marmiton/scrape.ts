/**
 * Récupère sur Marmiton les recettes dont le nom ou les tags contiennent un terme (par défaut « étudiant »),
 * avec leurs ingrédients.
 *
 *   npm run scrape:marmiton
 *   npm run scrape:marmiton -- --term "pas cher" --delay 3000
 *
 * Sources des URLs candidates, toutes deux autorisées par le robots.txt de Marmiton :
 * - la 1re page de résultats de recherche (la pagination de la recherche est interdite aux robots) ;
 * - les sitemaps de recettes, publiés pour les robots : on garde les URLs dont le nom contient le terme.
 *
 * On ne garde que des faits (nom, ingrédients, portions, temps, catégorie) et le lien vers la source,
 * pas les étapes ni les photos. Le fichier produit est ignoré par git : les données ne sont pas republiées.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { parseArgs } from "node:util";
import {
  extractRecipe,
  extractRecipeLinks,
  extractSitemapUrls,
  fold,
  matchReasons,
  type MatchReason,
  type ScrapedRecipe,
} from "./parse";
import { PoliteClient } from "./politeClient";

const ORIGIN = "https://www.marmiton.org";
const USER_AGENT = "ReverseCuisineBot/1.0 (projet personnel, usage non commercial)";

const { values: args } = parseArgs({
  options: {
    term: { type: "string", default: "étudiant" },
    out: { type: "string" }, // par défaut : scripts/marmiton/output/recettes-<terme>.json
    delay: { type: "string", default: "2000" },
    limit: { type: "string" },
  },
});

const term = args.term!;
const slug = fold(term).replace(/[^a-z0-9]+/g, "-");
const outFile = args.out ?? `scripts/marmiton/output/recettes-${slug}.json`;
const delayMs = Math.max(1000, Number(args.delay)); // jamais plus d'une requête par seconde
const limit = args.limit ? Number(args.limit) : Infinity;
const log = (msg: string) => console.log(`[marmiton] ${msg}`);

async function candidateUrls(client: PoliteClient): Promise<string[]> {
  const urls = new Set<string>();

  const searchUrl = `${ORIGIN}/recettes/recherche.aspx?aqt=${encodeURIComponent(fold(term))}`;
  const fromSearch = extractRecipeLinks(await client.get(searchUrl));
  fromSearch.forEach((u) => urls.add(u));
  log(`recherche (page 1) : ${fromSearch.length} liens`);

  const sitemaps = extractSitemapUrls(await client.get(`${ORIGIN}/wsitemap_recipes_index.xml`));
  let fromSitemaps = 0;
  for (const sitemap of sitemaps) {
    for (const u of extractSitemapUrls(await client.get(sitemap))) {
      if (fold(u).includes(slug)) {
        urls.add(u);
        fromSitemaps++;
      }
    }
  }
  log(`sitemaps (${sitemaps.length} fichiers) : ${fromSitemaps} URLs contenant « ${slug} »`);
  return [...urls];
}

async function main() {
  const client = new PoliteClient(ORIGIN, USER_AGENT, delayMs);
  await client.init();
  log(`terme : « ${term} », ${delayMs} ms entre deux requêtes`);

  const urls = (await candidateUrls(client)).slice(0, limit);
  log(`${urls.length} pages recettes à lire`);

  const recipes: (ScrapedRecipe & { matchedBy: MatchReason[] })[] = [];
  const skipped: { url: string; reason: string }[] = [];
  for (const [i, url] of urls.entries()) {
    try {
      const recipe = extractRecipe(await client.get(url), url);
      if (!recipe) {
        skipped.push({ url, reason: "pas de données de recette" });
        continue;
      }
      const matchedBy = matchReasons(recipe, term);
      if (!matchedBy.length) {
        skipped.push({ url, reason: `« ${term} » absent du nom et des tags` });
        continue;
      }
      recipes.push({ ...recipe, matchedBy });
      log(`${i + 1}/${urls.length} ✓ ${recipe.name} (${recipe.ingredients.length} ingrédients)`);
    } catch (e) {
      skipped.push({ url, reason: (e as Error).message });
    }
  }

  recipes.sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const out = resolve(outFile);
  await mkdir(dirname(out), { recursive: true });
  await writeFile(
    out,
    JSON.stringify(
      {
        source: ORIGIN,
        term,
        scrapedAt: new Date().toISOString(),
        count: recipes.length,
        recipes,
        skipped,
      },
      null,
      2,
    ) + "\n",
  );
  log(
    `${recipes.length} recettes enregistrées dans ${out} (${skipped.length} ignorées, ${client.requests} requêtes)`,
  );
}

main().catch((e) => {
  console.error(`[marmiton] échec : ${(e as Error).message}`);
  process.exit(1);
});
