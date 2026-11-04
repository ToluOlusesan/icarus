import { BrightnessRegular, LayersRegular, Settings6Regular } from '@mingcute/react/core-regular';
import { SparklesFilled } from '@mingcute/react/core-filled';
import type { Asset, Mode, ProductId } from '../../types';
import { uiTheme } from '../../lib/theme';
import { thumbFor } from '../../lib/catalog';
import { productDef } from '../../lib/products';

/**
 * Product context frames, rendered inside the phone shell in either theme. The
 * chrome is deliberately black / white / grey so the asset is the only thing
 * carrying colour. The hero art reads `--art-scale` / `--art-rot` from the
 * stage, so the panel's transform controls apply here as well as on boards.
 */
export interface FrameProps {
  asset: Asset;
  mode: Mode;
  product: ProductId;
}

/* A neutral rounded app-icon tile that lets the asset read as a launcher icon. */
function IconTile({ asset, mode, size = 56 }: { asset: Asset; mode: Mode; size?: number }) {
  const bg = mode === 'dark' ? 'linear-gradient(160deg, #23252b, #141518)' : 'linear-gradient(160deg, #ffffff, #eceef1)';
  return (
    <div className="tile" style={{ width: size, height: size, background: bg, borderRadius: size * 0.27 }}>
      <img src={thumbFor(asset, mode)} alt="" />
    </div>
  );
}

/* =========================================================
   1. SPOTLIGHT — full-bleed hero with pinned CTA
   ========================================================= */
export function SpotlightFrame({ asset, mode }: FrameProps) {
  const t = uiTheme(mode);
  const dark = mode === 'dark';
  return (
    <div className="frame" style={{ background: t.bg, color: t.ink }}>
      <div className="sp">
        <span
          className="sp__spot"
          style={{
            background: dark
              ? 'radial-gradient(circle, rgba(255,255,255,.14), transparent 62%)'
              : 'radial-gradient(circle, rgba(0,0,0,.06), transparent 62%)',
          }}
        />
        <img className="sp__asset" src={thumbFor(asset, mode)} alt="" />
        <span
          className="sp__shadow"
          style={{
            background: dark
              ? 'radial-gradient(ellipse, rgba(255,255,255,.1), transparent 70%)'
              : 'radial-gradient(ellipse, rgba(0,0,0,.14), transparent 70%)',
          }}
        />
      </div>
      <div className="sp__copy">
        <div className="sp__title" style={{ color: t.ink }}>Say hello to your new favourite</div>
        <div className="sp__body" style={{ color: t.sub }}>
          A crafted little detail that makes the whole thing feel considered.
        </div>
      </div>
      <button className="app-cta app-cta--pinned" style={{ background: t.cta, color: t.ctaInk }}>
        Get started
      </button>
    </div>
  );
}

/* =========================================================
   2. INFO PAGE — asset in the top corner, copy + feature list
   ========================================================= */
