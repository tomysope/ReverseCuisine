import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useAppStore } from "@/store/useAppStore";
import { RecipesPage } from "./RecipesPage";

describe("RecipesPage", () => {
  beforeEach(() => useAppStore.setState({ customRecipes: [], hiddenRecipes: [] }));

  it("liste les recettes et en supprime une", () => {
    render(<RecipesPage />);
    expect(screen.getByRole("button", { name: "Crêpes" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Supprimer Crêpes" }));
    expect(useAppStore.getState().hiddenRecipes).toEqual(["crepes"]);
    expect(screen.queryByRole("button", { name: "Crêpes" })).not.toBeInTheDocument();
  });

  // jsdom n'ouvre pas les <dialog> : leur contenu est « caché » pour les requêtes par rôle.
  it("crée une recette perso", () => {
    render(<RecipesPage />);
    fireEvent.click(screen.getByRole("button", { name: "Nouvelle recette" }));
    fireEvent.change(screen.getByPlaceholderText("Gratin de chou-fleur"), {
      target: { value: "Ma soupe" },
    });
    fireEvent.change(screen.getByLabelText(/Ingrédients \(un par ligne\)/), {
      target: { value: "3 carottes\n1 oignon" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer", hidden: true }));
    const [r] = useAppStore.getState().customRecipes;
    expect(r).toMatchObject({ name: "Ma soupe", source: "custom", category: "main" });
    expect(r!.ingredients.map((i) => i.key)).toEqual(["carotte", "oignon"]);
    expect(screen.getByRole("button", { name: "Ma soupe" })).toBeInTheDocument();
  });
});
