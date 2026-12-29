// Builds the drafts of one game to drafts/dist: `APP=mork-borg npx vite build -c drafts/vite.config.ts`.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const app = process.env['APP'] ?? 'mork-borg';
const root = resolve(import.meta.dirname, '..');
const read = (file: string) => readFileSync(resolve(root, file), 'utf8');
const shape = (name: string) => read(`drafts/shapes/${name}.css`);

/** The notes of Hearthfire save to Firestore. A draft page has none. */
const fake = (name: string) => [`@/lib/${name}`, resolve(root, `apps/stonetop/draft/${name}.ts`)];
const fakes = app === 'stonetop' ? Object.fromEntries(['notes', 'payBurn'].map(fake)) : {};

/** A stylesheet with the ones that it imports. */
const sheet = (file: string): string => read(file).replace(/@import '(.+?)';/g, (_, to: string) => sheet(join(dirname(file), to)));
/** Hearthfire has its tokens and the look of the book text in files of their own. */
const looks = [...(app === 'stonetop' ? ['styles/tokens.css', 'styles/app.css'] : []), 'theme.css'];

/** One HTML page for each shape. The HTML is the same, only the CSS differs. */
const pages = () => ({
  name: 'pages',
  closeBundle() {
    const base = read('packages/browser/layout.css') + read('packages/app/structure.css');
    const css: Record<string, string> = { plain: '', theme: looks.map((file) => sheet(`apps/${app}/src/${file}`)).join('') };
    for (const name of ['long', 'stepper', 'tabs']) {
      css[name] = shape(name);
      css[`${name}-pinned`] = shape(name) + shape('pinned');
    }
    mkdirSync(resolve(root, 'drafts/dist', app), { recursive: true });
    for (const [name, style] of Object.entries(css))
      writeFileSync(
        resolve(root, 'drafts/dist', app, `${name}.html`),
        `<!doctype html><html lang="en"><head><title>${app}</title><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>${base}${style}</style></head><body><div id="root"></div><script type="module" src="main.js"></script></body></html>`,
      );
  },
});

export default defineConfig({
  root: resolve(root, 'apps', app),
  base: './',
  mode: 'emulator', // demo keys: a part that imports Firebase loads, and reaches no real project
  publicDir: false,
  plugins: [react(), pages()],
  resolve: { alias: { ...fakes, '@': resolve(root, 'apps', app, 'src') } },
  build: {
    outDir: resolve(root, 'drafts/dist', app),
    emptyOutDir: true,
    rollupOptions: {
      input: { main: resolve(root, 'apps', app, 'draft/main.tsx') },
      output: { entryFileNames: '[name].js', chunkFileNames: '[name]-[hash].js' },
    },
  },
});
