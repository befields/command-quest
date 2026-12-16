import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** `import glb from 'virtual:operator-glb'` gives the hero model as a base64 string, so the
 *  single HTML file carries it and nothing is ever fetched. */
function operatorGlb(): Plugin {
  const id = 'virtual:operator-glb';
  return {
    name: 'operator-glb',
    resolveId: (s) => (s === id ? '\0' + id : null),
    load(s) {
      if (s !== '\0' + id) return null;
      const file = new URL('./assets/operator.glb', import.meta.url);
      this.addWatchFile(file.pathname);
      return `export default ${JSON.stringify(readFileSync(file).toString('base64'))};`;
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [operatorGlb(), viteSingleFile({ removeViteModuleLoader: true })],
  build: {
    target: 'es2022',
    outDir: 'dist',
    emptyOutDir: true,
    assetsInlineLimit: () => true,
    cssCodeSplit: false,
    modulePreload: false,
    reportCompressedSize: false,
  },
});
