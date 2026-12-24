import { useEffect, useState } from 'react';
import { loadConcepts } from '../data';
import type { ConceptDoc } from '../types';

export function useConcepts(on: boolean): { doc: ConceptDoc | null; loading: boolean; error: boolean; retry: () => void } {
  const [st, setSt] = useState<{ doc: ConceptDoc | null; error: boolean; done: boolean }>({ doc: null, error: false, done: false });
  useEffect(() => {
    if (!on || st.done) return;
    let live = true;
    loadConcepts().then((doc) => live && setSt({ doc, error: false, done: true })).catch(() => live && setSt({ doc: null, error: true, done: true }));
    return () => { live = false; };
  }, [on, st.done]);
  return { doc: st.doc, loading: on && !st.done, error: st.error, retry: () => setSt({ doc: null, error: false, done: false }) };
}
