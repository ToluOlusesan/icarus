// Artifacts for the Studio design: hoodie and cap mockups, guideline deck
// pages (rendered into one PDF per product) and print-ready artwork sheets.
import { FONT, esc, image, logoAt, readableOn, scene, svgDoc, textLines, tint, wrap } from './art.mjs';

/* ---------- merch (1200 × 900) ---------- */

export function hoodie({ logo, garment, logoInk, ground }) {
  const body =
    'M470 200 Q600 238 730 200 L838 242 Q884 262 892 322 L932 640 L862 656 L816 362 L816 790 Q600 806 384 790 L384 362 L338 656 L268 640 L308 322 Q316 262 362 242 Z';
  return scene(
    ground,
    `<g filter="url(#lift)">
       <path d="M462 262 C440 110 760 110 738 262 Z" fill="${tint(garment, -0.22)}"/>
       <path d="${body}" fill="${garment}"/>
       <path d="${body}" fill="url(#drape)"/>
       <path d="M492 204 C512 300 688 300 708 204 C676 256 524 256 492 204 Z" fill="${tint(garment, -0.4)}"/>
       <path d="M562 268 L554 372 M638 268 L646 372" stroke="${tint(garment, 0.35)}" stroke-width="5" stroke-linecap="round"/>
       <circle cx="554" cy="376" r="6" fill="${tint(garment, 0.35)}"/>
       <circle cx="646" cy="376" r="6" fill="${tint(garment, 0.35)}"/>
       <path d="M468 604 L732 604 L764 734 L436 734 Z" fill="${tint(garment, -0.06)}" stroke="${tint(garment, -0.16)}" stroke-width="2.5"/>
       <path d="M268 640 L338 656 L332 690 L262 674 Z M932 640 L862 656 L868 690 L938 674 Z" fill="${tint(garment, -0.1)}"/>
       <path d="M386 770 Q600 786 814 770" stroke="${tint(garment, -0.14)}" stroke-width="3" fill="none"/>
       ${logoAt(logo, logoInk, 600, 470, Math.min(220, 66 * logo.aspect))}
     </g>`,
    { floorY: 812, floorW: 320 },
  );
}

export function cap({ logo, color, logoInk, ground }) {
  const crown = 'M432 592 C420 420 522 330 652 334 C782 340 842 450 830 592 Q632 612 432 592 Z';
  return scene(
    ground,
    `<g filter="url(#lift)">
       <path d="M446 584 Q330 588 248 630 Q236 648 270 652 Q372 644 486 612 Z" fill="${tint(color, -0.2)}"/>
       <path d="M446 584 Q330 588 248 630 Q300 622 470 600 Z" fill="${tint(color, 0.08)}"/>
       <path d="${crown}" fill="${color}"/>
       <path d="${crown}" fill="url(#dome)"/>
       <path d="M652 336 Q594 450 604 598 M652 336 Q722 450 742 596 M652 336 Q540 380 500 590" stroke="${tint(color, -0.2)}" stroke-width="2.5" fill="none" opacity=".75"/>
       <ellipse cx="652" cy="333" rx="16" ry="8" fill="${tint(color, -0.12)}"/>
       <path d="M436 594 Q632 616 830 594" stroke="${tint(color, -0.28)}" stroke-width="5" fill="none"/>
       ${logoAt(logo, logoInk, 548, 492, Math.min(150, 52 * logo.aspect), 'transform="rotate(-8 548 492)"')}
     </g>`,
    { floorY: 676, floorW: 300 },
  );
}

/* ---------- guideline deck (1600 × 900 pages) ---------- */

export const DECK_W = 1600;
export const DECK_H = 900;

export function deckCover({ logo, palette, title, sub, hero }) {
  const lines = wrap(title, 14);
  return svgDoc(
    DECK_W,
    DECK_H,
    `<rect width="${DECK_W}" height="${DECK_H}" fill="url(#g)"/>
     <circle cx="1180" cy="460" r="340" fill="${palette.primary}" opacity=".22" filter="url(#b)"/>
     ${image(hero, 820, 120, 680, 680)}
     ${logoAt(logo, '#FFFFFF', 110 + Math.min(260, 64 * logo.aspect) / 2, 150, Math.min(260, 64 * logo.aspect))}
     ${textLines(lines, 110, 600 - (lines.length - 1) * 104, 96, 104, 'font-weight="700" fill="#FFFFFF" letter-spacing="-2.5"')}
     <text x="110" y="680" font-family="${FONT}" font-size="26" fill="rgba(255,255,255,.7)">${esc(sub)}</text>`,
    `<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${tint(palette.dark, 0.06)}"/><stop offset="1" stop-color="${tint(palette.primary, -0.55)}"/></linearGradient>
     <filter id="b" color-interpolation-filters="sRGB" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="90"/></filter>`,
  );
}

