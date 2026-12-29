import { readFileSync, createReadStream } from 'node:fs';
import { gzipSync, brotliCompressSync, constants } from 'node:zlib';
import { createHash } from 'node:crypto';
const files = process.argv.slice(2);
for (const f of files) {
  const b = readFileSync(f); const sha = createHash('sha256').update(b).digest('hex').slice(0, 16);
  const gz = gzipSync(b, { level: 6 }).length, br = brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 9, [constants.BROTLI_PARAM_LGWIN]: 24, [constants.BROTLI_PARAM_SIZE_HINT]: b.length } }).length;
  console.log(JSON.stringify({ f, raw: b.length, gzip: gz, brotli9: br, sha256_16: sha }));
}
