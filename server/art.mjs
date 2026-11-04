// Generated brand artifacts: merch mockups, kit sheets, social templates and
// guideline covers, drawn as SVG and rasterised with sharp. Everything is
// built from each product's own logo, palette and 3D renders in images/, so
// re-running the seed after a brand change re-skins every artifact.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

export const FONT = "'Segoe UI', 'Helvetica Neue', Arial, sans-serif";

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* ---------- logos ---------- */

export function readLogo(imagesDir, product) {
  const raw = fs.readFileSync(path.join(imagesDir, product, 'brand', 'logo.svg'), 'utf8');
  const vb = raw.match(/viewBox="([^"]+)"/)?.[1] ?? '0 0 100 30';
  const [, , w, h] = vb.split(/\s+/).map(Number);
  const inner = raw.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  return { vb, w, h, inner, aspect: w / h };
}

const ink = (inner, color) => inner.replace(/fill="(?!none)[^"]*"/g, `fill="${color}"`);

/**
 * The logo centred on (cx, cy) at `width`. Drawn as a transformed group, not a
 * nested <svg>: librsvg composites a nested viewport inside a filtered group
 * as a visible band across the whole shape.
 */
export function logoAt(logo, color, cx, cy, width, extra = '') {
  const [minX, minY] = logo.vb.split(/\s+/).map(Number);
  const k = width / logo.w;
  const h = width / logo.aspect;
  return `<g ${extra}><g transform="translate(${cx - width / 2} ${cy - h / 2}) scale(${k}) translate(${-minX} ${-minY})">${ink(logo.inner, color)}</g></g>`;
}

/** A standalone, recoloured logo file. */
export function logoFile(logo, color, width) {
  const size = width ? ` width="${width}" height="${Math.round(width / logo.aspect)}"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${logo.vb}"${size} fill="none">${ink(logo.inner, color)}</svg>\n`;
}

/* ---------- raster helpers ---------- */

const cache = new Map();
/** A 3D render from images/, downsized and inlined as a data URI. */
export async function render3d(imagesDir, rel, size = 420) {
  const key = `${rel}@${size}`;
  if (cache.has(key)) return cache.get(key);
  const file = path.join(imagesDir, rel);
  if (!fs.existsSync(file)) return null;
  const buf = await sharp(file).resize(size, size, { fit: 'inside', withoutEnlargement: true }).png().toBuffer();
  const uri = `data:image/png;base64,${buf.toString('base64')}`;
  cache.set(key, uri);
  return uri;
}

export async function photo(file, width) {
  if (!fs.existsSync(file)) return null;
  const buf = await sharp(file).resize({ width, withoutEnlargement: true }).jpeg({ quality: 84 }).toBuffer();
  return `data:image/jpeg;base64,${buf.toString('base64')}`;
}

export const bufUri = (buf, type = 'image/png') => `data:${type};base64,${buf.toString('base64')}`;

export const image = (uri, x, y, w, h, extra = '') =>
  uri ? `<image x="${x}" y="${y}" width="${w}" height="${h}" xlink:href="${uri}" preserveAspectRatio="xMidYMid meet" ${extra}/>` : '';

export const svgDoc = (w, h, body, defs = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs}</defs>${body}</svg>`;

/**
 * Rasterise to JPEG with a little dither. Soft shading on dark fabric spans
 * only a handful of 8-bit levels and bands visibly; ±2 levels of noise hides
 * the steps without reading as grain.
 */
export async function toJpeg(svg, q = 88) {
  const { data, info } = await sharp(Buffer.from(svg)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let seed = 1234567;
  for (let i = 0; i < data.length; i += 3) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const n = (seed % 5) - 2;
    data[i] = Math.max(0, Math.min(255, data[i] + n));
    data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + n));
    data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + n));
  }
  return sharp(data, { raw: info }).jpeg({ quality: q, mozjpeg: true, chromaSubsampling: '4:4:4' }).toBuffer();
}
export const toPng = (svg) => sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();

/** Greedy word wrap by an approximate character budget per line. */
export function wrap(text, perLine) {
  const lines = [];
  let line = '';
  for (const word of String(text).split(/\s+/)) {
    if (line && (line + ' ' + word).length > perLine) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}

export const textLines = (lines, x, y, size, lh, attrs) =>
  `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" ${attrs}>${lines
    .map((l, i) => `<tspan x="${x}" dy="${i ? lh : 0}">${esc(l)}</tspan>`)
    .join('')}</text>`;

/** Mix a hex colour toward white (t > 0) or black (t < 0). */
export function tint(hex, t) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => Math.round(t >= 0 ? c + (255 - c) * t : c * (1 + t)));
  return `#${ch.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

