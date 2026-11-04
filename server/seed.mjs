// Seed content for the brand categories, following the Studio design: for
// each product, six merch items (T-shirt, Hoodie, Cap, Tote bag, Mug,
// Notebook), four kits (Colour palette, Logo pack, Typography, Social media)
// and one brand-guidelines PDF. Everything is generated from
// images/<product>/ (logo, palette, 3D renders, banner).
//
// Runs automatically the first time Studio starts. `npm run seed -- --force`
// regenerates it and DISCARDS brand-category edits, uploads, history, drafts
// and flags made since (the two passwords are kept).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as art from './art.mjs';
import * as art2 from './art2.mjs';
import { ase, jpegPdf } from './formats.mjs';
import { newId, openStore, slug } from './store.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const IMAGES = path.join(ROOT, 'images');
export const SEEDER = 'Icarus seed';

/* ---------- each product's brand, as the artifacts use it ---------- */

const BRANDS = {
  rise: {
    name: 'Rise',
    tagline: 'Savings, plans and investing',
    palette: { primary: '#10AEBB', dark: '#001117', light: '#EAF6F7', accent: '#7FD7DC' },
    swatches: [
      { name: 'Rise Teal', hex: '#10AEBB', role: 'Primary' },
      { name: 'Deep Teal', hex: '#01949F', role: 'Primary, pressed' },
      { name: 'Aqua', hex: '#3FC3CD', role: 'Highlight' },
      { name: 'Abyss', hex: '#001117', role: 'Dark ground' },
      { name: 'Mist', hex: '#EAF6F7', role: 'Light ground' },
      { name: 'Ember', hex: '#F59E42', role: 'Accent' },
    ],
    voice: ['Calm, never preachy.', 'Plain numbers over adjectives.', 'Long-term, not get-rich-quick.'],
    hero: 'rise/illustrations/build-wealth.png',
    heroAlt: 'rise/icons/trophy-rise.png',
    renders: ['rise/icons/plan-naira-vault.png', 'rise/icons/sphere-teal.png', 'rise/icons/padlock-teal.png'],
    marks: ['mark.svg'],
    merch: {
      tee: [['#0E2E36', '#3FC3CD', 'Abyss'], ['#F4F6F6', '#01949F', 'Cloud']],
      hoodie: [['#01949F', '#FFFFFF', 'Deep Teal'], ['#0E2E36', '#3FC3CD', 'Abyss']],
      cap: [['#10AEBB', '#FFFFFF', 'Teal'], ['#0E2E36', '#3FC3CD', 'Abyss']],
      tote: [['#E9E3D6', '#01949F', 'Natural']],
      mug: [['#F4F6F6', '#01949F', 'Cloud'], ['#10AEBB', '#FFFFFF', 'Teal']],
      notebook: [['#01949F', '#EAF6F7', 'Deep Teal']],
    },
    strap: '#01949F',
    band: '#F59E42',
  },
  hisa: {
    name: 'Hisa',
    tagline: 'Global and local stocks',
    palette: { primary: '#6935F0', dark: '#0D0D0D', light: '#F4F4F6', accent: '#A98BFF' },
    swatches: [
      { name: 'Hisa Violet', hex: '#6935F0', role: 'Primary' },
      { name: 'Lilac', hex: '#7E52F4', role: 'Highlight' },
      { name: 'Ink', hex: '#0D0D0D', role: 'Dark ground' },
      { name: 'Graphite', hex: '#222226', role: 'Surface' },
      { name: 'Paper', hex: '#F4F4F6', role: 'Light ground' },
      { name: 'Gain', hex: '#30D158', role: 'Market up' },
    ],
    voice: ['Confident, global, precise.', 'Name the company, not the ticker.', 'Explain the market, never hype it.'],
    hero: 'hisa/illustrations/asset-stacks/apple-stack.png',
    heroAlt: 'hisa/illustrations/rewards-savings/trophy-setup.png',
    renders: ['hisa/icons/lightmode/finance/wallet.png', 'hisa/icons/lightmode/finance/chart-up.png', 'hisa/icons/lightmode/finance/pie-chart.png'],
    marks: ['mark.png'],
    merch: {
      tee: [['#1E1E22', '#FFFFFF', 'Black'], ['#F4F4F6', '#6935F0', 'White']],
      hoodie: [['#1E1E22', '#FFFFFF', 'Black'], ['#6935F0', '#FFFFFF', 'Hisa purple']],
      cap: [['#1E1E22', '#A98BFF', 'Black'], ['#6935F0', '#FFFFFF', 'Hisa purple']],
      tote: [['#E6DCC8', '#111113', 'Natural'], ['#1E1E22', '#FFFFFF', 'Black']],
      mug: [['#EDEDEF', '#6935F0', 'White']],
      notebook: [['#1E1E22', '#FFFFFF', 'Black']],
    },
    strap: '#6935F0',
    band: '#6935F0',
  },
  assetbase: {
    name: 'Assetbase',
    tagline: 'Liquidity, watchlists and wallets',
    palette: { primary: '#D98E2B', dark: '#0B0805', light: '#F5F1EA', accent: '#E9A444' },
    swatches: [
      { name: 'Amber', hex: '#D98E2B', role: 'Primary' },
      { name: 'Honey', hex: '#E9A444', role: 'Highlight' },
      { name: 'Night', hex: '#0B0805', role: 'Dark ground' },
      { name: 'Umber', hex: '#292724', role: 'Surface' },
      { name: 'Cream', hex: '#F5F1EA', role: 'Light ground' },
      { name: 'Clay', hex: '#B5651D', role: 'Accent' },
    ],
    voice: ['Direct and practical.', 'One idea per sentence.', 'Show the money moving.'],
    hero: 'assetbase/illustrations/liquidity.png',
    heroAlt: 'assetbase/illustrations/splash-01.png',
    renders: ['assetbase/icons/vault.png', 'assetbase/icons/wallet.png', 'assetbase/icons/naira.png'],
    marks: ['tile.jpg'],
    merch: {
      tee: [['#14110D', '#E9A444', 'Night'], ['#F5F1EA', '#B5651D', 'Cream']],
      hoodie: [['#14110D', '#E9A444', 'Night'], ['#D98E2B', '#14110D', 'Amber']],
      cap: [['#D98E2B', '#14110D', 'Amber'], ['#14110D', '#E9A444', 'Night']],
      tote: [['#E8DFCF', '#14110D', 'Natural']],
      mug: [['#F5F1EA', '#D98E2B', 'Cream'], ['#14110D', '#E9A444', 'Night']],
      notebook: [['#14110D', '#E9A444', 'Night']],
    },
    strap: '#B5651D',
    band: '#D98E2B',
  },
};

