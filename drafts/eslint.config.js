// The guard of a view. When an app has no old pages, its files join the root eslint.config.js.
// `npx eslint -c drafts/eslint.config.js apps/*/src/{character,agent,creator,panels,ship,crew,moves,steading,gm,move-search}.tsx apps/stonetop/src/{stats,playbook,extras,fields,possessions,inventory,companion,initiates,invocations,inserts,followers,arcana,minor-arcana,major-arcana,residents,threats}.tsx`
import tseslint from 'typescript-eslint';
import { defineConfig } from 'eslint/config';

export default defineConfig({ linterOptions: { noInlineConfig: true } }, tseslint.configs.recommended, {
  // A view is made of shared controls. Own markup goes in custom/.
  files: ['apps/*/src/**/*.tsx'],
  ignores: ['apps/*/src/custom/**', '**/*.test.tsx'],
  rules: {
    'no-restricted-imports': [
      'error',
      { patterns: [{ group: ['react-aria-components', '**/packages/*'], message: 'Use a shared control.' }] },
    ],
    'no-restricted-syntax': [
      'error',
      {
        selector: 'JSXOpeningElement > JSXIdentifier[name=/^[a-z]/]',
        message: 'A view has no raw HTML. Use a control of @dice-jar/app or @dice-jar/browser, or put the part in custom/.',
      },
      {
        selector: "JSXSpreadAttribute:not([argument.type='CallExpression'][argument.callee.name='field'])",
        message: "{...field('x')} is the only spread. Name each other prop.",
      },
      {
        selector: "JSXAttribute:not([name.name='key']) ~ JSXSpreadAttribute",
        message: "Put {...field('x')} first, so that the props after it win.",
      },
      // The two selectors that the repo has: a later block replaces the list, so it must repeat them.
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
});
