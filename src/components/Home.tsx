import { useEffect, useState, type ComponentType } from 'react';
import {
  AnnouncementFilled,
  ArchiveFilled,
  ComputerFilled,
  DocFilled,
  EmojiFilled,
  FootFilled,
  Game2Filled,
  HeartFilled,
  LayoutFilled,
} from '@mingcute/react/core-filled';
import type { IconProps } from '@mingcute/react';
import { PRODUCTS } from '../lib/products';
import { format, navigate } from '../lib/router';
import { signOut, type Session } from '../lib/shelf';
import { ProductTile } from './ProductTile';

type Cluster = 'assets' | 'templates' | 'resources';

/** The colour glyphs spilling off each pill, back to front at turn 0. */
const CLUSTERS: Record<Cluster, { icon: ComponentType<IconProps>; color: string }[]> = {
  assets: [
    { icon: ComputerFilled, color: '#36B6C9' },
    { icon: ArchiveFilled, color: '#9E7CF4' },
    { icon: Game2Filled, color: '#3D9BF2' },
  ],
  templates: [
    { icon: DocFilled, color: '#4FD18B' },
    { icon: LayoutFilled, color: '#E35BD0' },
    { icon: AnnouncementFilled, color: '#F7A531' },
  ],
  resources: [
    { icon: EmojiFilled, color: '#8ACB3A' },
    { icon: HeartFilled, color: '#F25C5C' },
  ],
};

/** A counter that ticks every `ms`, or never when the viewer asks for reduced motion. */
function useBeat(ms: number) {
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => setBeat((b) => b + 1), ms);
    return () => clearInterval(id);
  }, [ms]);
  return beat;
}

/**
 * A word in the welcome line, set in a soft pill with a cluster of icons
 * spilling off one end. The icons cycle: each turn every glyph steps to the
 * next slot (slots are placed per cluster in CSS), so they take turns in front.
 * The wrapper carries the colour, since MingCute icons pin their own to currentColor.
 */
function Pill({ name, side, turn }: { name: Cluster; side: 'start' | 'end'; turn: number }) {
  const glyphs = CLUSTERS[name];
  return (
    <span className={`pill pill--${side} pill--${name}`}>
      <span className="pill__art" aria-hidden="true">
        {glyphs.map(({ icon: Icon, color }, i) => (
          <span key={i} className="pill__i" data-slot={(i + turn) % glyphs.length} style={{ color }}>
            <Icon size={26} />
          </span>
        ))}
      </span>
      {name}
    </span>
  );
}

/** The welcome screen: pick a product. 1–3 jump straight in, / searches everything. */
export function Home({ onSearch, session }: { onSearch: () => void; session: Session }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as HTMLElement | null)?.closest('input, textarea')) return;
      const p = PRODUCTS[Number(e.key) - 1];
      if (p) navigate({ view: 'library', product: p.id });
      else if (e.key === '/') {
        e.preventDefault();
        onSearch();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onSearch]);

  // Each cluster cycles every three beats, one beat after the cluster before it.
  const beat = useBeat(1000);
  const turn = (k: number) => Math.floor((beat + k) / 3);

  return (
    <div className="home">
      <div className="home__who">
        {session.role === 'studio' ? (
          <a className="home__studio" href="#/admin">
            Studio · {session.name}
          </a>
        ) : (
          <span>Viewing as guest</span>
        )}
        <button onClick={() => signOut()}>Sign out</button>
      </div>
      <main className="home__center">
        <h1 className="home__title">Welcome to Icarus</h1>
        <p className="home__lede">
          A single home to download the{' '}
          <Pill name="assets" side="start" turn={turn(0)} />, find the{' '}
          <Pill name="templates" side="end" turn={turn(1)} />,<br /> and source out the{' '}
          <Pill name="resources" side="start" turn={turn(2)} />{' '}
          that keep our work moving.
        </p>

        <nav className="home__tiles" aria-label="Products">
          {PRODUCTS.map((p, i) => (
            <a
              key={p.id}
              className={`home__tile home__tile--${p.id}`}
              href={format({ view: 'library', product: p.id })}
              style={{ animationDelay: `${120 + i * 70}ms` }}
            >
              <ProductTile product={p.id} size={180} />
              <span className="home__name">{p.name}</span>
            </a>
          ))}
        </nav>
      </main>

      <footer className="home__foot">
        <FootFilled size={18} />
        Your stop point for all assets across our product ecosystem
      </footer>
    </div>
  );
}
