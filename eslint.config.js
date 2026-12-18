// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'server/**', 'android/**', 'ios/**'],
  },
  {
    rules: {
      // Phosphor exposes each icon through a wildcard "exports" entry ("./src/icons/*"). Metro and TypeScript
      // resolve it; the import plugin cannot, so these paths are skipped here rather than switching to the
      // barrel import, which would bundle every icon.
      'import/no-unresolved': ['error', { ignore: ['^phosphor-react-native/src/icons/'] }],
    },
  },
]);
