import { lazy } from "react";
import { createHashRouter } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { HomePage } from "@/features/home/HomePage";
import { NotFoundPage } from "./NotFoundPage";
import { RouteError } from "./RouteError";

// Chaque page est chargée à la demande : l'accueil s'affiche sans télécharger tout le reste.
const FridgePage = lazy(() =>
  import("@/features/fridge/FridgePage").then((m) => ({ default: m.FridgePage })),
);
const BudgetPage = lazy(() =>
  import("@/features/budget/BudgetPage").then((m) => ({ default: m.BudgetPage })),
);
const RecipesPage = lazy(() =>
  import("@/features/recipes/RecipesPage").then((m) => ({ default: m.RecipesPage })),
);
const ShoppingListPage = lazy(() =>
  import("@/features/shopping/ShoppingListPage").then((m) => ({ default: m.ShoppingListPage })),
);

// HashRouter : pas de configuration serveur nécessaire, quel que soit l'hébergement.
export const router = createHashRouter([
  {
    element: <AppShell />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "frigo", element: <FridgePage /> },
      { path: "menu", element: <BudgetPage /> },
      { path: "recettes", element: <RecipesPage /> },
      { path: "liste", element: <ShoppingListPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
