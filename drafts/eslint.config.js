// The guard of a view, for the apps that still have old pages. When an app has none, its files join the root eslint.config.js.
// `npx eslint -c drafts/eslint.config.js apps/*/src/{agent,creator,panels,ship,crew,moves,steading,gm,move-search}.tsx apps/{knave,mothership,stonetop}/src/character.tsx apps/stonetop/src/{stats,playbook,extras,fields,possessions,inventory,companion,initiates,invocations,inserts,followers,arcana,minor-arcana,major-arcana,residents,threats}.tsx`
import tseslint from 'typescript-eslint';
import { defineConfig } from 'eslint/config';
import { viewRules } from '../eslint.config.js';

export default defineConfig({ linterOptions: { noInlineConfig: true } }, tseslint.configs.recommended, {
  files: ['apps/*/src/**/*.tsx'],
  ignores: ['apps/*/src/custom/**', '**/*.test.tsx'],
  languageOptions: { parserOptions: { tsconfigRootDir: import.meta.dirname } }, // two configs are loaded, so name one
  rules: viewRules,
});
