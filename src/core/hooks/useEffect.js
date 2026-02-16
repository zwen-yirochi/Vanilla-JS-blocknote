/**
 * useEffect - 부수 효과 Hook
 *
 * 렌더링 중: deps 비교 → 변경됐으면 pendingEffects에 등록
 * 렌더링 후: renderer가 flushEffects() 호출 → cleanup 후 callback 실행
 *
 * 사용법:
 *   useEffect(() => { console.log('매 렌더'); });
 *   useEffect(() => { console.log('마운트'); }, []);
 *   useEffect(() => { console.log(count); }, [count]);
 *   useEffect(() => {
 *       const id = setInterval(...);
 *       return () => clearInterval(id);  // cleanup
 *   }, []);
 */

import { getCurrentFiber, getHookIndex, pushEffect } from '../dispatcher/Dispatcher.js';

export function useEffect(callback, deps) {
    const fiber = getCurrentFiber();
    const idx = getHookIndex();

    const hook = fiber.hooks[idx];

    if (hook === undefined) {
        // 첫 렌더링: 항상 실행
        fiber.hooks[idx] = { deps: deps ? [...deps] : null, cleanup: null };
        pushEffect({ hookData: fiber.hooks[idx], callback });
        return;
    }

    // 리렌더링: deps 비교
    const depsChanged =
        !deps ||                                           // deps 없음 → 매번 실행
        !hook.deps ||                                      // 이전에 deps 없었음
        deps.length !== hook.deps.length ||                // 길이 다름
        deps.some((d, i) => !Object.is(d, hook.deps[i])); // 값 다름

    if (depsChanged) {
        hook.deps = deps ? [...deps] : null;
        pushEffect({ hookData: hook, callback });
    }
}
