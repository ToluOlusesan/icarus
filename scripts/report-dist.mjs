// One-line summary of the build output, printed after a quiet `vite build`.
import fs from 'node:fs';
import path from 'node:path';

let files = 0, bytes = 0, largest = { size: 0, file: '' };
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else {
      const { size } = fs.statSync(p);
      files++, (bytes += size);
      if (size > largest.size) largest = { size, file: path.relative('dist', p) };
    }
  }
})('dist');
const mb = (n) => (n / 1048576).toFixed(1) + ' MB';
console.log(`✓ dist/: ${files} files, ${mb(bytes)} (largest: ${largest.file}, ${mb(largest.size)})`);
