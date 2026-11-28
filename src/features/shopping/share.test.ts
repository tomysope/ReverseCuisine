import { describe, expect, it } from "vitest";
import { decodeList, encodeList, listAsText } from "./share";

const items = [
  { name: "Crème fraîche", qty: "pot 20 cl" },
  { name: "Œufs" },
  { name: "Pâtes", qty: "2 × paquet 500 g" },
];

describe("partage de liste", () => {
  it("encode puis décode sans perte (accents compris)", () => {
    const code = encodeList(items);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/); // utilisable tel quel dans une URL
    expect(decodeList(code)).toEqual(items);
  });

  it("produit un texte rangé par rayon", () => {
    const text = listAsText(items);
    expect(text.indexOf("CRÈMERIE")).toBeLessThan(text.indexOf("FÉCULENTS"));
    expect(text).toContain("- Pâtes (2 × paquet 500 g)");
  });
});
