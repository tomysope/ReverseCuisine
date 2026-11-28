# ReverseCuisine

[![CI](https://github.com/tomysope/reverse-cuisine/actions/workflows/ci.yml/badge.svg)](https://github.com/tomysope/reverse-cuisine/actions/workflows/ci.yml)

**Que cuisiner avec ce qu'il y a dans le frigo, et comment bien manger toute la semaine avec un petit budget.**

Application web (React + TypeScript) qui part de deux contraintes du quotidien : les ingrédients qu'on a déjà et l'argent qu'on veut dépenser.

![Accueil](docs/screenshots/desktop-home.png)

## Fonctionnalités

|                             |                                                                                                                                                                                                                                                         |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Cuisiner avec mon frigo** | On indique ses ingrédients (saisie libre ou par rayon) ; l'appli classe 63 recettes françaises + des recettes du monde (API TheMealDB) selon ce qui manque. Les ingrédients « à finir vite » font remonter les recettes qui les utilisent (anti-gaspi). |
| **Menu petit budget**       | On fixe un budget (ex. 30 €), midi / soir / les deux, le nombre de personnes et de jours. Un algorithme compose un menu varié dont les courses tiennent dans le budget, avec la liste chiffrée.                                                         |
| **Liste de courses**        | Rangée par rayon, à cocher en magasin, puis « rangée » dans le frigo. Export vers le téléphone par **QR code**, WhatsApp, SMS, e-mail ou fichier texte.                                                                                                 |

<table>
  <tr>
    <td><img src="docs/screenshots/desktop-menu.png" alt="Menu petit budget" /></td>
    <td><img src="docs/screenshots/dark-menu.png" alt="Menu petit budget, thème sombre" /></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/desktop-frigo.png" alt="Recettes selon le frigo" /></td>
    <td><img src="docs/screenshots/desktop-export.png" alt="Export de la liste par QR code" /></td>
  </tr>
</table>

## Stack technique

| Outil                                                          | Pourquoi                                                                       |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| **React 19 + TypeScript** (strict, `noUncheckedIndexedAccess`) | Typage de bout en bout, des données (recettes, prix) jusqu'aux composants      |
| **Vite**                                                       | Dev server instantané, build optimisé avec découpage par page (`React.lazy`)   |
| **React Router** (HashRouter)                                  | Déployable tel quel sur GitHub Pages, sans configuration serveur               |
| **Zustand** + `persist`                                        | État global minimal, sauvegardé en `localStorage` et synchronisé entre onglets |
| **CSS Modules** + design tokens                                | Styles scopés par composant, thème clair/sombre via variables CSS              |
| **Vitest** + Testing Library                                   | Tests unitaires de la logique métier et tests de composants                    |
| **ESLint** + **Prettier**                                      | Qualité et formatage homogènes                                                 |
| **GitHub Actions**                                             | CI (lint, format, types, tests, build) et déploiement continu sur Pages        |

Aucune base de données ni serveur : tout tourne dans le navigateur, et seuls des noms d'ingrédients quittent la machine (vers les API gratuites TheMealDB et MyMemory).

## Architecture

```
src/
├── app/            # routeur, pages d'erreur
├── components/
│   ├── layout/     # en-tête, navigation mobile
│   └── ui/         # design system : Button, Dialog, Switch, Segmented, Panel…
├── data/           # données typées : recettes, ingrédients, rayons, prix
├── features/       # un dossier par fonctionnalité (UI + logique + tests)
│   ├── fridge/
│   ├── recipes/    # correspondance frigo ↔ recettes, fiche recette
│   ├── budget/     # parsing des quantités, calcul des prix, planificateur
│   ├── shopping/   # liste, partage (encodage URL, QR code)
│   └── home/
├── lib/            # fonctions pures partagées (normalisation de texte, ingrédients)
├── services/       # accès aux API externes + cache
├── store/          # état global (Zustand)
└── styles/         # tokens et styles globaux
```

La logique métier (`matching.ts`, `quantities.ts`, `pricing.ts`, `planner.ts`, `share.ts`) est faite de **fonctions pures, sans React**. Elle est testée unitairement et les composants ne font que l'afficher.

## Le planificateur de budget

Le problème : choisir N recettes (une par repas) qui minimisent le coût des courses, tout en restant variées.

- **Coût réaliste :** on paie des **paquets entiers**. 200 g de pâtes coûtent un paquet de 500 g, mais le reste du paquet sert gratuitement à la recette suivante. Les épices et condiments (« placard ») sont comptés au prorata, car un pot dure des semaines.
- **Parsing des quantités :** `« 2 c. à s. »`, `« 1/2 (rouge) »`, `« 1 L (2 cubes) »`, `« pour accompagner »`… sont convertis en grammes ou en pièces achetables, puis mis à l'échelle selon le nombre de portions.
- **Recherche :** heuristique gloutonne randomisée. À chaque repas, on tire au hasard parmi les recettes de plus faible **coût marginal** (ce qu'elles ajoutent à la facture compte tenu des paquets déjà entamés), avec une pénalité de répétition. 400 menus sont générés ; on garde celui qui tient le budget avec le plus de recettes différentes, puis le moins cher.
- **Options :** déduire ce qui est déjà au frigo, « cuisiner en double » (une recette couvre deux repas), recettes rapides, repas légers.
- **Tests déterministes :** le générateur aléatoire est injectable (`rng`), ce qui rend les tests reproductibles.

Les prix (`src/data/prices.ts`) sont des **moyennes indicatives** de supermarché, et chaque prix est modifiable dans l'interface. Les enseignes n'ont pas d'API publique et interdisent le scraping. Piste d'évolution : [Open Prices](https://prices.openfoodfacts.org), une base de prix ouverte et collaborative.

## Démarrer

Prérequis : Node.js 20+ (voir `.nvmrc`).

```bash
npm install
npm run dev        # http://localhost:5173
```

| Script                            |                                                           |
| --------------------------------- | --------------------------------------------------------- |
| `npm run dev`                     | serveur de développement                                  |
| `npm run build`                   | vérification des types + build de production dans `dist/` |
| `npm run preview`                 | sert le build localement                                  |
| `npm test`                        | tests (Vitest)                                            |
| `npm run lint` / `npm run format` | ESLint / Prettier                                         |
| `npm run check`                   | lint + types + tests (comme la CI)                        |

## Déploiement

Chaque push sur `main` déclenche `.github/workflows/deploy.yml`, qui teste, build et publie sur GitHub Pages. À activer une fois dans **Settings → Pages → Source : GitHub Actions**.

## Licence

[MIT](LICENSE). Recettes du monde : [TheMealDB](https://www.themealdb.com). Traduction : [MyMemory](https://mymemory.translated.net).
