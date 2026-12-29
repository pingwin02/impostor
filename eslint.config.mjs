import globals from "globals";
import pluginJs from "@eslint/js";

export default [
  {
    ignores: ["node_modules/**", "data/**"]
  },
  {
    files: ["**/*.js"],
    languageOptions: { sourceType: "commonjs" }
  },
  {
    files: ["public/**/*.js"],
    languageOptions: { sourceType: "module" }
  },
  {
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.browser
      }
    }
  },
  pluginJs.configs.recommended,
  {
    rules: {
      "no-var": "error",
      quotes: ["error", "double"],
      "no-console": ["warn", { allow: ["warn", "error", "info"] }],
      semi: ["error", "always"],
      "brace-style": ["error", "1tbs"],
      "no-trailing-spaces": "error",
      "prefer-const": "error",
      "arrow-spacing": ["error", { before: true, after: true }],
      eqeqeq: ["error", "always"],
      "no-unused-vars": ["error", { args: "none" }],
      "no-else-return": "error",
      "no-new-func": "error",
      "no-eval": "error",
      "no-duplicate-imports": "error",
      "no-prototype-builtins": "error",
      "no-implicit-globals": "error",
      "max-lines": ["error", { max: 550, skipBlankLines: true, skipComments: true }],
      "max-len": ["warn", { code: 120 }],
      "object-curly-spacing": ["error", "always"],
      camelcase: ["error", { properties: "never" }]
    }
  }
];