const SOCIAL = {
  rise: { headline: '500,000 Portfolios And Counting', kicker: 'Thank you for trusting us' },
  hisa: { headline: 'Global Stocks. Local Wallet.', kicker: 'The companies you use' },
  assetbase: { headline: 'Every Asset. One Base.', kicker: 'Hold, watch and move' },
};

/* ---------- merch items ---------- */

const MERCH = [
  {
    key: 'tee',
    title: 'T-shirt',
    group: 'apparel',
    draw: (o) => art.tee({ logo: o.logo, garment: o.color, logoInk: o.ink, ground: o.ground }),
    summary: (b) => `Boxy-fit heavyweight cotton tee with the ${b.name} wordmark on the chest.`,
    widthMm: 240,
    specs: [['Print method', 'Screen print, 1 colour'], ['Print area', '24 cm wide, centre chest'], ['Sizes', 'XS – 3XL'], ['Material', '100% organic cotton, 240 gsm']],
  },
  {
    key: 'hoodie',
    title: 'Hoodie',
    group: 'apparel',
    draw: (o) => art2.hoodie({ logo: o.logo, garment: o.color, logoInk: o.ink, ground: o.ground }),
    summary: (b) => `Brushed-back pullover hoodie with a kangaroo pocket and the ${b.name} wordmark on the chest.`,
    widthMm: 220,
    specs: [['Print method', 'Screen print, 1 colour'], ['Print area', '22 cm wide, centre chest'], ['Sizes', 'XS – 3XL'], ['Material', '80% cotton, 20% polyester, 330 gsm']],
  },
  {
    key: 'cap',
    title: 'Cap',
    group: 'apparel',
    draw: (o) => art2.cap({ logo: o.logo, color: o.color, logoInk: o.ink, ground: o.ground }),
    summary: (b) => `Six-panel cotton twill cap with an embroidered ${b.name} wordmark on the front panel.`,
    widthMm: 90,
    specs: [['Decoration', 'Flat embroidery'], ['Print area', '9 cm wide, front panel'], ['Sizes', 'One size, adjustable strap'], ['Material', 'Cotton twill']],
  },
  {
    key: 'tote',
    title: 'Tote bag',
    group: 'accessories',
    draw: (o) => art.tote({ logo: o.logo, canvas: o.color, logoInk: o.ink, strap: o.brand.strap, ground: o.ground, tagline: o.brand.tagline }),
    summary: (b) => `Heavy canvas tote with long handles, sized for a laptop. The everyday ${b.name} carry.`,
    widthMm: 280,
    specs: [['Print method', 'Screen print, 1 colour'], ['Print area', '28 cm wide, centred'], ['Size', '38 × 42 cm, 70 cm handles'], ['Material', '12 oz natural canvas']],
  },
  {
    key: 'mug',
    title: 'Mug',
    group: 'accessories',
    draw: (o) => art.mug({ logo: o.logo, color: o.color, logoInk: o.ink, ground: o.ground }),
    summary: () => '11 oz glazed ceramic mug with the wordmark front and back. Dishwasher safe.',
    widthMm: 70,
    specs: [['Print method', 'Sublimation, full wrap'], ['Print area', '7 cm wide, both sides'], ['Capacity', '11 oz / 325 ml'], ['Care', 'Dishwasher and microwave safe']],
  },
  {
    key: 'notebook',
    title: 'Notebook',
    group: 'stationery',
    draw: (o) => art.notebook({ logo: o.logo, cover: o.color, logoInk: o.ink, band: o.brand.band, ground: o.ground }),
    summary: () => 'Hardcover A5 notebook with a debossed wordmark, elastic closure and 160 dotted pages.',
    widthMm: 70,
    specs: [['Decoration', 'Blind deboss'], ['Print area', '7 cm wide, cover centre'], ['Format', 'A5, 160 pages, dotted'], ['Cover', 'Linen hardcover']],
  },
];