export const luminance = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    c /= 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const readableOn = (hex) => (luminance(hex) > 0.4 ? '#111111' : '#FFFFFF');

/* ---------- product-shot scene ---------- */

const W = 1200;
const H = 900;

export function scene(ground, body, { floorY = 800, floorW = 330 } = {}) {
  const defs = `
    <radialGradient id="bg" cx="50%" cy="34%" r="80%">
      <stop offset="0" stop-color="${tint(ground, 0.12)}"/>
      <stop offset="1" stop-color="${tint(ground, -0.25)}"/>
    </radialGradient>
    <filter id="soft" color-interpolation-filters="sRGB" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="22"/></filter>
    <filter id="lift" color-interpolation-filters="sRGB" x="-20%" y="-20%" width="140%" height="160%"><feGaussianBlur in="SourceAlpha" stdDeviation="18"/><feOffset dy="18" result="b"/><feFlood flood-color="#000" flood-opacity=".3"/><feComposite in2="b" operator="in"/></filter>
    <linearGradient id="cyl" x1="0" x2="1">
      <stop offset="0" stop-color="#000" stop-opacity=".28"/>
      <stop offset=".22" stop-color="#000" stop-opacity="0"/>
      <stop offset=".42" stop-color="#fff" stop-opacity=".14"/>
      <stop offset=".62" stop-color="#000" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity=".32"/>
    </linearGradient>
    <linearGradient id="drape" x1="0" x2="1">
      <stop offset="0" stop-color="#000" stop-opacity=".2"/>
      <stop offset=".5" stop-color="#000" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity=".2"/>
    </linearGradient>

    <radialGradient id="dome" cx="42%" cy="30%" r="75%">
      <stop offset="0" stop-color="#fff" stop-opacity=".16"/>
      <stop offset=".6" stop-color="#000" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity=".3"/>
    </radialGradient>`;
  // librsvg loses precision on anything drawn *through* a filter (soft
  // shading bands into stripes), so the product is drawn twice: a shadow-only
  // filtered copy underneath, and the unfiltered product on top.
  const head = body.match(/^\s*<g([^>]*)>/);
  if (head && head[1].includes('filter="url(#lift)"')) {
    const plain = `<g${head[1].replace(' filter="url(#lift)"', '')}>` + body.slice(head[0].length);
    body = body + plain;
  }
  return svgDoc(
    W,
    H,
    `<rect width="${W}" height="${H}" fill="url(#bg)"/>
     <ellipse cx="${W / 2}" cy="${floorY}" rx="${floorW}" ry="34" fill="#000" opacity=".38" filter="url(#soft)"/>
     ${body}
`,
    defs,
  );
}

/* ---------- merch mockups (1200 × 900) ---------- */

export function tee({ logo, garment, logoInk, ground }) {
  const shape =
    'M500 150 C530 205 670 205 700 150 L822 192 L934 328 L852 388 L806 338 L806 790 Q600 806 394 790 L394 338 L348 388 L266 328 L378 192 Z';
  return scene(
    ground,
    `<g filter="url(#lift)">
       <path d="${shape}" fill="${garment}"/>
       <path d="${shape}" fill="url(#drape)"/>
       <path d="M500 150 C540 168 660 168 700 150 C670 196 530 196 500 150 Z" fill="${tint(garment, -0.35)}"/>
       <path d="M500 150 C530 205 670 205 700 150" fill="none" stroke="${tint(garment, -0.12)}" stroke-width="14" stroke-linecap="round"/>
       <path d="M378 194 L398 336 M822 194 L802 336" stroke="${tint(garment, -0.14)}" stroke-width="2" fill="none" opacity=".7"/>
       <path d="M396 772 Q600 786 804 772" stroke="${tint(garment, -0.12)}" stroke-width="2" fill="none" stroke-dasharray="6 6" opacity=".7"/>
       ${logoAt(logo, logoInk, 600, 330, Math.min(240, 72 * logo.aspect))}
     </g>`,
    { floorY: 812, floorW: 300 },
  );
}

