import eslintConfigPrettier from "eslint-config-prettier";
import pluginPrettier from "eslint-plugin-prettier";
import globals from "globals";

export default [
  // disable rules that conflict with Prettier
  eslintConfigPrettier,

  // basic project-level settings
  {
    ignores: ["node_modules/**"],
  },

  // language options and rules
  {
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        ...globals.browser,
      },
    },
    plugins: {
      prettier: pluginPrettier,
    },
    rules: {
      "no-console": "off",
      "no-undef": "error",
      "prettier/prettier": "warn",
    },
  },

  // Node scripts (CommonJS)
  {
    files: ["scripts/**/*.js"],
    languageOptions: {
      sourceType: "commonjs",
      globals: {
        ...globals.node,
      },
    },
  },
];