export function InfoFrame({ asset, mode }: FrameProps) {
  const t = uiTheme(mode);
  const chip = mode === 'dark' ? '#1B1C1F' : '#F1F2F4';
  const rows = [
    { Icon: Settings6Regular, title: 'Arrange it your way', sub: 'Move things around until the order feels right to you.' },
    { Icon: LayersRegular, title: 'Grows as you go', sub: 'Add as much as you like — it scales without clutter.' },
    { Icon: BrightnessRegular, title: 'Reads well anywhere', sub: 'Tuned for light and dark, at every size.' },
  ];
  return (
    <div className="frame" style={{ background: t.bg, color: t.ink }}>
      <div className="info">
        <div className="info__icon">
          <img src={thumbFor(asset, mode)} alt="" />
        </div>
        <div className="info__title" style={{ color: t.ink }}>Made to fit the way you work</div>
        <div className="info__body" style={{ color: t.sub }}>
          A handful of small touches that add up to something that just feels right.
        </div>
        <div className="info__rows">
          {rows.map(({ Icon, title, sub }, i) => (
            <div key={i} className="info__row">
              <span className="info__ricon" style={{ background: chip, color: t.sub }}>
                <Icon size={16} />
              </span>
              <div className="info__rbody">
                <div className="info__rtitle" style={{ color: t.ink }}>{title}</div>
                <div className="info__rsub" style={{ color: t.sub }}>{sub}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <button className="app-cta app-cta--pinned" style={{ background: t.cta, color: t.ctaInk }}>
        Continue
      </button>
    </div>
  );
}

/* =========================================================
   3. NOTIFICATION — banner over a dimmed screen
   ========================================================= */
export function NotificationFrame({ asset, mode, product }: FrameProps) {
  const t = uiTheme(mode);
  const dark = mode === 'dark';
  const block = dark ? '#0C0D0F' : '#E9EBEE';
  return (
    <div className="frame" style={{ background: dark ? '#000' : '#DFE2E7' }}>
      <div className="nt__bg">
        <div className="nt__block" style={{ background: block }} />
        <div className="nt__block nt__block--sm" style={{ background: block }} />
      </div>
      <div className="nt__banner nt__banner--ghost" style={{ background: dark ? '#141517' : '#fff' }} />
      <div
        className="nt__banner"
        style={{ background: dark ? '#1B1C1F' : '#fff', boxShadow: dark ? 'none' : '0 14px 36px -14px rgba(20,22,26,.32)' }}
      >
        <span className="nt__glyph">
          <IconTile asset={asset} mode={mode} size={40} />
        </span>
        <div className="nt__body">
          <div className="nt__title" style={{ color: t.ink }}>{productDef(product).name}</div>
          <div className="nt__msg" style={{ color: t.sub }}>Your “{asset.name}” is ready to preview.</div>
        </div>
        <span className="nt__time" style={{ color: t.faint }}>now</span>
      </div>
    </div>
  );
}

/* =========================================================
   4. ACHIEVEMENT — celebratory unlock card
   ========================================================= */
export function AchievementFrame({ asset, mode }: FrameProps) {
  const t = uiTheme(mode);
  const dark = mode === 'dark';
  const rays = dark
    ? 'repeating-conic-gradient(from 0deg, rgba(255,255,255,.07) 0deg 5deg, transparent 5deg 12deg)'
    : 'repeating-conic-gradient(from 0deg, rgba(0,0,0,.05) 0deg 5deg, transparent 5deg 12deg)';
  return (
    <div className="frame" style={{ background: dark ? '#000' : '#E6E8EC', display: 'grid', placeItems: 'center', padding: 20 }}>
      <div className="ac__card" style={{ background: t.card, borderColor: t.line }}>
        <div className="ac__art">
          <span className="ac__rays" style={{ background: rays }} />
          <span className="ac__disc" style={{ background: dark ? '#1B1C1F' : '#F1F2F4' }} />
          <img src={thumbFor(asset, mode)} alt="" />
        </div>
        <div className="ac__eyebrow" style={{ color: t.faint }}>
          <SparklesFilled size={13} /> Unlocked
        </div>
        <div className="ac__title" style={{ color: t.ink }}>New item earned</div>
        <div className="ac__text" style={{ color: t.sub }}>Nice work — it’s been added to your collection.</div>
        <button className="app-cta" style={{ background: t.cta, color: t.ctaInk, width: '100%' }}>
          Claim
        </button>
      </div>
    </div>
  );
}

/* =========================================================
   5. ICON SIZES — rendered without the device shell
   ========================================================= */
export function RulerPanel({ asset, mode }: FrameProps) {
  const dark = mode === 'dark';
  return (
    <div className="ruler-wrap">
      <div className="ruler" style={{ background: dark ? '#000' : '#F3F4F5', borderColor: dark ? '#1B1C1E' : '#E6E8EA' }}>
        {[24, 40, 64].map((px) => (
          <div key={px} className="ruler__cell" style={{ color: '#8A9097' }}>
            <img src={thumbFor(asset, mode)} width={px} height={px} alt="" style={{ objectFit: 'contain' }} />
            <span className="ruler__line" style={{ width: px, background: 'currentColor' }} />
            <span className="ruler__label">{px}px</span>
          </div>
        ))}
      </div>
      <div className="ruler__caption">True pixel size · legibility check · {dark ? 'on black' : 'on neutral'}</div>
    </div>
  );
}

export const DEVICE_FRAMES = {
  spotlight: SpotlightFrame,
  info: InfoFrame,
  notification: NotificationFrame,
  achievement: AchievementFrame,
} as const;
