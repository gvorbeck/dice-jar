import js from '@eslint/js';
import globals from 'globals';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import prettier from 'eslint-config-prettier';
import tseslint from 'typescript-eslint';
import { defineConfig } from 'eslint/config';

const code = ['apps/*/src/**/*.{ts,tsx}', 'packages/*/*.{ts,tsx}'];

export default defineConfig(
  {
    ignores: ['**/dist', '**/coverage', '**/test-results', '**/playwright-report', '**/node_modules', 'apps/*/functions/lib'],
  },
  { linterOptions: { noInlineConfig: true } }, // AGENTS.md: never disable a rule inline
  js.configs.recommended,
  ...tseslint.configs.recommended,
  jsxA11y.flatConfigs.strict,
  { rules: { '@typescript-eslint/no-unused-vars': ['error', { varsIgnorePattern: '^_', ignoreRestSiblings: true }] } },
  {
    files: [
      'apps/*/functions/**',
      'apps/*/e2e/**',
      'apps/*/test/**',
      'apps/*/*.config.ts',
      'packages/*/*.config.ts',
      '*.config.js',
      'scripts/**',
      'drafts/*.{js,ts}',
    ],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['drafts/{behavior,html}.js'], // parts of these files run in the browser page
    languageOptions: { globals: { ...globals.browser, axe: 'readonly' } },
  },
  {
    files: ['apps/*/functions/src/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '/packages/[^/]+/?$',
              message:
                "Import the package's file (packages/<name>/index): the e2e tests hand a folder to Node, which cannot import it as an ES module.",
            },
          ],
        },
      ],
    },
  },
  {
    files: code,
    plugins: { 'react-hooks': reactHooks },
    languageOptions: { globals: globals.browser },
    rules: {
      'jsx-a11y/no-redundant-roles': ['error', { ol: ['list'] }], // list-style:none drops list semantics in Safari
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
  {
    // A prop holds a name, a value or one plain call (issue #158). The rule applies to an app once the app is fixed.
    files: ['apps/*/src/**/*.tsx', 'packages/*/*.tsx'],
    ignores: ['**/*.test.tsx', '**/__tests__/**'], // a test inlines what it needs
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "JSXAttribute > JSXExpressionContainer > ArrowFunctionExpression[body.type='BlockStatement']",
          message: 'Name the handler first (handleX), then pass the name to the prop.',
        },
        {
          selector: "JSXAttribute[name.name='className'] > JSXExpressionContainer > CallExpression[callee.name='cn']",
          message: 'Put cn() in a variable (const cx = cn(...)) and pass className={cx}.',
        },
      ],
    },
  },
  prettier, // last, so formatting is Prettier's job alone
);
