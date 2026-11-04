import { Fragment, type ReactNode } from 'react';

/**
 * Just enough Markdown for brand guidelines, rendered straight to React
 * elements (never HTML strings, so editor input can't inject markup):
 * # headings, paragraphs, - and 1. lists, > quotes, ---, **bold**, *italic*,
 * `code`, [links](https://…) and inline #RRGGBB colour chips.
 */

const INLINE = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\)|#[0-9A-Fa-f]{6}\b)/g;

function inline(text: string, key = ''): ReactNode[] {
  return text.split(INLINE).map((part, i) => {
    const k = `${key}${i}`;
    if (!part) return null;
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={k}>{inline(part.slice(2, -2), k)}</strong>;
    if (part.startsWith('`') && part.endsWith('`')) {
      const code = part.slice(1, -1);
      return /^#[0-9A-Fa-f]{6}$/.test(code) ? <Chip key={k} hex={code} /> : <code key={k}>{code}</code>;
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) return <em key={k}>{inline(part.slice(1, -1), k)}</em>;
    const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (link) {
      const safe = /^(https?:|mailto:|#)/i.test(link[2]) ? link[2] : undefined;
      return (
        <a key={k} href={safe} target={safe?.startsWith('#') ? undefined : '_blank'} rel="noreferrer">
          {link[1]}
        </a>
      );
    }
    if (/^#[0-9A-Fa-f]{6}$/.test(part)) return <Chip key={k} hex={part} />;
    return <Fragment key={k}>{part}</Fragment>;
  });
}

function Chip({ hex }: { hex: string }) {
  return (
    <code className="md__hex">
      <i style={{ background: hex }} />
      {hex.toUpperCase()}
    </code>
  );
}

export interface Heading {
  id: string;
  text: string;
  level: number;
}

const anchor = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function headingsOf(src: string): Heading[] {
  return src
    .split(/\r?\n/)
    .map((l) => l.match(/^(#{2,3})\s+(.*)$/))
    .filter(Boolean)
    .map((m) => ({ level: m![1].length, text: m![2].trim(), id: anchor(m![2]) }));
}

export function Markdown({ source, skipTitle = false }: { source: string; skipTitle?: boolean }) {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const out: ReactNode[] = [];
  let i = 0;
  let first = true;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      const level = h[1].length;
      if (!(skipTitle && first && level === 1)) {
        const Tag = `h${Math.min(level + 1, 5)}` as 'h2';
        out.push(
          <Tag key={i} id={anchor(h[2])}>
            {inline(h[2], `h${i}`)}
          </Tag>,
        );
      }
      first = false;
      i++;
      continue;
    }
    first = false;
    if (/^(-{3,}|\*{3,})$/.test(line.trim())) {
      out.push(<hr key={i} />);
      i++;
      continue;
    }
    if (line.startsWith('>')) {
      const buf: string[] = [];
      while (i < lines.length && lines[i].startsWith('>')) buf.push(lines[i++].replace(/^>\s?/, ''));
      out.push(<blockquote key={i}>{inline(buf.join(' '), `q${i}`)}</blockquote>);
      continue;
    }
    const ul = /^\s*[-*]\s+/;
    const ol = /^\s*\d+[.)]\s+/;
    if (ul.test(line) || ol.test(line)) {
      const ordered = ol.test(line);
      const re = ordered ? ol : ul;
      const items: string[] = [];
      while (i < lines.length && re.test(lines[i])) items.push(lines[i++].replace(re, ''));
      const List = ordered ? 'ol' : 'ul';
      out.push(
        <List key={i}>
          {items.map((it, j) => (
            <li key={j}>{inline(it, `l${i}-${j}`)}</li>
          ))}
        </List>,
      );
      continue;
    }
    const buf: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|>|\s*[-*]\s+|\s*\d+[.)]\s+|-{3,}$)/.test(lines[i])) buf.push(lines[i++]);
    out.push(<p key={i}>{inline(buf.join(' '), `p${i}`)}</p>);
  }
  return <div className="md">{out}</div>;
}
