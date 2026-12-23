// Builds the single-user copy published as a Claude artifact into artifact/dist.
import { build } from 'esbuild';
import { copyFile, mkdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'), out = path.join(root, 'artifact/dist');
await rm(out, { recursive: true, force: true }); await mkdir(out, { recursive: true });
await build({
  entryPoints: { app: path.join(root, 'artifact/main.tsx') }, bundle: true, format: 'esm', target: 'es2022', minify: true, outdir: out, jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' }, external: ['node:*'], loader: { '.woff2': 'dataurl', '.woff': 'empty' }, alias: { '@': root },
  plugins: [{ name: 'jataka', setup(b) {
    b.onResolve({ filter: /^\.\/backend$/ }, () => ({ path: path.join(root, 'artifact/backend.ts') }));
    // Carry the ephemeris inside the script, so no separate .wasm request is needed.
    b.onLoad({ filter: /swisseph\.mjs$/ }, async a => {
      const wasm = (await readFile(path.join(path.dirname(a.path), 'swisseph.wasm'))).toString('base64'), js = await readFile(a.path, 'utf8');
      const sync = 'function getBinarySync(file){';
      if (!js.includes('var wasmBinary;') || !js.includes(sync)) throw new Error('swisseph glue code changed');
      return { contents: js.replace('var wasmBinary;', `var wasmBinary=Uint8Array.from(atob("${wasm}"),c=>c.charCodeAt(0));`).replace(sync, sync + 'if(wasmBinary)return wasmBinary;'), loader: 'js' };
    });
  } }],
});
for (const f of ['index.html', 'places.json']) await copyFile(path.join(root, 'artifact', f), path.join(out, f));
