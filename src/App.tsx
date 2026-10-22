import { useEffect, useState } from 'react';
import { Warning, X } from '@phosphor-icons/react';
import { Home } from './components/Home';
import { ProductShell } from './components/ProductShell';
import { SearchPalette } from './components/SearchPalette';
import { useRoute } from './lib/router';
import { useFlags } from './lib/flags';

/** Browser chrome colour per screen, matching each product's shell ground. */
const THEME_COLOR = { home: '#151515', rise: '#001117', hisa: '#000000', assetbase: '#151515' } as const;

export default function App() {
  const route = useRoute();
  const flagsApi = useFlags();
  const [searching, setSearching] = useState(false);
  const product = route.view === 'home' ? undefined : route.product;

  // The product owns the shell theme: every token in styles.css is overridden
  // under :root[data-product=…], so one attribute re-skins the whole app.
  useEffect(() => {
    document.documentElement.dataset.product = product ?? 'icarus';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[product ?? 'home']);
  }, [product]);

  // ⌘K / Ctrl+K searches everything, from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearching((s) => !s);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      {route.view === 'home' ? (
        <Home onSearch={() => setSearching(true)} />
      ) : (
        <ProductShell route={route} flagsApi={flagsApi} onSearch={() => setSearching(true)} />
      )}

      {searching && <SearchPalette scope={product} onClose={() => setSearching(false)} />}

      {flagsApi.syncError && (
        <div className="toast" role="alert">
          <Warning size={16} weight="bold" />
          {flagsApi.syncError}
          <button className="toast__close" title="Dismiss" onClick={flagsApi.dismissError}>
            <X size={14} weight="bold" />
          </button>
        </div>
      )}
    </>
  );
}
