import { useEffect, type ComponentType } from 'react';
import { History2Regular, Home2Regular, Key1Regular, PaletteRegular, Upload2Regular } from '@mingcute/react/core-regular';
import type { IconProps } from '@mingcute/react';
import { PRODUCTS } from '../../lib/products';
import { productCount } from '../../lib/catalog';
import { format, type Route, type StudioPage } from '../../lib/router';
import { signOut, type Session } from '../../lib/shelf';
import type { FlagsApi } from '../../lib/flags';
import { ProductTile } from '../ProductTile';
import { StudioHome } from './StudioHome';
import { Upload } from './Upload';
import { BrandEditor } from './BrandEditor';
import { History } from './History';
import { AccessPage } from './Access';
import { useToast } from './ui';

type StudioRoute = Extract<Route, { view: 'admin' }>;

const NAV: { page: StudioPage; label: string; icon: ComponentType<IconProps> }[] = [
  { page: 'home', label: 'Home', icon: Home2Regular },
  { page: 'upload', label: 'Upload', icon: Upload2Regular },
  { page: 'brand', label: 'Brand categories', icon: PaletteRegular },
  { page: 'history', label: 'History', icon: History2Regular },
  { page: 'access', label: 'Access', icon: Key1Regular },
];

/**
 * Icarus Studio — where our team uploads 3D assets, fills the brand
 * categories, undoes changes and manages the two passwords. No approval step:
 * changes go live as soon as they're published, and History can undo them.
 */
export function Studio({ route, session, flagsApi }: { route: StudioRoute; session: Session; flagsApi: FlagsApi }) {
  const toast = useToast();
  const flagCount = Object.keys(flagsApi.flags).length;
  const name = session.name ?? 'Studio';

  useEffect(() => {
    document.title = `Icarus Studio — ${NAV.find((n) => n.page === route.page)?.label}`;
    return () => void (document.title = 'Icarus');
  }, [route.page]);

  let page;
  switch (route.page) {
    case 'upload':
      page = <Upload draftId={route.item} toast={toast.show} />;
      break;
    case 'brand':
      page = <BrandEditor product={route.product!} category={route.category!} item={route.item} toast={toast.show} />;
      break;
    case 'history':
      page = <History flagsApi={flagsApi} toast={toast.show} />;
      break;
    case 'access':
      page = <AccessPage me={name} toast={toast.show} />;
      break;
    default:
      page = <StudioHome name={name} flagsApi={flagsApi} toast={toast.show} />;
  }

  return (
    <div className="studio">
      <aside className="studio__side">
        <a className="studio__brand" href={format({ view: 'admin', page: 'home' })}>
          <span className="studio__word">Icarus</span>
          <span className="studio__pill">Studio</span>
        </a>
        <nav aria-label="Studio" className="studio__nav">
          {NAV.map(({ page: p, label, icon: Icon }) => (
            <a
              key={p}
              className={`snav ${route.page === p ? 'is-on' : ''}`}
              aria-current={route.page === p ? 'page' : undefined}
              href={format(p === 'brand' ? { view: 'admin', page: p, product: route.product ?? 'rise', category: route.category ?? 'merch' } : { view: 'admin', page: p })}
            >
              <Icon size={18} />
              {label}
              {p === 'history' && flagCount > 0 && (
                <span className="snav__badge" title={`${flagCount} flag${flagCount === 1 ? '' : 's'} from viewers`}>
                  {flagCount}
                </span>
              )}
            </a>
          ))}
        </nav>
        <div className="studio__products">
          <span className="studio__label">Products</span>
          {PRODUCTS.map((p) => (
            <a key={p.id} className="sprod" href={format({ view: 'library', product: p.id })} title={`Open the ${p.name} library`}>
              <ProductTile product={p.id} size={24} />
              {p.name}
              <span>{productCount(p.id)}</span>
            </a>
          ))}
        </div>
        <div className="studio__me">
          <span className="studio__avatar">{name[0]?.toUpperCase()}</span>
          <span className="studio__who">
            <b>{name}</b>
            <small>Signed in to Studio</small>
          </span>
          <button className="studio__out" onClick={() => signOut().then(() => (location.hash = '#/'))}>
            Sign out
          </button>
        </div>
      </aside>
      <main className="studio__main">{page}</main>
      {toast.node}
    </div>
  );
}