export function bottle({ logo, color, logoInk, ground }) {
  const body = 'M508 300 Q508 262 546 256 L654 256 Q692 262 692 300 L692 752 Q692 780 664 780 L536 780 Q508 780 508 752 Z';
  return scene(
    ground,
    `<g filter="url(#lift)">
       <rect x="548" y="150" width="104" height="96" rx="16" fill="${tint(color, -0.32)}"/>
       <rect x="548" y="150" width="104" height="96" rx="16" fill="url(#cyl)"/>
       <path d="M548 186 L652 186 M548 206 L652 206" stroke="#000" stroke-opacity=".18" stroke-width="3"/>
       <rect x="536" y="236" width="128" height="26" rx="8" fill="${tint(color, -0.2)}"/>
       <path d="${body}" fill="${color}"/>
       <path d="${body}" fill="url(#cyl)"/>
       <rect x="566" y="290" width="12" height="440" rx="6" fill="#fff" opacity=".1"/>
       ${logoAt(logo, logoInk, 600, 520, Math.min(150, 50 * logo.aspect), `transform="rotate(-90 600 520)"`)}
     </g>`,
    { floorY: 786, floorW: 170 },
  );
}

export function mug({ logo, color, logoInk, ground }) {
  return scene(
    ground,
    `<g filter="url(#lift)">
       <path d="M736 388 C872 388 872 612 736 612" fill="none" stroke="${tint(color, -0.12)}" stroke-width="44" stroke-linecap="round"/>
       <path d="M736 388 C872 388 872 612 736 612" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="10" stroke-linecap="round" transform="translate(-6 -4)"/>
       <path d="M440 300 L440 690 Q440 716 466 716 L714 716 Q740 716 740 690 L740 300 Z" fill="${color}"/>
       <path d="M440 300 L440 690 Q440 716 466 716 L714 716 Q740 716 740 690 L740 300 Z" fill="url(#cyl)"/>
       <ellipse cx="590" cy="300" rx="150" ry="32" fill="${tint(color, 0.18)}"/>
       <ellipse cx="590" cy="303" rx="134" ry="25" fill="#2B1A12"/>
       <ellipse cx="590" cy="306" rx="134" ry="22" fill="#3A2418"/>
       ${logoAt(logo, logoInk, 590, 486, Math.min(200, 66 * logo.aspect))}
     </g>`,
    { floorY: 724, floorW: 240 },
  );
}

export function tote({ logo, canvas, logoInk, strap, ground, tagline }) {
  return scene(
    ground,
    `<g filter="url(#lift)">
       <path d="M486 364 C486 150 714 150 714 364" fill="none" stroke="${tint(strap, -0.15)}" stroke-width="28" stroke-linecap="round" opacity=".8" transform="translate(14 -8)"/>
       <path d="M400 360 L800 360 L834 802 L366 802 Z" fill="${canvas}"/>
       <path d="M400 360 L800 360 L834 802 L366 802 Z" fill="url(#drape)"/>
       <path d="M486 366 C486 160 714 160 714 366" fill="none" stroke="${strap}" stroke-width="28" stroke-linecap="round"/>
       <rect x="470" y="356" width="32" height="44" rx="4" fill="${strap}"/>
       <rect x="698" y="356" width="32" height="44" rx="4" fill="${strap}"/>
       <path d="M404 388 L796 388" stroke="${tint(canvas, -0.18)}" stroke-width="2.5" stroke-dasharray="8 7"/>
       ${logoAt(logo, logoInk, 600, 560, Math.min(290, 86 * logo.aspect))}
       <text x="600" y="${560 + Math.min(290, 86 * logo.aspect) / logo.aspect / 2 + 52}" text-anchor="middle" font-family="${FONT}" font-size="${Math.min(21, (380 / tagline.length - 3) / 0.66).toFixed(1)}" letter-spacing="3" fill="${logoInk}" opacity=".75">${esc(tagline.toUpperCase())}</text>
     </g>`,
    { floorY: 812, floorW: 290 },
  );
}