/* ---------- the seed ---------- */

export async function seed(store, { onProgress = () => {} } = {}) {
  for (const f of fs.readdirSync(store.uploadsDir)) fs.rmSync(path.join(store.uploadsDir, f), { force: true });

  const files = {};
  const entries = [];
  const now = Date.now();

  function put(name, buf, type) {
    const id = newId();
    const ext = path.extname(name);
    const stored = `${id}-${slug(path.basename(name, ext))}${ext}`;
    fs.writeFileSync(path.join(store.uploadsDir, stored), buf);
    files[id] = { id, name, stored, size: buf.length, type, url: `/uploads/${stored}`, uploadedAt: new Date(now).toISOString() };
    return files[id];
  }
  const jpg = async (name, svg) => put(name, await art.toJpeg(svg), 'image/jpeg');
  const pdfOf = async (name, svgs, w, h, title, widthPt) => {
    const pages = [];
    for (const svg of svgs) pages.push({ jpeg: await art.toJpeg(svg, 90), w, h });
    return put(name, jpegPdf(pages, { title, pageWidthPt: widthPt }), 'application/pdf');
  };

  function add(product, category, fields) {
    const order = entries.filter((e) => e.product === product && e.category === category).length;
    const at = new Date(now - (entries.length + 1) * 1000).toISOString();
    entries.push({
      id: newId(8),
      product,
      category,
      title: fields.title,
      summary: fields.summary ?? '',
      body: fields.body ?? '',
      status: fields.status ?? 'published',
      cover: fields.cover ?? null,
      gallery: fields.gallery ?? [],
      files: fields.files ?? [],
      swatches: fields.swatches ?? [],
      specs: (fields.specs ?? []).map(([label, value]) => ({ label, value })),
      tags: fields.tags ?? [],
      group: fields.group ?? '',
      supplier: fields.supplier ?? '',
      order,
      downloads: 0,
      createdAt: at,
      updatedAt: at,
      createdBy: SEEDER,
      updatedBy: SEEDER,
      ...((fields.status ?? 'published') === 'published' && { publishedAt: at }),
    });
  }

  for (const [p, b] of Object.entries(BRANDS)) {
    onProgress(`${b.name}…`);
    const logo = art.readLogo(IMAGES, p);
    const pal = b.palette;
    const ground = pal.dark;
    const hero = await art.render3d(IMAGES, b.hero, 720);
    const heroAlt = (await art.render3d(IMAGES, b.heroAlt, 720)) ?? hero;
    const renders = await Promise.all(b.renders.map((r) => art.render3d(IMAGES, r, 360)));
    const banner = await art.photo(path.join(IMAGES, p, 'brand', 'banner.jpg'), 1600);

    const logoSvg = (color, suffix) => put(`${p}-logo-${suffix}.svg`, Buffer.from(art.logoFile(logo, color)), 'image/svg+xml');
    const logoPrimary = logoSvg(pal.primary, 'primary');
    const logoWhite = logoSvg('#FFFFFF', 'white');
    const logoBlack = logoSvg(pal.dark, 'black');
    const inkSvg = new Map([[pal.primary.toUpperCase(), logoPrimary], ['#FFFFFF', logoWhite], [pal.dark.toUpperCase(), logoBlack]]);

    /* --- Brand Merch --- */
    for (const item of MERCH) {
      const ways = b.merch[item.key];
      const gallery = [];
      for (const [color, ink, label] of ways) {
        gallery.push(await jpg(`${p}-${item.key}-${slug(label)}-mockup.jpg`, item.draw({ logo, color, ink, ground, brand: b })));
      }
      const [, firstInk] = ways[0];
      const vector = inkSvg.get(firstInk.toUpperCase()) ?? logoSvg(firstInk, `${item.key}-${slug(firstInk)}`);
      // print artwork on white needs a visible ink; a white print goes on the garment colour
      const printGround = firstInk.toUpperCase() === '#FFFFFF' ? ways[0][0] : '#FFFFFF';
      const printPdf = await pdfOf(
        `${p}-${item.key}-print-artwork.pdf`,
        [art2.printSheet({ logo, ink: firstInk, ground: printGround, label: `${b.name} ${item.title}`, widthMm: item.widthMm })],
        art2.PRINT_W,
        art2.PRINT_H,
        `${b.name} ${item.title} print artwork`,
        842,
      );
      add(p, 'merch', {
        title: item.title,
        summary: item.summary(b),
        group: item.group,
        cover: gallery[0],
        gallery,
        files: [printPdf, vector, ...gallery],
        swatches: ways.map(([hex, , name]) => ({ name, hex: hex.toUpperCase() })),
        specs: item.specs,
      });
    }

    /* --- Brand Kits --- */
    const paletteSvg = art.paletteSheet({ name: b.name, swatches: b.swatches, dark: pal.dark });
    const css = `/* ${b.name} colour tokens — generated by Icarus */\n:root {\n${b.swatches.map((s) => `  --${p}-${slug(s.name)}: ${s.hex};`).join('\n')}\n}\n`;
    add(p, 'kits', {
      title: 'Colour palette',
      summary: `${b.name}’s core colours, with values for screen and print.`,
      swatches: b.swatches,
      files: [
        put(`${p}-palette.ase`, ase(b.swatches), 'application/octet-stream'),
        await pdfOf(`${p}-palette-print-sheet.pdf`, [paletteSvg], 1600, 1000, `${b.name} colour palette`, 842),
        put(`${p}-colours.css`, Buffer.from(css), 'text/css'),
        put(`${p}-colours.json`, Buffer.from(JSON.stringify({ product: b.name, colours: b.swatches }, null, 2) + '\n'), 'application/json'),
      ],
      specs: [['Swatches', 'ASE for Adobe apps'], ['Print sheet', 'PDF'], ['Code', 'CSS variables, JSON']],
    });

    const logoPngs = [];
    for (const [suffix, color] of [['primary', pal.primary], ['white', '#FFFFFF'], ['black', pal.dark]]) {
      logoPngs.push(put(`${p}-logo-${suffix}@2000.png`, await art.toPng(art.logoFile(logo, color, 2000)), 'image/png'));
    }
    const marks = b.marks
      .map((f) => path.join(IMAGES, p, 'brand', f))
      .filter((f) => fs.existsSync(f))
      .map((f) => put(`${p}-${path.basename(f)}`, fs.readFileSync(f), ({ '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' })[path.extname(f)]));
    const logoSheet = art.logoSheet({ logo, name: b.name, palette: pal });
    add(p, 'kits', {
      title: 'Logo pack',
      summary: `The ${b.name} wordmark in primary, reversed and dark — SVG for design tools, PNG and PDF for everything else.`,
      cover: await jpg(`${p}-logo-pack-cover.jpg`, logoSheet),
      files: [logoPrimary, logoWhite, logoBlack, ...logoPngs, await pdfOf(`${p}-logo-sheet.pdf`, [logoSheet], 1600, 1000, `${b.name} logo pack`, 842), ...marks],
      specs: [['Formats', 'SVG · PNG · PDF'], ['Colourways', 'Primary · White · Dark'], ['Clear space', '½ logo height'], ['Minimum size', '96 px / 24 mm']],
    });

    const fontFiles = [
      ['hanken-grotesk-variable-latin.woff2', 'node_modules/@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2', 'font/woff2'],
      ['hanken-grotesk-variable-latin-italic.woff2', 'node_modules/@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-wght-italic.woff2', 'font/woff2'],
      ['belleza-latin-400.woff2', 'node_modules/@fontsource/belleza/files/belleza-latin-400-normal.woff2', 'font/woff2'],
      ['hanken-grotesk-LICENSE.txt', 'node_modules/@fontsource-variable/hanken-grotesk/LICENSE', 'text/plain'],
      ['belleza-LICENSE.txt', 'node_modules/@fontsource/belleza/LICENSE', 'text/plain'],
    ]
      .filter(([, src]) => fs.existsSync(path.join(ROOT, src)))
      .map(([name, src, type]) => put(name, fs.readFileSync(path.join(ROOT, src)), type));
    add(p, 'kits', {
      title: 'Typography',
      summary: 'Hanken Grotesk for interface and body copy; Belleza for display headlines only.',
      files: fontFiles,
      specs: [['Body & UI', 'Hanken Grotesk 400 · 600 · 700'], ['Display', 'Belleza 400'], ['Licence', 'SIL Open Font License']],
    });

    const s = SOCIAL[p];
    const post = await art.toPng(art.socialPost({ logo, w: 1080, h: 1080, banner, hero, headline: s.headline, kicker: s.kicker, palette: pal }));
    const story = await art.toPng(art.socialPost({ logo, w: 1080, h: 1920, banner, hero: heroAlt, headline: s.headline, kicker: s.kicker, palette: pal }));
    const header = await art.toJpeg(art.socialHeader({ logo, banner, palette: pal }), 88);
    const postF = put(`${p}-post-1080x1080.png`, post, 'image/png');
    const storyF = put(`${p}-story-1080x1920.png`, story, 'image/png');
    const headerF = put(`${p}-header-1500x500.jpg`, header, 'image/jpeg');
    add(p, 'kits', {
      title: 'Social media kit',
      summary: 'Templates for feed, stories and profile headers, set in the brand with a 3D hero.',
      cover: await jpg(
        `${p}-social-kit-cover.jpg`,
        art.kitCollage({ name: b.name, palette: pal, tiles: [{ uri: art.bufUri(post) }, { uri: art.bufUri(story) }, { uri: art.bufUri(header, 'image/jpeg') }] }),
      ),
      gallery: [postF, storyF, headerF],
      files: [postF, storyF, headerF, logoWhite],
      specs: [['Feed post', '1080 × 1080'], ['Story', '1080 × 1920'], ['Header', '1500 × 500']],
    });

    /* --- Brand Guidelines: one PDF --- */
    const sw = (r) => b.swatches.find((x) => x.role === r);
    const TOTAL = 8;
    const pages = [
      art2.deckCover({ logo, palette: pal, title: 'Brand guidelines', sub: `${b.name} · ${b.tagline} · v1.0`, hero: heroAlt }),
      art2.deckPage({ logo, palette: pal, kicker: 'Contents', title: 'What’s inside', lines: ['Logo', 'Clear space and minimum size', 'Colour', 'Typography', 'Voice', 'Imagery and 3D'], pageNo: 2, total: TOTAL }),
      art2.deckPage({ logo, palette: pal, kicker: '01 · Logo', title: 'The wordmark', lines: ['Use the files in Brand Kits › Logo pack. Never redraw, retype or re-space it.', `Primary on ${sw('Dark ground').name}; white on photography or ${sw('Primary').name}; dark on light grounds.`, 'Don’t stretch, rotate, outline, add shadows or recolour it.'], art: art2.deckLogoArt({ logo, palette: pal }), pageNo: 3, total: TOTAL }),
      art2.deckPage({ logo, palette: pal, kicker: '02 · Logo', title: 'Clear space and size', lines: ['Keep clear space of x on every side, where x is half the logo’s height.', 'Minimum size: 96 px wide on screen, 24 mm in print.'], art: art2.deckClearSpaceArt({ logo, palette: pal }), pageNo: 4, total: TOTAL }),
      art2.deckPage({ logo, palette: pal, kicker: '03 · Colour', title: 'Colour', lines: [`${sw('Primary').name} ${sw('Primary').hex} leads — for the one thing you want noticed.`, `${sw('Dark ground').name} and ${sw('Light ground').name} carry the layout.`, 'One accent per layout. Body text needs 4.5:1 contrast.'], art: art2.deckSwatchArt({ swatches: b.swatches }), pageNo: 5, total: TOTAL }),
      art2.deckPage({ logo, palette: pal, kicker: '04 · Typography', title: 'Typography', lines: ['Hanken Grotesk for interface and body copy: Regular 400, Semibold 600, Bold 700.', 'Belleza for display moments only — campaign headlines and covers.', 'Sentence case in the product. Tabular figures where numbers line up.'], art: art2.deckTypeArt({ palette: pal }), pageNo: 6, total: TOTAL }),
      art2.deckPage({ logo, palette: pal, light: true, kicker: '05 · Voice', title: 'How we sound', lines: [...b.voice, 'Write the sentence a trusted friend in finance would say out loud.'], pageNo: 7, total: TOTAL }),
      art2.deckPage({ logo, palette: pal, kicker: '06 · Imagery', title: 'Imagery and 3D', lines: ['Our 3D renders are the signature. Use them from the 3D assets library.', 'Light and dark pairs are made for their ground — don’t swap them.', 'One hero render per layout. Never recolour or crop through a render.'], art: art2.deckHeroArt(renders), pageNo: 8, total: TOTAL }),
    ];
    const coverJpeg = await art.toJpeg(pages[0], 86);
    add(p, 'guidelines', {
      title: `${b.name} brand guidelines`,
      summary: 'Logo, colour, type, voice and imagery.',
      cover: put(`${p}-brand-guidelines-cover.jpg`, coverJpeg, 'image/jpeg'),
      files: [await pdfOf(`${b.name} brand guidelines.pdf`, pages, art2.DECK_W, art2.DECK_H, `${b.name} brand guidelines`, 960)],
    });
  }

  await store.reset({
    ...store.db,
    entries,
    files,
    history: [],
    drafts: [],
    flags: {},
    library: { assets: {}, collections: {} },
    seededAt: new Date(now).toISOString(),
  });
  return entries.length;
}

/* ---------- CLI: npm run seed [-- --force] ---------- */

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const dir = path.resolve(ROOT, process.env.ICARUS_DATA_DIR || 'data');
  const store = openStore(dir);
  if (store.db.entries.length && !process.argv.includes('--force')) {
    console.error(`[icarus] ${dir} already has content. Re-run with --force to replace it (passwords are kept).`);
    process.exit(1);
  }
  const t = Date.now();
  const n = await seed(store, { onProgress: (m) => console.log(`[icarus] ${m}`) });
  console.log(`[icarus] seeded ${n} entries in ${((Date.now() - t) / 1000).toFixed(1)}s → ${path.relative(ROOT, dir)}`);
}
