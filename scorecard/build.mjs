// Builds one page per library into scorecard/dist. Run `npm install` here first.
import { mkdirSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';

export const LIBRARIES = ['mui', 'antd', 'radix', 'mantine', 'react-aria'];
mkdirSync('dist', { recursive: true });
for (const name of LIBRARIES) {
  await build({ entryPoints: [`src/${name}.jsx`], outfile: `dist/${name}.js`, bundle: true, jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'error' });
  writeFileSync(`dist/${name}.html`, `<!doctype html><html><head><meta charset="utf-8"><title>${name}</title>${name === 'mantine' ? '<link rel="stylesheet" href="mantine.css">' : ''}</head><body><div id="root"></div><script src="${name}.js"></script></body></html>`);
}
