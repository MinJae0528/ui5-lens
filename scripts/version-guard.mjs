// data/versions.json 의 값은 캐시 폴더 이름과 다운로드 주소에 쓰인다. 경로 이탈(../)이나 특수문자가 섞이지 않게 형식을 검사한다.
//   minor: 1.154 형식, path: 1.154.0 형식(또는 호스팅 별칭인 1.108 형식)
const MINOR = /^\d+\.\d+$/;
const PATH = /^\d+\.\d+(\.\d+)?$/;

export function assertSafeVersion(v) {
  if (typeof v?.minor !== 'string' || !MINOR.test(v.minor)) throw new Error(`data/versions.json: minor 형식 오류 (${JSON.stringify(v?.minor)}), 예: 1.154`);
  if (v.hosted && (typeof v.path !== 'string' || !PATH.test(v.path))) throw new Error(`data/versions.json: path 형식 오류 (${JSON.stringify(v.path)}), 예: 1.154.0 또는 1.108`);
  return v;
}
export function assertSafeVersions(list) { list.forEach(assertSafeVersion); return list; }
