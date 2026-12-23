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

  function peek(): Token | undefined {
    return tokens[pos];
  }

  function consume(): Token | undefined {
    return tokens[pos++];
  }

  function parseOr(): (text: string) => boolean {
    let left = parseAnd();
    while (peek()?.type === 'OR') {
      consume();
      const right = parseAnd();
      const prevLeft = left;
      left = (t) => prevLeft(t) || right(t);
    }
    return left;
  }

  function parseAnd(): (text: string) => boolean {
    let left = parseNot();
    while (true) {
      const next = peek();
      if (!next || next.type === 'OR' || next.type === 'RPAREN') break;
      if (next.type === 'AND') consume();
      const right = parseNot();
      const prevLeft = left;
      left = (t) => prevLeft(t) && right(t);
    }
    return left;
  }

  function parseNot(): (text: string) => boolean {
    if (peek()?.type === 'NOT') {
      consume();
      const inner = parseNot();
      return (t) => !inner(t);
    }
    return parsePrimary();
  }

  function parsePrimary(): (text: string) => boolean {
    const tok = peek();
    if (!tok) return () => true;
    if (tok.type === 'LPAREN') {
      consume();
      const inner = parseOr();
      if (peek()?.type === 'RPAREN') consume();
      return inner;
    }
    if (tok.type === 'TERM') {
      consume();
      const term = tok.value;
      return (t) => t.includes(term);
    }
    consume();
    return () => true;
  }

  return parseOr();
}

