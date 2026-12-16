// The two editions, fixed at build time (EDITION=open for the general one):
// - redhat: the official Red Hat logo (unchanged SVG, standard on light, reverse on dark) and the
//   Red Hat fonts (SIL OFL 1.1, the official files byte for byte);
// - open: neither; system fonts and the game's own wordmark only.
// Everything Red Hat-specific sits behind `__EDITION__ === 'redhat'`, so the open build drops the
// logo and font data entirely (tests/editions-test.cjs checks the bytes).
import logoStandard from '../assets/brand/redhat-logo.svg?logo';
import logoReverse from '../assets/brand/redhat-logo-reverse.svg?logo';
import displayBold from '../assets/fonts/RedHatDisplay-Bold.otf?font';
import displayBlack from '../assets/fonts/RedHatDisplay-Black.otf?font';
import textRegular from '../assets/fonts/RedHatText-Regular.otf?font';
import textBold from '../assets/fonts/RedHatText-Bold.otf?font';
import monoRegular from '../assets/fonts/RedHatMono-Regular.otf?font';
import monoMedium from '../assets/fonts/RedHatMono-Medium.otf?font';

export const EDITION: 'redhat' | 'open' = __EDITION__;
export const RED_HAT = __EDITION__ === 'redhat';

/** Load the Red Hat fonts and mark the page with its edition. */
export function applyEdition(): void {
  document.documentElement.dataset.edition = EDITION;
  if (__EDITION__ !== 'redhat') return;
  document.documentElement.dataset.branded = '';
  const faces: [string, string, string][] = [
    ['Red Hat Display', displayBold, '700'],
    ['Red Hat Display', displayBlack, '900'],
    ['Red Hat Text', textRegular, '400'],
    ['Red Hat Text', textBold, '700'],
    ['Red Hat Mono', monoRegular, '400'],
    ['Red Hat Mono', monoMedium, '500 800'],
  ];
  for (const [family, uri, weight] of faces) {
    const f = new FontFace(family, `url(${uri})`, { weight, style: 'normal', display: 'block' });
    document.fonts.add(f);
    f.load().catch(() => { /* system fonts stay as the fallback */ });
  }
  // font stacks go on the root element (CSSOM, allowed by the CSP), so the open edition's
  // stylesheet never names these fonts
  const root = document.documentElement.style;
  root.setProperty('--font', '"Red Hat Text", system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif');
  root.setProperty('--mono', '"Red Hat Mono", ui-monospace, "DejaVu Sans Mono", Menlo, Consolas, monospace');
  root.setProperty('--display', '"Red Hat Display", "Red Hat Text", system-ui, sans-serif');
}

/** The official logo, both versions; CSS shows the standard one on light and the reverse on dark.
 *  The wrapper's padding is the clear space. Returns null in the open edition. */
export function officialLogo(cls: string): HTMLElement | null {
  if (__EDITION__ !== 'redhat') return null;
  const wrap = document.createElement('div');
  wrap.className = `rhlogo ${cls}`;
  for (const [uri, v] of [[logoStandard, 'standard'], [logoReverse, 'reverse']] as const) {
    const img = document.createElement('img');
    img.src = uri; img.alt = v === 'standard' ? 'Red Hat' : ''; img.className = v;
    img.draggable = false; img.decoding = 'sync';
    if (v === 'reverse') img.setAttribute('aria-hidden', 'true');
    wrap.append(img);
  }
  return wrap;
}

export const TRADEMARK = 'Red Hat and the Red Hat logo are trademarks of Red Hat, Inc. Fonts: Red Hat Display, Text and Mono (SIL Open Font License 1.1).';
