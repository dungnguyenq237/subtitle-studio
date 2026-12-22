import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

export default tseslint.config(
  {
    ignores: [
      'dist/**', '.build-tmp/**', 'node_modules/**', 'playwright-report/**', 'test-results/**', 'performance-report/**',
      // Legacy v1 files are preserved unchanged for existing tests and backwards compatibility.
      'app.js', 'core.js', 'prepare-seo.js', 'ads.test.js', 'assets/**', 'e2e/**', 'tests/*.test.js', 'index.html'
    ]
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.ts', 'tests/unit/**/*.ts', 'scripts/**/*.{ts,mjs,js}', '*.config.{js,ts,mjs}'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.node }
    },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }],
      '@typescript-eslint/no-explicit-any': 'warn',
      'no-empty': ['error', { allowEmptyCatch: true }],
      'prefer-const': 'error',
      'eqeqeq': ['error', 'smart'],
      'no-restricted-properties': ['error',
        { object: 'document', property: 'write', message: 'Never write markup into the document.' }]
    }
  },
  {
    // innerHTML is only acceptable in build-time templates; client code must use DOM APIs or textContent.
    files: ['src/client/**/*.ts', 'src/workers/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', {
        selector: "AssignmentExpression[left.property.name=/^(innerHTML|outerHTML)$/]",
        message: 'Use textContent / DOM builders. Imported subtitle text must never become markup.'
      }, {
        selector: "CallExpression[callee.property.name='insertAdjacentHTML']",
        message: 'Use DOM builders instead of insertAdjacentHTML.'
      }]
    }
  }
);
