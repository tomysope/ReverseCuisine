/**
 * Traduction anglais -> français via MyMemory (https://mymemory.translated.net) :
 * gratuit, ~5 000 caractères/jour. Les traductions sont gardées en cache.
 */
import type { Recipe } from "@/types";
import { cacheGet, cacheSet } from "./cache";

export class QuotaError extends Error {}

async function translate(text: string): Promise<string> {
  // MyMemory limite chaque requête à 500 octets : on découpe par phrases.
  const sentences = text.match(/[^.!?]+[.!?]*\s*/g) ?? [text];
  const chunks: string[] = [];
  let current = "";
  for (const s of sentences) {
    if ((current + s).length > 400 && current) {
      chunks.push(current);
      current = "";
    }
    current += s;
  }
  if (current.trim()) chunks.push(current);

  const parts: string[] = [];
  for (const chunk of chunks) {
    const url = `https://api.mymemory.translated.net/get?langpair=en|fr&q=${encodeURIComponent(chunk.trim())}`;
    const data = await (await fetch(url)).json();
    if (data.quotaFinished || data.responseStatus !== 200) throw new QuotaError("quota");
    parts.push(data.responseData.translatedText);
  }
  return parts.join(" ");
}

export interface Translation {
  name: string;
  steps: string[];
}

export function cachedTranslation(recipe: Recipe): Translation | undefined {
  return cacheGet<Translation>(`tr.${recipe.id}`, 365);
}

export async function translateRecipe(recipe: Recipe): Promise<Translation> {
  const hit = cachedTranslation(recipe);
  if (hit) return hit;
  const SEP = " ||| ";
  const out = await translate([recipe.name, ...recipe.steps].join(SEP));
  let parts = out.split(/\s*\|\s*\|\s*\|\s*/);
  if (parts.length !== recipe.steps.length + 1) {
    // séparateur abîmé par la traduction : on traduit morceau par morceau
    parts = [];
    for (const t of [recipe.name, ...recipe.steps]) parts.push(await translate(t));
  }
  const result = { name: parts[0]!, steps: parts.slice(1) };
  cacheSet(`tr.${recipe.id}`, result);
  return result;
}
