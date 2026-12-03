import { useCallback, useEffect, useState } from 'react';

import { DEFAULT_ROUTE as DEFAULT, parse, serialize, type Route } from './routeState';
export type { Route, Mode, KindFilter, Product, Ui5Mode, AbapZone } from './routeState';
export { PRODUCTS, UI5_MODES, productOf, modeForProduct, switchProduct, switchAbapZone } from './routeState';

export function useRoute(): [Route, (patch: Partial<Route>, push?: boolean) => void] {
  const [route, setRoute] = useState<Route>(() => ({ ...DEFAULT, ...parse(location.hash) }));
  useEffect(() => {
    const on = () => setRoute({ ...DEFAULT, ...parse(location.hash) });
    window.addEventListener('popstate', on);
    window.addEventListener('hashchange', on);
    return () => { window.removeEventListener('popstate', on); window.removeEventListener('hashchange', on); };
  }, []);
  const update = useCallback((patch: Partial<Route>, push = false) => {
    setRoute((prev) => {
      const next = { ...prev, ...patch };
      const url = serialize(next);
      if (url !== (location.hash || '#')) {
        // 방문 기록에 직전 주소를 남겨 “뒤로: 이전 개념”을 보여 준다. 같은 칸을 고쳐 쓸 때는 남긴 값을 유지한다.
        if (push) history.pushState({ from: location.hash }, '', url);
        else history.replaceState(history.state, '', url);
      }
      return next;
    });
  }, []);
  return [route, update];
}
