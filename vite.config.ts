import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { sanitizeSvg } from './tools/sanitize-svg.ts';

/** Which edition this build is: `redhat` (official logo and Red Hat fonts) or `open` (neither).
 *  Set with EDITION=open; the default is the Red Hat edition. */
const EDITION = process.env.EDITION === 'open' ? 'open' : 'redhat';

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

/** Official logo files imported as `...svg?logo`: sanitized at build time (scripts, event handlers,
 *  external references stripped; paths and colours untouched) and turned into a data: URI for an
 *  <img>, so the logo is never parsed as HTML or redrawn. */
function officialLogo(): Plugin {
  return {
    name: 'official-logo',
    enforce: 'pre',
    load(id) {
      if (!id.endsWith('.svg?logo')) return null;
      const file = id.slice(0, -'?logo'.length);
      const raw = readFileSync(file, 'utf8');
      const clean = sanitizeSvg(raw);
      if (clean !== raw) this.warn(`${file}: sanitizer removed content; check the file`);
      return `export default ${JSON.stringify(`data:image/svg+xml;base64,${Buffer.from(clean, 'utf8').toString('base64')}`)};`;
    },
  };
}

/** Red Hat font files imported as `...otf?font`: a data: URI the page hands to the FontFace API,
 *  so the open edition never carries them (unused imports are dropped). */
function fontData(): Plugin {
  return {
    name: 'font-data',
    enforce: 'pre',
    load(id) {
      if (!id.endsWith('.otf?font')) return null;
      const file = id.slice(0, -'?font'.length);
      return `export default ${JSON.stringify(`data:font/otf;base64,${readFileSync(file).toString('base64')}`)};`;
    },
  };
}

export default defineConfig({
  base: './',
  define: { __EDITION__: JSON.stringify(EDITION) },
  plugins: [operatorGlb(), officialLogo(), fontData(), viteSingleFile({ removeViteModuleLoader: true })],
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
