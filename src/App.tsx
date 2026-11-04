import { useEffect, useState } from 'react';
import { CloseRegular } from '@mingcute/react/core-regular';
import { WarningFilled } from '@mingcute/react/core-filled';
import { Home } from './components/Home';
import { ProductShell } from './components/ProductShell';
import { SearchPalette } from './components/SearchPalette';
import { SignIn } from './components/SignIn';
import { Studio } from './components/studio/Studio';
import { useRoute } from './lib/router';
import { useFlags } from './lib/flags';
import { applyLibrary, useCatalog } from './lib/catalog';
import { getLibrary, useSession } from './lib/shelf';

/** Browser chrome colour per screen, matching each product's shell ground. */
const THEME_COLOR = { home: '#171717', rise: '#001117', hisa: '#0D0D0D', assetbase: '#151515' } as const;

export default function App() {
  const route = useRoute();
  const session = useSession();
  const signedIn = !!session?.role;
  const studioRoute = route.view === 'admin';
  const allowed = signedIn && (!studioRoute || session!.role === 'studio');
  const flagsApi = useFlags(signedIn);
  const [searching, setSearching] = useState(false);
  useCatalog();

  // Studio's 3D uploads live in an overlay merged over images/ — load it once
  // signed in, before showing the library.
  const [libraryReady, setLibraryReady] = useState(false);
  useEffect(() => {
    if (!signedIn) return setLibraryReady(false);
    getLibrary()
      .then(applyLibrary)
      .catch(() => {})
      .finally(() => setLibraryReady(true));
  }, [signedIn]);

  const product = !allowed || route.view === 'home' || route.view === 'admin' ? undefined : route.product;

  // The product owns the shell theme: every token in styles.css is overridden
  // under :root[data-product=…], so one attribute re-skins the whole app.
  // Studio stays neutral.
  useEffect(() => {
    document.documentElement.dataset.product = product ?? 'icarus';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[product ?? 'home']);
  }, [product]);

  // ⌘K / Ctrl+K searches everything, from anywhere in the library.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !location.hash.startsWith('#/admin') && document.querySelector('.home, .browse, .product')) {
        e.preventDefault();
        setSearching((s) => !s);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (session === undefined || (signedIn && !libraryReady)) return <div className="boot" />;
  if (!allowed) return <SignIn needStudio={signedIn && studioRoute} />;

  return (
    <>
      {route.view === 'home' ? (
        <Home onSearch={() => setSearching(true)} session={session!} />
      ) : route.view === 'admin' ? (
        <Studio route={route} session={session!} flagsApi={flagsApi} />
      ) : (
        <ProductShell route={route} flagsApi={flagsApi} onSearch={() => setSearching(true)} />
      )}

      {searching && <SearchPalette scope={product} onClose={() => setSearching(false)} />}

      {flagsApi.syncError && !studioRoute && (
        <div className="toast" role="alert">
          <WarningFilled size={16} />
          {flagsApi.syncError}
          <button className="toast__close" title="Dismiss" onClick={flagsApi.dismissError}>
            <CloseRegular size={14} />
          </button>
        </div>
      )}
    </>
  );
}
