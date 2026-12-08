import { describe, expect, it } from "vitest";
import {
  cleanName,
  extractRecipe,
  extractRecipeLinks,
  extractSitemapUrls,
  isoDurationToMinutes,
  matchReasons,
  parseServings,
} from "./parse";

const URL = "https://www.marmiton.org/recettes/recette_pates-etudiant_12345.aspx";

/** Page factice qui reproduit la structure JSON-LD de Marmiton (@graph contenant une Recipe). */
const page = (recipe: object) => `<html><head>
<script type="application/ld+json">${JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebPage", name: "x" },
    { "@type": "Recipe", ...recipe },
  ],
})}</script></head><body></body></html>`;

describe("extractRecipe", () => {
  it("lit nom, ingrédients, portions, temps et catégorie depuis le JSON-LD", () => {
    const recipe = extractRecipe(
      page({
        name: "Pâtes de l'étudiant : la meilleure recette",
        recipeCategory: "Plat principal",
        recipeYield: "2 personnes",
        prepTime: "PT10M",
        cookTime: "PT15M",
        totalTime: "PT25M",
        recipeIngredient: ["200 g de  pâtes", " 1 boîte de thon "],
        keywords: "Pâtes de l'étudiant, pâtes, thon, Facile",
        recipeInstructions: [{ text: "ne doit pas être récupéré" }],
      }),
      URL,
    );
    expect(recipe).toEqual({
      id: "12345",
      name: "Pâtes de l'étudiant",
      url: URL,
      category: "Plat principal",
      servings: 2,
      prepMinutes: 10,
      cookMinutes: 15,
      totalMinutes: 25,
      ingredients: ["200 g de pâtes", "1 boîte de thon"],
      keywords: ["Pâtes de l'étudiant", "pâtes", "thon", "Facile"],
    });
  });

  it("renvoie null sans recette ou avec un JSON-LD invalide", () => {
    expect(extractRecipe("<html></html>", URL)).toBeNull();
    expect(extractRecipe('<script type="application/ld+json">{oups</script>', URL)).toBeNull();
  });
});

describe("liens et sitemaps", () => {
  it("extrait les liens de recettes, absolus et sans doublon", () => {
    const html = `<a href="/recettes/recette_a_1.aspx">a</a><a href="/recettes/recette_a_1.aspx">a</a>
      <a href="https://www.marmiton.org/recettes/recette_b_2.aspx">b</a><a href="/recettes/recherche.aspx?aqt=x">x</a>`;
    expect(extractRecipeLinks(html)).toEqual([
      "https://www.marmiton.org/recettes/recette_a_1.aspx",
      "https://www.marmiton.org/recettes/recette_b_2.aspx",
    ]);
  });
  it("lit les URLs d'un sitemap", () => {
    expect(
      extractSitemapUrls(
        "<urlset><url><loc> https://a/1 </loc></url><url><loc>https://a/2</loc></url></urlset>",
      ),
    ).toEqual(["https://a/1", "https://a/2"]);
  });
});

describe("matchReasons", () => {
  const base = { id: "1", url: URL, ingredients: [] };
  it("détecte le terme dans le nom, sans tenir compte des accents ni de la casse", () => {
    expect(matchReasons({ ...base, name: "Riz ETUDIANT chic", keywords: [] }, "étudiant")).toEqual([
      "nom",
    ]);
  });
  it("détecte un tag distinct du nom", () => {
    expect(
      matchReasons({ ...base, name: "Riz chic", keywords: ["Riz chic", "Étudiant"] }, "étudiant"),
    ).toEqual(["tag"]);
  });
  it("ne compte pas le nom répété dans les mots-clés comme un tag", () => {
    expect(
      matchReasons(
        { ...base, name: "Riz étudiant", keywords: ["Riz étudiant", "riz"] },
        "étudiant",
      ),
    ).toEqual(["nom"]);
  });
  it("renvoie un tableau vide si le terme est absent", () => {
    expect(
      matchReasons({ ...base, name: "Bûche glacée", keywords: ["dessert"] }, "étudiant"),
    ).toEqual([]);
  });
});

describe("petits parseurs", () => {
  it.each([
    ["PT15M", 15],
    ["PT1H15M", 75],
    ["P1DT2H", 1560],
    ["", undefined],
    [undefined, undefined],
  ])("durée %s -> %s", (input, expected) => expect(isoDurationToMinutes(input)).toBe(expected));

  it("lit le nombre de portions", () => {
    expect(parseServings("4 personnes")).toBe(4);
    expect(parseServings(["6", "6 parts"])).toBe(6);
    expect(parseServings("")).toBeUndefined();
  });
  it("retire le suffixe SEO", () => {
    expect(cleanName("Cassoulet pour étudiant : la meilleure recette")).toBe(
      "Cassoulet pour étudiant",
    );
  });
});
