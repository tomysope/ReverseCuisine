import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "coverage", ".v1-backup"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: { ecmaVersion: 2022, globals: globals.browser },
    plugins: { "react-hooks": reactHooks, "react-refresh": reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
    },
  },
  // Scripts Node (scraping…) : globals Node au lieu du navigateur.
  { files: ["scripts/**/*.ts"], languageOptions: { globals: globals.node } },
  // Le routeur n'est pas un module de composants : le hot reload n'y est pas concerné.
  { files: ["src/app/router.tsx"], rules: { "react-refresh/only-export-components": "off" } },
);
