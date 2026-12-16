// Bash-style word splitting for one command line: quotes, backslash escapes, the list operators
// `;`, `&&`, `||`, pipes `|`, and the redirections `<`, `>`, `>>`, `2>`, `2>>`, `2>&1` and `&>`.
// Background jobs, subshells and command substitution are recognised so the game can say so, but
// they are not run.

/** A piece of a word; `quoted` pieces are not glob- or tilde-expanded. */
export interface Seg { text: string; quoted: boolean; dq: boolean }
export interface Word { segs: Seg[] }
export type Op = ';' | '&&' | '||';
export interface Redir { fd: 0 | 1 | 2 | 'both'; op: '<' | '>' | '>>' | '>&1'; target: Word | null }
export interface Simple { words: Word[]; redirs: Redir[] }
export interface Pipeline { cmds: Simple[] }
export interface ParsedLine { steps: { cmd: Pipeline; op: Op | null }[] }

export class ParseError extends Error {}

export const UNSUPPORTED_OPS = ['&', '(', ')', '`'];

export function parse(line: string): ParsedLine {
  const steps: { cmd: Pipeline; op: Op | null }[] = [];
  let cmds: Simple[] = [];
  let words: Word[] = [];
  let redirs: Redir[] = [];
  let cur: Seg[] | null = null;
  let pendingRedir: Redir | null = null;
  const pushSeg = (text: string, quoted: boolean, dq = false) => {
    if (!cur) cur = [];
    const last = cur[cur.length - 1];
    if (last && last.quoted === quoted && last.dq === dq) last.text += text; else cur.push({ text, quoted, dq });
  };
  const endWord = () => {
    if (!cur) return;
    if (pendingRedir) { pendingRedir.target = { segs: cur }; redirs.push(pendingRedir); pendingRedir = null; } else words.push({ segs: cur });
    cur = null;
  };
  const near = (tok: string) => new ParseError(`syntax error near unexpected token \`${tok}'`);
  const endSimple = (tok: string) => {
    endWord();
    if (pendingRedir) throw near(tok === '' ? 'newline' : tok);
    if (words.length === 0 && redirs.length === 0) throw near(tok === '' ? 'newline' : tok);
    cmds.push({ words, redirs }); words = []; redirs = [];
  };
  const endCmd = (op: Op | null, tok: string) => {
    endWord();
    if (words.length === 0 && redirs.length === 0 && !pendingRedir) {
      if (cmds.length) throw near(tok === '' ? 'newline' : tok);
      if (op !== null) throw near(op);
      return;
    }
    endSimple(tok);
    steps.push({ cmd: { cmds }, op }); cmds = [];
  };
  const startRedir = (r: Redir, tok: string) => {
    endWord();
    if (pendingRedir) throw near(tok);
    pendingRedir = r;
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
    if (c === ';') { endCmd(';', ';'); i++; continue; }
    if (line.startsWith('&&', i)) { endCmd('&&', '&&'); i += 2; continue; }
    if (line.startsWith('||', i)) { endCmd('||', '||'); i += 2; continue; }
    if (c === '|') { endSimple('|'); i++; continue; }
    // 2> and 2>> only when the 2 stands alone as a word so far (as in bash)
    const lone2 = cur !== null && (cur as Seg[]).length === 1 && (cur as Seg[])[0].text === '2' && !(cur as Seg[])[0].quoted;
    if (c === '>' && lone2) {
      cur = null;
      if (line.startsWith('>&1', i)) { endWord(); redirs.push({ fd: 2, op: '>&1', target: null }); i += 3; continue; }
      if (line.startsWith('>>', i)) { startRedir({ fd: 2, op: '>>', target: null }, '>>'); i += 2; continue; }
      startRedir({ fd: 2, op: '>', target: null }, '>'); i++; continue;
    }
    if (line.startsWith('&>', i)) { startRedir({ fd: 'both', op: '>', target: null }, '&>'); i += 2; continue; }
    if (line.startsWith('>>', i)) { startRedir({ fd: 1, op: '>>', target: null }, '>>'); i += 2; continue; }
    if (c === '>') { startRedir({ fd: 1, op: '>', target: null }, '>'); i++; continue; }
    if (c === '<') { startRedir({ fd: 0, op: '<', target: null }, '<'); i++; continue; }
    if (c === '$' && line[i + 1] === '(') throw new ParseError('UNSUPPORTED:$(');
    if (UNSUPPORTED_OPS.includes(c)) throw new ParseError(`UNSUPPORTED:${c}`);
    pushSeg(c, false); i++;
  }
  endWord();
  if (pendingRedir) throw near('newline');
  if (words.length || redirs.length) { cmds.push({ words, redirs }); steps.push({ cmd: { cmds }, op: null }); }
  else if (cmds.length) throw near('newline');
  else if (steps.length && steps[steps.length - 1].op !== ';') {
    throw new ParseError('syntax error: unexpected end of line');
  }
  return { steps };
}

/** Plain text of a word (no expansion), for showing the player what they typed. */
export const wordText = (w: Word) => w.segs.map((s) => s.text).join('');

export interface RoughToken { text: string; start: number; end: number; afterOp: boolean; redir: boolean }

/** Split a line into rough tokens with their positions, for typing feedback (no expansion).
 *  `afterOp`: the token is in command position. `redir`: the token is a redirection target. */
export function roughTokens(line: string): RoughToken[] {
  const out: RoughToken[] = [];
  let i = 0, afterOp = true, redir = false;
  while (i < line.length) {
    if (line[i] === ' ' || line[i] === '\t') { i++; continue; }
    if (line[i] === ';' || line[i] === '|' && !line.startsWith('||', i)) { afterOp = true; redir = false; i++; continue; }
    if (line.startsWith('&&', i) || line.startsWith('||', i)) { afterOp = true; redir = false; i += 2; continue; }
    if (line.startsWith('2>&1', i)) { i += 4; continue; }
    const r = /^(2>>|2>|&>|>>|>|<)/.exec(line.slice(i));
    if (r) { redir = true; i += r[0].length; continue; }
    const start = i; let q: string | null = null;
    while (i < line.length) {
      const c = line[i];
      if (q) { if (c === q) q = null; i++; continue; }
      if (c === "'" || c === '"') { q = c; i++; continue; }
      if (c === '\\') { i += 2; continue; }
      if (c === ' ' || c === '\t' || c === ';' || c === '|' || c === '>' || c === '<' || line.startsWith('&&', i)) break;
      i++;
    }
    const text = line.slice(start, Math.min(i, line.length)).replace(/^['"]|['"]$/g, '');
    out.push({ text, start, end: Math.min(i, line.length), afterOp: afterOp && !redir, redir });
    if (redir) redir = false; else afterOp = false;
  }
  return out;
}