export function notebook({ logo, cover, logoInk, band, ground }) {
  return scene(
    ground,
    `<g transform="rotate(-6 600 450)" filter="url(#lift)">
       <rect x="432" y="196" width="360" height="504" rx="18" fill="#F1ECE2"/>
       <rect x="426" y="190" width="360" height="504" rx="18" fill="${cover}"/>
       <rect x="426" y="190" width="360" height="504" rx="18" fill="url(#dome)" opacity=".6"/>
       <rect x="426" y="190" width="30" height="504" rx="12" fill="${tint(cover, -0.2)}"/>
       <rect x="736" y="190" width="14" height="504" fill="${band}"/>
       ${logoAt(logo, logoInk, 606, 420, Math.min(200, 60 * logo.aspect), 'opacity=".9"')}
       <text x="606" y="640" text-anchor="middle" font-family="${FONT}" font-size="18" letter-spacing="6" fill="${logoInk}" opacity=".55">NOTES</text>
     </g>`,
    { floorY: 760, floorW: 260 },
  );
}

export function stickers({ logo, brand, ground, renders }) {
  const cells = [];
  const pos = [
    [400, 290], [600, 270], [800, 290],
    [400, 490], [600, 470], [800, 490],
    [400, 690], [600, 670], [800, 690],
  ];
  let k = 0;
  pos.forEach(([x, y], i) => {
    if (i === 4) {
      cells.push(
        `<g transform="rotate(-8 ${x} ${y})"><rect x="${x - 98}" y="${y - 52}" width="196" height="104" rx="52" fill="#fff"/><rect x="${x - 88}" y="${y - 42}" width="176" height="84" rx="42" fill="${brand}"/>${logoAt(logo, readableOn(brand), x, y, Math.min(120, 44 * logo.aspect))}</g>`,
      );
      return;
    }
    const uri = renders[k++ % renders.length];
    const fill = i % 3 === 0 ? tint(brand, 0.82) : i % 3 === 1 ? '#F7F7F8' : tint(ground, 0.05);
    cells.push(
      `<g transform="rotate(${((i * 37) % 17) - 8} ${x} ${y})"><circle cx="${x}" cy="${y}" r="88" fill="#fff"/><circle cx="${x}" cy="${y}" r="78" fill="${fill}"/>${image(uri, x - 66, y - 66, 132, 132)}</g>`,
    );
  });
  return scene(
    ground,
    `<g filter="url(#lift)">
       <rect x="270" y="150" width="660" height="660" rx="30" fill="#ECECEE"/>
       <rect x="270" y="150" width="660" height="660" rx="30" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2"/>
       ${cells.join('')}
     </g>`,
    { floorY: 820, floorW: 330 },
  );
}

/* ---------- kit sheets (1600 × 1000) ---------- */

export function logoSheet({ logo, name, palette }) {
  const { primary, dark, light } = palette;
  const panel = (x, bg, fg, label) => `
    <rect x="${x}" y="200" width="440" height="600" rx="28" fill="${bg}"/>
    ${logoAt(logo, fg, x + 220, 500, Math.min(300, 90 * logo.aspect))}
    <text x="${x + 32}" y="770" font-family="${FONT}" font-size="20" font-weight="600" fill="${fg}" opacity=".7">${esc(label)}</text>`;
  return svgDoc(
    1600,
    1000,
    `<rect width="1600" height="1000" fill="${tint(dark, 0.04)}"/>
     <text x="100" y="130" font-family="${FONT}" font-size="44" font-weight="700" fill="#fff">${esc(name)} logo pack</text>
     <text x="1500" y="130" text-anchor="end" font-family="${FONT}" font-size="22" fill="#fff" opacity=".5">SVG · PNG · 3 colourways</text>
     ${panel(100, primary, readableOn(primary), 'Primary')}
     ${panel(580, dark, '#FFFFFF', 'Reversed')}
     ${panel(1060, light, dark, 'On light')}`,
  );
}

