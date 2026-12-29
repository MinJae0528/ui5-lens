// 클래스 상세 자료(라이브러리별 api 문서 배열)를 "블록" 단위로 따로 gzip 해 한 파일로 이어 붙인다.
// 브라우저는 색인(blocks.json.gz)에서 클래스가 든 블록의 바이트 범위를 찾아 그 블록만 Range 요청으로 받는다(src/data.ts).
// 확장자를 .pack(바이너리)으로 둔 이유: .gz 는 일부 서버가 Content-Encoding: gzip 으로 보내 브라우저가 알아서 풀어 버려 바이트 범위가 어긋난다. 그래도 앱은 어긋남을 감지해 전체 받기로 대체한다.
// 이어 붙인 파일은 그 자체로도 올바른 gzip(여러 멤버)이다.
import { gunzipSync, gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';

export const BLOCK_RAW = 64 * 1024; // 블록 하나의 압축 전 크기 목표. 64KB 이면 전체 크기 +11%, 평균 블록 약 12KB(1.154 측정)

/** docs → { buf, blocks: [[블록 첫 클래스 이름, 시작 바이트, 길이], ...] } (이름순) */
export function packLib(docs) {
  const sorted = [...docs].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const parts = [], blocks = [];
  let cur = [], size = 0, off = 0;
  const flush = () => {
    if (!cur.length) return;
    const gz = gzipSync(Buffer.from(JSON.stringify(cur), 'utf8'), { level: 9 });
    blocks.push([cur[0].name, off, gz.length]); parts.push(gz); off += gz.length; cur = []; size = 0;
  };
  for (const d of sorted) { cur.push(d); size += JSON.stringify(d).length; if (size >= BLOCK_RAW) flush(); }
  flush();
  return { buf: Buffer.concat(parts), blocks };
}

/** 개발용 스크립트가 라이브러리 전체를 한 번에 읽을 때 쓴다. */
export function readLibAll(minor, lib) {
  const dir = `public/data/v/${minor}/lib`;
  const idx = JSON.parse(gunzipSync(readFileSync(`${dir}/blocks.json.gz`)).toString('utf8'));
  const pack = readFileSync(`${dir}/${encodeURIComponent(lib)}.pack`);
  return (idx[lib] ?? []).flatMap(([, off, len]) => JSON.parse(gunzipSync(pack.subarray(off, off + len)).toString('utf8')));
}

/** 빌드 검증: 모든 클래스가 자기 블록에서 원본과 똑같이 풀려야 하고(이름 이진 탐색으로 찾은 블록 기준), 아니면 빌드를 멈춘다. */
export function verifyPack(docs, buf, blocks, label) {
  const find = (name) => { let lo = 0, hi = blocks.length - 1, at = -1; while (lo <= hi) { const mid = (lo + hi) >> 1; if (blocks[mid][0] <= name) { at = mid; lo = mid + 1; } else hi = mid - 1; } return at < 0 ? null : blocks[at]; };
  const cache = new Map();
  for (const d of docs) {
    const blk = find(d.name);
    if (!blk) throw new Error(label + ': 블록 없음 ' + d.name);
    if (!cache.has(blk[1])) cache.set(blk[1], new Map(JSON.parse(gunzipSync(buf.subarray(blk[1], blk[1] + blk[2])).toString('utf8')).map((x) => [x.name, x])));
    const got = cache.get(blk[1]).get(d.name);
    if (!got || JSON.stringify(got) !== JSON.stringify(d)) throw new Error(label + ': 블록에서 풀린 내용이 원본과 다름 ' + d.name);
  }
}
