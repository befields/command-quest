// Bash-style word splitting for one command line: quotes, backslash escapes, and the list
// operators `;`, `&&`, `||`. Pipes and redirections are recognised so the game can say they
// arrive in a later world, but they are not run.

/** A piece of a word; `quoted` pieces are not glob- or tilde-expanded. */
export interface Seg { text: string; quoted: boolean; dq: boolean }
export interface Word { segs: Seg[] }
export type Op = ';' | '&&' | '||';
export interface Pipeline { words: Word[] }
export interface ParsedLine { steps: { cmd: Pipeline; op: Op | null }[] }

export class ParseError extends Error {}

export const UNSUPPORTED_OPS = ['|', '>', '<', '&', '(', ')', '`'];

export function parse(line: string): ParsedLine {
  const steps: { cmd: Pipeline; op: Op | null }[] = [];
  let words: Word[] = [];
  let cur: Seg[] | null = null;
  const pushSeg = (text: string, quoted: boolean, dq = false) => {
    if (!cur) cur = [];
    const last = cur[cur.length - 1];
    if (last && last.quoted === quoted && last.dq === dq) last.text += text; else cur.push({ text, quoted, dq });
  };
  const endWord = () => { if (cur) { words.push({ segs: cur }); cur = null; } };
  const endCmd = (op: Op | null) => {
    endWord();
    if (words.length === 0) {
      if (op !== null) throw new ParseError(`syntax error near unexpected token \`${op}'`);
      return;
    }
    steps.push({ cmd: { words }, op }); words = [];
  };

  let i = 0;
  while (i < line.length) {
    const c = line[i];
    if (c === ' ' || c === '\t') { endWord(); i++; continue; }
    if (c === '#' && !cur) break; // comment
    if (c === "'") {
      const j = line.indexOf("'", i + 1);
      if (j < 0) throw new ParseError("unexpected EOF while looking for matching `''");
      pushSeg(line.slice(i + 1, j), true);
      i = j + 1; continue;
    }
    if (c === '"') {
      let j = i + 1, text = '';
      while (j < line.length && line[j] !== '"') {
        if (line[j] === '\\' && j + 1 < line.length && '"\\$`'.includes(line[j + 1])) { text += line[j + 1]; j += 2; continue; }
        text += line[j]; j++;
      }
      if (j >= line.length) throw new ParseError('unexpected EOF while looking for matching `"\'');
      pushSeg(text, true, true); i = j + 1; continue;
    }
    if (c === '\\') {
      if (i + 1 < line.length) pushSeg(line[i + 1], true);
      i += 2; continue;
    }
    if (c === ';') { endCmd(';'); i++; continue; }
    if (line.startsWith('&&', i)) { endCmd('&&'); i += 2; continue; }
    if (line.startsWith('||', i)) { endCmd('||'); i += 2; continue; }
    if (UNSUPPORTED_OPS.includes(c)) throw new ParseError(`UNSUPPORTED:${c}`);
    pushSeg(c, false); i++;
  }
  endWord();
  if (words.length) steps.push({ cmd: { words }, op: null });
  else if (steps.length && steps[steps.length - 1].op !== ';') {
    throw new ParseError('syntax error: unexpected end of line');
  }
  return { steps };
}

/** Plain text of a word (no expansion), for showing the player what they typed. */
export const wordText = (w: Word) => w.segs.map((s) => s.text).join('');

/** Split a line into rough tokens with their positions, for typing feedback (no expansion). */
export function roughTokens(line: string): { text: string; start: number; end: number; afterOp: boolean }[] {
  const out: { text: string; start: number; end: number; afterOp: boolean }[] = [];
  let i = 0, afterOp = true;
  while (i < line.length) {
    if (line[i] === ' ' || line[i] === '\t') { i++; continue; }
    if (line[i] === ';') { afterOp = true; i++; continue; }
    if (line.startsWith('&&', i) || line.startsWith('||', i)) { afterOp = true; i += 2; continue; }
    const start = i; let q: string | null = null;
    while (i < line.length) {
      const c = line[i];
      if (q) { if (c === q) q = null; i++; continue; }
      if (c === "'" || c === '"') { q = c; i++; continue; }
      if (c === '\\') { i += 2; continue; }
      if (c === ' ' || c === '\t' || c === ';' || line.startsWith('&&', i) || line.startsWith('||', i)) break;
      i++;
    }
    const text = line.slice(start, Math.min(i, line.length)).replace(/^['"]|['"]$/g, '');
    out.push({ text, start, end: Math.min(i, line.length), afterOp });
    afterOp = false;
  }
  return out;
}
