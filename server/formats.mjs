// Tiny writers for two handoff formats the seed produces, so no extra
// dependencies are needed:
//
//   jpegPdf  a PDF whose pages are full-bleed JPEGs (guideline decks, print sheets)
//   ase      Adobe Swatch Exchange, the palette format Illustrator/InDesign import

/**
 * @param {{ jpeg: Buffer, w: number, h: number }[]} pages  pixel size of each JPEG
 * @param {{ title?: string, pageWidthPt?: number }} opts   page width in points (height follows the aspect)
 */
export function jpegPdf(pages, { title = 'Document', pageWidthPt = 960 } = {}) {
  const chunks = [];
  const offsets = [];
  let length = 0;
  const push = (b) => {
    const buf = typeof b === 'string' ? Buffer.from(b, 'latin1') : b;
    chunks.push(buf);
    length += buf.length;
  };
  const obj = (n, body) => {
    offsets[n] = length;
    push(`${n} 0 obj\n`);
    for (const part of [].concat(body)) push(part);
    push('\nendobj\n');
  };

  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const n = pages.length;
  // 1 catalog, 2 pages tree, 3 info; then per page: page, contents, image
  const pageObj = (i) => 4 + i * 3;
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Count ${n} /Kids [${pages.map((_, i) => `${pageObj(i)} 0 R`).join(' ')}] >>`);
  const safe = title.replace(/[()\\]/g, '\\$&');
  obj(3, `<< /Title (${safe}) /Producer (Icarus) >>`);
  pages.forEach((p, i) => {
    const W = pageWidthPt;
    const H = Math.round((pageWidthPt * p.h) / p.w);
    const o = pageObj(i);
    obj(o, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${o + 2} 0 R >> >> /Contents ${o + 1} 0 R >>`);
    const content = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
    obj(o + 1, [`<< /Length ${content.length} >>\nstream\n`, content, '\nendstream']);
    obj(o + 2, [
      `<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`,
      p.jpeg,
      '\nendstream',
    ]);
  });

  const xref = length;
  const total = 4 + n * 3;
  push(`xref\n0 ${total}\n0000000000 65535 f \n`);
  for (let i = 1; i < total; i++) push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  push(`trailer\n<< /Size ${total} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return Buffer.concat(chunks);
}

/** @param {{ name: string, hex: string }[]} swatches */
export function ase(swatches) {
  const blocks = swatches.map((s) => {
    const name = `${s.name}\0`;
    const nameBuf = Buffer.alloc(name.length * 2);
    for (let i = 0; i < name.length; i++) nameBuf.writeUInt16BE(name.charCodeAt(i), i * 2);
    const n = parseInt(s.hex.slice(1), 16);
    const body = Buffer.alloc(2 + nameBuf.length + 4 + 12 + 2);
    let o = 0;
    body.writeUInt16BE(name.length, o); o += 2;
    nameBuf.copy(body, o); o += nameBuf.length;
    body.write('RGB ', o, 'ascii'); o += 4;
    for (const c of [(n >> 16) & 255, (n >> 8) & 255, n & 255]) { body.writeFloatBE(c / 255, o); o += 4; }
    body.writeUInt16BE(2, o); // normal (not global/spot)
    const head = Buffer.alloc(6);
    head.writeUInt16BE(0x0001, 0);
    head.writeUInt32BE(body.length, 2);
    return Buffer.concat([head, body]);
  });
  const header = Buffer.alloc(12);
  header.write('ASEF', 0, 'ascii');
  header.writeUInt16BE(1, 4);
  header.writeUInt16BE(0, 6);
  header.writeUInt32BE(blocks.length, 8);
  return Buffer.concat([header, ...blocks]);
}
