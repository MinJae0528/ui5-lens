/** 라이브러리 자료 색인: 블록마다 [첫 클래스 이름, 시작 바이트, 길이]. 이름순이다(scripts/lib-pack.mjs). */
export type LibBlock = [first: string, off: number, len: number];

/** name 이 들어 있을 블록: 첫 이름이 name 이하인 마지막 블록. 어느 블록의 범위에도 없을 수 있으므로 실제 존재 여부는 받은 뒤 확인한다. */
export function findBlock(blocks: LibBlock[], name: string): LibBlock | null {
  let lo = 0, hi = blocks.length - 1, at = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (blocks[mid][0] <= name) { at = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return at < 0 ? null : blocks[at];
}
