const log = (s) => { document.getElementById('o').textContent += s + '\n'; window.__log = (window.__log ?? '') + s + '\n'; };
try {
  const { pipeline, env } = await import('/web/tw.js');
  env.allowRemoteModels = false; env.allowLocalModels = true; env.localModelPath = '/models/';
  env.backends.onnx.wasm.wasmPaths = '/web/ort/'; env.useBrowserCache = false;
  const name = new URLSearchParams(location.search).get('m') ?? 'e5s';
  let t = performance.now();
  const ext = await pipeline('feature-extraction', name, { dtype: 'q8', device: 'wasm' });
  log(`load ${name} ms ${Math.round(performance.now() - t)} crossOriginIsolated=${self.crossOriginIsolated}`);
  const qs = ['날짜를 고르는 달력을 보여주고 싶어요', '표에서 행을 여러 개 선택했을 때 알림을 받고 싶어', '대화상자를 닫을 때 확인 메시지를 띄우려면'];
  for (const q of qs) { t = performance.now(); const r = await ext('query: ' + q, { pooling: 'mean', normalize: true }); log(`query ms ${Math.round(performance.now() - t)} dim ${r.dims[1]}`); }
  log('DONE');
} catch (e) { log('ERROR ' + (e?.message ?? e)); log('DONE'); }
