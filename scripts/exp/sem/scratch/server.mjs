// 시험용 정적 서버: ?csp=1 이면 사이트와 같은 CSP 헤더를 붙인다. 포트 8099.
import http from 'node:http'; import { readFileSync, existsSync, statSync, createReadStream } from 'node:fs'; import { extname, join } from 'node:path';
const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const types = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.onnx': 'application/octet-stream' };
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'); const p = join(root, decodeURIComponent(u.pathname.replace(/^\/web\//, '/web/')));
  if (!existsSync(p) || statSync(p).isDirectory()) { res.writeHead(404); return res.end('nf'); }
  const h = { 'Content-Type': types[extname(p)] ?? 'application/octet-stream', 'Content-Length': statSync(p).size };
  if (u.searchParams.get('csp') === '1' || req.headers.referer?.includes('csp=1')) h['Content-Security-Policy'] = CSP;
  res.writeHead(200, h); createReadStream(p).pipe(res);
}).listen(8099, '127.0.0.1');
