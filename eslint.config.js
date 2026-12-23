import vue from "eslint-plugin-vue";
import ts from "typescript-eslint";
export default [
  {
    ignores: ["dist/**", "generated/**", "node_modules/**", "test-results/**"],
  },
  ...ts.configs.recommended.map((config) => ({
    ...config,
    files: ["**/*.ts"],
  })),
  ...vue.configs["flat/essential"],
  {
    files: ["**/*.vue"],
    languageOptions: { parserOptions: { parser: ts.parser } },
    rules: {
      "vue/multi-word-component-names": "off",
      "vue/require-v-for-key": "off",
    },
  },
];
