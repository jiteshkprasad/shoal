import { build } from 'esbuild';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const result = await build({
  entryPoints: ['src/app.js'],
  bundle: true,
  minify: true,
  legalComments: 'none',
  format: 'iife',
  target: ['es2021'],
  write: false,
  charset: 'utf8',
});
const [template, css, icon, display, italic, sans, ...licenses] = await Promise.all([
  readFile('src/artwork.html', 'utf8'),
  readFile('src/style.css', 'utf8'),
  readFile('assets/icon.png'),
  ...['display.woff2', 'italic.woff2', 'sans.woff2'].map((file) => readFile('assets/' + file)),
  ...[
    'node_modules/three/LICENSE',
    'assets/Instrument-Serif-LICENSE.txt',
    'assets/DM-Sans-LICENSE.txt',
  ].map((file) => readFile(file, 'utf8')),
]);
const data = (buf) => 'data:font/woff2;base64,' + buf.toString('base64');
const styles = css
  .replace('__DISPLAY__', data(display))
  .replace('__ITALIC__', data(italic))
  .replace('__SANS__', data(sans));
const html = template
  .replace('__ICON__', 'data:image/png;base64,' + icon.toString('base64'))
  .replace('/* STYLES */', () => styles)
  .replace('/* APP */', () => result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'))
  .replace(
    '</body>',
    () =>
      '<script type="text/plain" id="third-party-licenses">' +
      licenses.join('\n\n') +
      '</script>\n</body>',
  );
await mkdir('dist', { recursive: true });
await Promise.all([
  writeFile('Shoal.html', html),
  writeFile('dist/index.html', html),
  copyFile('assets/_headers', 'dist/_headers'),
]);
console.log('Shoal.html · ' + Math.round(Buffer.byteLength(html) / 1024) + ' KiB · self-contained');