export function paletteSheet({ name, swatches, dark }) {
  const w = 1400 / swatches.length;
  return svgDoc(
    1600,
    1000,
    `<rect width="1600" height="1000" fill="${tint(dark, 0.04)}"/>
     <text x="100" y="130" font-family="${FONT}" font-size="44" font-weight="700" fill="#fff">${esc(name)} colour</text>
     <text x="1500" y="130" text-anchor="end" font-family="${FONT}" font-size="22" fill="#fff" opacity=".5">${swatches.length} colours · HEX · RGB</text>
     <clipPath id="c"><rect x="100" y="200" width="1400" height="680" rx="28"/></clipPath>
     <g clip-path="url(#c)">
     ${swatches
       .map((s, i) => {
         const x = 100 + i * w;
         const fg = readableOn(s.hex);
         const n = parseInt(s.hex.slice(1), 16);
         return `<rect x="${x}" y="200" width="${w + 1}" height="680" fill="${s.hex}"/>
           <text x="${x + 28}" y="250" font-family="${FONT}" font-size="17" font-weight="600" letter-spacing="2" fill="${fg}" opacity=".65">${esc((s.role ?? '').toUpperCase())}</text>
           <text x="${x + 28}" y="790" font-family="${FONT}" font-size="26" font-weight="700" fill="${fg}">${esc(s.name)}</text>
           <text x="${x + 28}" y="826" font-family="${FONT}" font-size="20" fill="${fg}" opacity=".8">${s.hex} · ${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}</text>`;
       })
       .join('')}
     </g>`,
  );
}

export function clearSpaceSheet({ logo, name, palette }) {
  const lw = 760;
  const lh = lw / logo.aspect;
  const cx = 800;
  const cy = 500;
  const pad = Math.max(lh * 0.5, 40);
  return svgDoc(
    1600,
    1000,
    `<rect width="1600" height="1000" fill="${palette.light}"/>
     <text x="100" y="120" font-family="${FONT}" font-size="40" font-weight="700" fill="${palette.dark}">${esc(name)} · clear space &amp; minimum size</text>
     <rect x="${cx - lw / 2 - pad}" y="${cy - lh / 2 - pad}" width="${lw + pad * 2}" height="${lh + pad * 2}" fill="${palette.primary}" fill-opacity=".08" stroke="${palette.primary}" stroke-width="2" stroke-dasharray="10 8"/>
     <rect x="${cx - lw / 2}" y="${cy - lh / 2}" width="${lw}" height="${lh}" fill="none" stroke="${palette.dark}" stroke-opacity=".25" stroke-width="1.5"/>
     ${logoAt(logo, palette.dark, cx, cy, lw)}
     <text x="${cx - lw / 2 - pad / 2}" y="${cy + 8}" text-anchor="middle" font-family="${FONT}" font-size="24" font-style="italic" fill="${palette.primary}">x</text>
     <text x="${cx + lw / 2 + pad / 2}" y="${cy + 8}" text-anchor="middle" font-family="${FONT}" font-size="24" font-style="italic" fill="${palette.primary}">x</text>
     <text x="${cx}" y="${cy - lh / 2 - pad / 2 + 8}" text-anchor="middle" font-family="${FONT}" font-size="24" font-style="italic" fill="${palette.primary}">x</text>
     <text x="${cx}" y="${cy + lh / 2 + pad / 2 + 8}" text-anchor="middle" font-family="${FONT}" font-size="24" font-style="italic" fill="${palette.primary}">x</text>
     <text x="100" y="900" font-family="${FONT}" font-size="22" fill="${palette.dark}" opacity=".7">x = half the logo's height. Keep it clear of type, edges and other marks.</text>
     ${logoAt(logo, palette.dark, 1380, 890, 96)}
     <text x="1380" y="${890 + 96 / logo.aspect / 2 + 30}" text-anchor="middle" font-family="${FONT}" font-size="18" fill="${palette.dark}" opacity=".6">Minimum: 96 px / 24 mm</text>`,
  );
}