/** A text page: kicker, title, bullets on the left; optional art on the right. */
export function deckPage({ logo, palette, light = false, kicker, title, lines = [], art = '', pageNo, total }) {
  const bg = light ? palette.light : palette.dark;
  const ink = light ? palette.dark : '#FFFFFF';
  const dim = light ? tint(palette.dark, 0.3) : 'rgba(255,255,255,.7)';
  let y = 340;
  const body = lines
    .map((l) => {
      const wrapped = wrap(l, art ? 44 : 84);
      const out = textLines(wrapped.map((w, i) => (i ? '    ' + w : '•  ' + w)), 110, y, 27, 40, `fill="${dim}"`);
      y += wrapped.length * 40 + 24;
      return out;
    })
    .join('');
  return svgDoc(
    DECK_W,
    DECK_H,
    `<rect width="${DECK_W}" height="${DECK_H}" fill="${bg}"/>
     ${art}
     <text x="110" y="150" font-family="${FONT}" font-size="20" font-weight="600" letter-spacing="4" fill="${light ? palette.primary : palette.accent}">${esc(kicker.toUpperCase())}</text>
     ${textLines(wrap(title, 26), 110, 234, 64, 72, `font-weight="700" fill="${ink}" letter-spacing="-1.5"`)}
     ${body}
     ${logoAt(logo, ink, 110 + 45, 830, 90, 'opacity=".5"')}
     <text x="${DECK_W - 110}" y="838" text-anchor="end" font-family="${FONT}" font-size="18" fill="${dim}">${pageNo} / ${total}</text>`,
  );
}

export function deckLogoArt({ logo, palette }) {
  const panel = (y, bg, fg) =>
    `<rect x="980" y="${y}" width="510" height="190" rx="22" fill="${bg}" stroke="rgba(255,255,255,.08)"/>${logoAt(logo, fg, 1235, y + 95, Math.min(300, 80 * logo.aspect))}`;
  return panel(140, palette.primary, readableOn(palette.primary)) + panel(350, '#000000', '#FFFFFF') + panel(560, palette.light, palette.dark);
}

export function deckClearSpaceArt({ logo, palette }) {
  const lw = 420;
  const lh = lw / logo.aspect;
  const cx = 1235;
  const cy = 440;
  const pad = Math.max(lh * 0.5, 30);
  return `<rect x="980" y="140" width="510" height="600" rx="22" fill="${palette.light}"/>
    <rect x="${cx - lw / 2 - pad}" y="${cy - lh / 2 - pad}" width="${lw + pad * 2}" height="${lh + pad * 2}" fill="${palette.primary}" fill-opacity=".08" stroke="${palette.primary}" stroke-width="2" stroke-dasharray="9 7"/>
    ${logoAt(logo, palette.dark, cx, cy, lw)}
    <text x="${cx}" y="${cy + lh / 2 + pad + 50}" text-anchor="middle" font-family="${FONT}" font-size="20" fill="${palette.dark}" opacity=".65">x = ½ logo height on every side</text>`;
}

export function deckSwatchArt({ swatches }) {
  return swatches
    .slice(0, 6)
    .map((s, i) => {
      const x = 980 + (i % 2) * 260;
      const y = 140 + Math.floor(i / 2) * 210;
      return `<rect x="${x}" y="${y}" width="240" height="190" rx="20" fill="${s.hex}" stroke="rgba(128,128,128,.25)"/>
        <text x="${x + 22}" y="${y + 138}" font-family="${FONT}" font-size="22" font-weight="700" fill="${readableOn(s.hex)}">${esc(s.name)}</text>
        <text x="${x + 22}" y="${y + 168}" font-family="${FONT}" font-size="18" fill="${readableOn(s.hex)}" opacity=".75">${s.hex}</text>`;
    })
    .join('');
}

export function deckTypeArt({ palette }) {
  const row = (y, size, weight, label) =>
    `<text x="1000" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="#FFFFFF">${esc(label)}</text>`;
  return `<rect x="980" y="140" width="510" height="600" rx="22" fill="${tint(palette.dark, 0.06)}" stroke="rgba(255,255,255,.08)"/>
    ${row(250, 96, 700, 'Aa')}
    ${row(330, 30, 700, 'Headline · Bold 700')}
    ${row(390, 24, 600, 'Label · Semibold 600')}
    ${row(450, 22, 400, 'Body · Regular 400')}
    <text x="1000" y="700" font-family="${FONT}" font-size="16" fill="rgba(255,255,255,.5)">Weights shown in the system font; files in Brand Kits › Typography</text>`;
}

export function deckHeroArt(uris) {
  return uris
    .filter(Boolean)
    .slice(0, 3)
    .map((u, i) => image(u, 980 + (i % 2) * 230, 120 + i * 200, 290, 290))
    .join('');
}

/* ---------- print-ready artwork sheet (300 dpi) ---------- */

export const PRINT_W = 2480;
export const PRINT_H = 1754;

export function printSheet({ logo, ink, ground = '#FFFFFF', label, widthMm }) {
  const lw = Math.min(1700, (widthMm / 25.4) * 300);
  const m = (x, y, dx, dy) => `<path d="M${x} ${y + dy * 40} V${y + dy * 120} M${x + dx * 40} ${y} H${x + dx * 120}" stroke="#000" stroke-width="3"/>`;
  return svgDoc(
    PRINT_W,
    PRINT_H,
    `<rect width="${PRINT_W}" height="${PRINT_H}" fill="#FFFFFF"/>
     <rect x="160" y="160" width="${PRINT_W - 320}" height="${PRINT_H - 320}" fill="${ground}"/>
     ${m(160, 160, -1, -1)}${m(PRINT_W - 160, 160, 1, -1)}${m(160, PRINT_H - 160, -1, 1)}${m(PRINT_W - 160, PRINT_H - 160, 1, 1)}
     ${logoAt(logo, ink, PRINT_W / 2, PRINT_H / 2, lw)}
     <text x="${PRINT_W / 2}" y="${PRINT_H - 70}" text-anchor="middle" font-family="${FONT}" font-size="38" fill="#666">${esc(label)} · logo ${widthMm} mm wide · ink ${ink.toUpperCase()} · 300 dpi</text>`,
  );
}
