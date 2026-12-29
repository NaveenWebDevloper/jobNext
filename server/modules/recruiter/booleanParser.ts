/**
 * Safe recursive-descent Boolean keyword parser supporting:
 * - AND, OR, NOT (case-insensitive)
 * - Parentheses (...)
 * - Quoted exact phrases "Full Stack Developer"
 * - Implicit AND between adjacent terms
 */

type Token =
  | { type: 'AND' | 'OR' | 'NOT' | 'LPAREN' | 'RPAREN' }
  | { type: 'TERM'; value: string };

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const len = input.length;

  while (i < len) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'LPAREN' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'RPAREN' });
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i++;
      let phrase = '';
      while (i < len && input[i] !== quote) {
        phrase += input[i++];
      }
      if (i < len && input[i] === quote) i++;
      if (phrase.trim()) {
        tokens.push({ type: 'TERM', value: phrase.trim().toLowerCase() });
      }
      continue;
    }
    let word = '';
    while (i < len && !/[\s()"]/.test(input[i])) {
      word += input[i++];
    }
    const upper = word.toUpperCase();
    if (upper === 'AND') tokens.push({ type: 'AND' });
    else if (upper === 'OR') tokens.push({ type: 'OR' });
    else if (upper === 'NOT') tokens.push({ type: 'NOT' });
    else if (word.trim()) tokens.push({ type: 'TERM', value: word.trim().toLowerCase() });
  }

  return tokens;
}

export function buildBooleanMatcher(rawQuery: string): (searchableText: string) => boolean {
  const trimmed = rawQuery.trim();
  if (!trimmed) return () => true;

  const tokens = tokenize(trimmed);
  if (tokens.length === 0) return () => true;

  let pos = 0;
  const MAX_DEPTH = 32;

  function peek(): Token | undefined {
    return tokens[pos];
  }

  function consume(): Token | undefined {
    return tokens[pos++];
  }

  function canStartPrimary(tok?: Token): boolean {
    return Boolean(tok && (tok.type === 'TERM' || tok.type === 'LPAREN' || tok.type === 'NOT'));
  }

  function escapeRegex(raw: string): string {
    return raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function parseOr(depth = 0): (text: string) => boolean {
    let left = parseAnd(depth);
    while (peek()?.type === 'OR') {
      consume();
      if (!canStartPrimary(peek())) break;
      const right = parseAnd(depth);
      const prevLeft = left;
      left = (t) => prevLeft(t) || right(t);
    }
    return left;
  }

  function parseAnd(depth = 0): (text: string) => boolean {
    let left = parseNot(depth);
    while (true) {
      const next = peek();
      if (!next || next.type === 'OR' || next.type === 'RPAREN') break;
      if (next.type === 'AND') {
        consume();
        if (!canStartPrimary(peek())) break;
      }
      const right = parseNot(depth);
      const prevLeft = left;
      left = (t) => prevLeft(t) && right(t);
    }
    return left;
  }

  function parseNot(depth = 0): (text: string) => boolean {
    if (peek()?.type === 'NOT') {
      consume();
      if (!canStartPrimary(peek()) || depth >= MAX_DEPTH) return () => true;
      const inner = parseNot(depth + 1);
      return (t) => !inner(t);
    }
    return parsePrimary(depth);
  }

  function parsePrimary(depth = 0): (text: string) => boolean {
    const tok = peek();
    if (!tok || depth >= MAX_DEPTH) return () => true;
    if (tok.type === 'LPAREN') {
      consume();
      if (peek()?.type === 'RPAREN') {
        consume();
        return () => true;
      }
      const inner = parseOr(depth + 1);
      if (peek()?.type === 'RPAREN') consume();
      return inner;
    }
    if (tok.type === 'TERM') {
      consume();
      const term = tok.value;
      const boundaryRegex = new RegExp(`(?:^|[^a-z0-9])${escapeRegex(term)}(?:$|[^a-z0-9])`);
      return (t) => boundaryRegex.test(t);
    }
    consume();
    return () => true;
  }

  return parseOr(0);
}