export function coverCard({ logo, kicker, title, palette, hero }) {
  const lines = wrap(title, 16);
  return svgDoc(
    1600,
    1000,
    `<rect width="1600" height="1000" fill="url(#g)"/>
     <circle cx="1180" cy="520" r="360" fill="${palette.primary}" opacity=".22" filter="url(#b)"/>
     ${image(hero, 860, 160, 660, 660)}
     ${logoAt(logo, '#FFFFFF', 100 + Math.min(200, 50 * logo.aspect) / 2, 130, Math.min(200, 50 * logo.aspect))}
     <text x="100" y="${560 - (lines.length - 1) * 46}" font-family="${FONT}" font-size="22" font-weight="600" letter-spacing="4" fill="${palette.accent}">${esc(kicker.toUpperCase())}</text>
     ${textLines(lines, 100, 640 - (lines.length - 1) * 46, 84, 92, 'font-weight="700" fill="#FFFFFF" letter-spacing="-2"')}`,
    `<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${tint(palette.dark, 0.08)}"/><stop offset="1" stop-color="${tint(palette.primary, -0.55)}"/></linearGradient>
     <filter id="b" color-interpolation-filters="sRGB" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="90"/></filter>`,
  );
}

/* ---------- social templates ---------- */

export function socialPost({ logo, w, h, banner, hero, headline, kicker, palette }) {
  const portrait = h > w;
  const lines = wrap(headline, portrait ? 16 : 18);
  const size = portrait ? 92 : 72;
  const lh = size * 1.08;
  const textTop = portrait ? h * 0.62 : h * 0.6;
  const heroSize = portrait ? w * 0.78 : w * 0.5;
  return svgDoc(
    w,
    h,
    `<rect width="${w}" height="${h}" fill="${palette.dark}"/>
     ${banner ? `<image x="0" y="0" width="${w}" height="${h}" xlink:href="${banner}" preserveAspectRatio="xMidYMid slice" opacity=".55"/>` : ''}
     <rect width="${w}" height="${h}" fill="url(#fade)"/>
     ${image(hero, portrait ? (w - heroSize) / 2 : w - heroSize - w * 0.04, portrait ? h * 0.14 : h * 0.06, heroSize, heroSize)}
     ${logoAt(logo, '#FFFFFF', 70 + Math.min(210, 54 * logo.aspect) / 2, 90, Math.min(210, 54 * logo.aspect))}
     <text x="70" y="${textTop}" font-family="${FONT}" font-size="${portrait ? 30 : 26}" font-weight="600" letter-spacing="3" fill="${palette.accent}">${esc(kicker.toUpperCase())}</text>
     ${textLines(lines, 70, textTop + size * 1.2, size, lh, 'font-weight="700" fill="#FFFFFF" letter-spacing="-1.5"')}`,
    `<linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${palette.dark}" stop-opacity=".2"/><stop offset=".55" stop-color="${palette.dark}" stop-opacity=".55"/><stop offset="1" stop-color="${palette.dark}" stop-opacity=".95"/></linearGradient>`,
  );
}

export function socialHeader({ logo, banner, palette }) {
  return svgDoc(
    1500,
    500,
    `<rect width="1500" height="500" fill="${palette.dark}"/>
     ${banner ? `<image x="0" y="0" width="1500" height="500" xlink:href="${banner}" preserveAspectRatio="xMidYMid slice"/>` : ''}
     <rect width="1500" height="500" fill="${palette.dark}" opacity=".35"/>
     ${logoAt(logo, '#FFFFFF', 750, 250, Math.min(420, 110 * logo.aspect))}`,
  );
}

export function kitCollage({ name, palette, tiles }) {
  // tiles: [{ uri, w, h }] placed as a fan on a dark board
  const [a, b, c] = tiles;
  return svgDoc(
    1600,
    1000,
    `<rect width="1600" height="1000" fill="${tint(palette.dark, 0.04)}"/>
     <text x="100" y="130" font-family="${FONT}" font-size="44" font-weight="700" fill="#fff">${esc(name)} social kit</text>
     <text x="1500" y="130" text-anchor="end" font-family="${FONT}" font-size="22" fill="#fff" opacity=".5">Post · Story · Header</text>
     <g filter="url(#s)">
       ${image(c?.uri, 100, 640, 780, 260)}
       ${image(a?.uri, 640, 200, 560, 560, 'transform="rotate(-3 920 480)"')}
       ${image(b?.uri, 1180, 190, 330, 587, 'transform="rotate(4 1345 480)"')}
     </g>`,
    `<filter id="s" color-interpolation-filters="sRGB" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="20" stdDeviation="22" flood-color="#000" flood-opacity=".5"/></filter>`,
  );
}
