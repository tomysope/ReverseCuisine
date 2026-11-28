import { describe, expect, it } from "vitest";
import { formatAmount, normalize, plural } from "./text";

describe("normalize", () => {
  it("retire accents, ligatures, ponctuation et pluriels simples", () => {
    expect(normalize("Œufs")).toBe("oeuf");
    expect(normalize("Pommes de terre !")).toBe("pomme de terre");
    expect(normalize("  Crème   fraîche ")).toBe("creme fraiche");
  });
});

describe("plural / formatAmount", () => {
  it("accorde au pluriel", () => {
    expect(plural(1, "repas", "repas")).toBe("1 repas");
    expect(plural(2, "article", "articles")).toBe("2 articles");
  });
  it("arrondit au demi sous 10, à l'unité au-delà", () => {
    expect(formatAmount(1.3)).toBe("1,5");
    expect(formatAmount(0.1)).toBe("0,5");
    expect(formatAmount(12.4)).toBe("12");
  });
});
