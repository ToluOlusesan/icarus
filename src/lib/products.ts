import type { Mode, ProductId } from '../types';

/**
 * Everything product-specific lives here: the shell theme, how each collection
 * behaves, group labels, and the copy on the graphic-design boards. Adding a
 * collection folder on disk works without touching this file (it shows up with
 * a prettified label); add an entry here only to name it, order it, or mark it
 * as light/dark paired.
 */

export interface GroupDef {
  id: string;
  label: string;
}

export interface CollectionDef {
  id: string;
  label: string;
  /** Light + dark theme pairs, from `lightmode/` and `darkmode/` sub-folders. */
  paired: boolean;
  /** `tile` for icons (dense grid), `wide` for scenes and hero art (large cards). */
  layout: 'tile' | 'wide';
  /** Singular noun for counts — "34 icons". */
  noun: string;
  /** Known sub-folders, in display order, with friendly labels. */
  groups?: GroupDef[];
  /** Ground single images start on, when it differs from the product default
   *  (e.g. white type lockups that vanish on light). */
  ground?: Mode;
}

export interface BoardCopy {
  announcement: { title: string; date: string; time: string; label: string; url: string };
  celebration: { title: string; kicker: string };
  /** The product wordmark is set inline between `before` and `after`. */
  statement: { before: string; after: string; kicker: string };
}

export interface ProductDef {
  id: ProductId;
  name: string;
  /** Page title, as in the concept — "Rise 3D Library". */
  library: string;
  /** One line for the welcome screen and search results. */
  tagline: string;
  /** Ground that single (unpaired) assets are judged on by default. */
  singleMode: Mode;
  /** Which variant the design boards use when an asset has both. */
  boardMode: Mode;
  /** `object-position` for the banner art inside its wide strip. */
  bannerPosition: string;
  /** Background of the welcome tile behind the product's mark. */
  tileGround: string;
  collections: CollectionDef[];
  boards: BoardCopy;
}

