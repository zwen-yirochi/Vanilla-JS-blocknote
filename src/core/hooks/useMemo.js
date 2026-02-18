/**
 * useMemo - 메모이제이션 Hook
 *
 * deps가 변경되지 않으면 이전 계산 결과를 재사용한다.
 * 매 렌더마다 새로 생성되는 객체/배열을 방지하여 불필요한 리렌더를 줄인다.
 *
 * 사용법:
 *   const memoized = useMemo(() => expensiveComputation(a, b), [a, b]);
 *   const stableObj = useMemo(() => ({ key: value }), [value]);
 */

import { getCurrentFiber, getHookIndex } from '../dispatcher/Dispatcher.js';

export function useMemo(factory, deps) {
    const fiber = getCurrentFiber();
    const idx = getHookIndex();

    if (fiber.hooks[idx] === undefined) {
        // 첫 렌더링: factory 실행 + 결과 저장
        fiber.hooks[idx] = { value: factory(), deps: deps ? [...deps] : null };
        return fiber.hooks[idx].value;
    }

    const hook = fiber.hooks[idx];

    // deps 비교: Object.is로 각 요소를 비교
    const depsChanged =
        !deps ||                                           // deps 없음 → 매번 실행
        !hook.deps ||                                      // 이전에 deps 없었음
        deps.length !== hook.deps.length ||                // 길이 다름
        deps.some((d, i) => !Object.is(d, hook.deps[i])); // 값 다름

    if (depsChanged) {
        hook.value = factory();
        hook.deps = deps ? [...deps] : null;
    }

    return hook.value;
}