export const PRODUCTS: ProductDef[] = [
  {
    id: 'rise',
    name: 'Rise',
    library: 'Rise 3D Library',
    tagline: 'Savings, plans and investing',
    singleMode: 'light',
    boardMode: 'light',
    bannerPosition: '50% 38%',
    tileGround: 'linear-gradient(155deg, #3FC3CD 0%, #10AEBB 46%, #01949F 100%)',
    collections: [
      { id: 'app-icons', label: 'App icons', paired: true, layout: 'tile', noun: 'icon' },
      { id: 'icons', label: 'Icons', paired: false, layout: 'tile', noun: 'icon' },
      { id: 'illustrations', label: 'Illustrations', paired: false, layout: 'wide', noun: 'illustration' },
      {
        id: 'the-ascent',
        label: 'The Ascent',
        paired: false,
        layout: 'wide',
        noun: 'asset',
        ground: 'dark',
        groups: [
          { id: 'objects', label: '3D objects' },
          { id: 'glass-discs', label: 'Glass discs' },
          { id: 'scenes', label: 'Scenes & posters' },
          { id: 'banners', label: 'Banners' },
          { id: 'type-and-marks', label: 'Type & marks' },
        ],
      },
      {
        id: 'pitch-deck',
        label: 'Pitch deck',
        paired: false,
        layout: 'tile',
        noun: 'icon',
        groups: [
          { id: 'orange', label: 'Orange glass' },
          { id: 'teal', label: 'Teal glass' },
        ],
      },
      { id: 'backoffice', label: 'Backoffice', paired: false, layout: 'tile', noun: 'icon' },
    ],
    boards: {
      announcement: {
        title: 'What Nobody Tells You About Your First ₦1,000,000',
        date: '3rd September 2026',
        time: '7PM (WAT)',
        label: 'X Space',
        url: 'bit.ly/RISE0903',
      },
      celebration: { title: '500,000 Portfolios And Counting', kicker: 'Thank you for trusting us with it' },
      statement: { before: 'Patience Is A Strategy.', after: 'Makes It A Habit.', kicker: 'Investing, minus the drama' },
    },
  },
  {
    id: 'hisa',
    name: 'Hisa',
    library: 'Hisa 3D Library',
    tagline: 'Global and local stocks',
    singleMode: 'dark',
    boardMode: 'dark',
    bannerPosition: '50% 58%',
    tileGround: 'radial-gradient(120% 100% at 50% 0%, #17171A 0%, #000 60%)',
    collections: [
      {
        id: 'icons',
        label: 'Icons',
        paired: true,
        layout: 'tile',
        noun: 'icon',
        groups: [
          { id: 'finance', label: 'Finance & trading' },
          { id: 'sectors', label: 'Sectors' },
          { id: 'security', label: 'Security' },
          { id: 'status', label: 'Status & alerts' },
          { id: 'interface', label: 'Interface' },
        ],
      },
      {
        id: 'illustrations',
        label: 'Illustrations',
        paired: false,
        layout: 'wide',
        noun: 'illustration',
        groups: [
          { id: 'brand-coins', label: 'Brand coins' },
          { id: 'asset-stacks', label: 'Asset stacks' },
          { id: 'rewards-savings', label: 'Rewards & savings' },
          { id: 'financial-products', label: 'Financial products' },
          { id: 'market-narratives', label: 'Market narratives' },
          { id: 'lifestyle-campaigns', label: 'Lifestyle campaigns' },
          { id: 'decorative-accents', label: 'Decorative accents' },
        ],
      },
      {
        id: 'other-assets',
        label: 'Cards & coins',
        paired: false,
        layout: 'tile',
        noun: 'asset',
        groups: [
          { id: 'full-cards', label: 'Full cards' },
          { id: 'mini-cards-light', label: 'Mini cards · light' },
          { id: 'mini-cards-dark', label: 'Mini cards · dark' },
          { id: 'card-tokens', label: 'Card tokens' },
          { id: 'coins-and-crypto', label: 'Coins & crypto' },
        ],
      },
      { id: 'social-media', label: 'Social media', paired: false, layout: 'tile', noun: 'icon' },
    ],
    boards: {
      announcement: {
        title: 'How To Own Apple, Amazon And Nvidia From Lagos',
        date: '17th November 2026',
        time: '6PM (WAT)',
        label: 'X Space',
        url: 'bit.ly/HISA1117',
      },
      celebration: { title: '100,000 Investors Now Own A Slice Of Wall Street', kicker: 'Thank you for building with us' },
      statement: { before: 'Global Stocks. Local Wallet.', after: 'Brings Them Together.', kicker: 'The companies you use, in your portfolio' },
    },
  },
  {
    id: 'assetbase',
    name: 'Assetbase',
    library: 'Assetbase 3D Library',
    tagline: 'Liquidity, watchlists and wallets',
    singleMode: 'dark',
    boardMode: 'dark',
    bannerPosition: '50% 52%',
    tileGround: '#0B0805',
    collections: [
      { id: 'icons', label: 'Icons', paired: false, layout: 'tile', noun: 'icon' },
      { id: 'illustrations', label: 'Illustrations', paired: false, layout: 'wide', noun: 'illustration' },
    ],
    boards: {
      announcement: {
        title: 'Inside Assetbase: Liquidity For Every Asset You Hold',
        date: '28th October 2026',
        time: '5PM (WAT)',
        label: 'Live',
        url: 'bit.ly/ASSETBASE1028',
      },
      celebration: { title: '₦10 Billion In Liquidity, Unlocked', kicker: 'Thank you for trading with us' },
      statement: { before: 'Every Asset. One Base.', after: 'Keeps It Simple.', kicker: 'Hold, watch and move — in one place' },
    },
  },
];

const BY_ID = Object.fromEntries(PRODUCTS.map((p) => [p.id, p])) as Record<ProductId, ProductDef>;
export const productDef = (id: ProductId): ProductDef => BY_ID[id];
export const isProduct = (s: string | undefined): s is ProductId => !!s && s in BY_ID;
