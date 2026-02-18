/**
 * useState - 상태 관리 Hook
 *
 * 의존성: Dispatcher.js만 (renderer는 모른다)
 */

import { getCurrentFiber, getHookIndex, scheduleRerender } from '../dispatcher/Dispatcher.js';

export function useState(initialValue) {
    const fiber = getCurrentFiber();
    const idx = getHookIndex();

    // 첫 렌더링: 초기값 저장
    if (fiber.hooks[idx] === undefined) {
        fiber.hooks[idx] = typeof initialValue === 'function'
            ? initialValue()
            : initialValue;
    }

    // setState: 값 변경 + 리렌더링 예약
    const setState = (newValue) => {
        const prev = fiber.hooks[idx];
        const next = typeof newValue === 'function' ? newValue(prev) : newValue;

        if (!Object.is(prev, next)) {
            console.log(`%c[setState]%c hooks[${idx}]:`, 'color:#d97706;font-weight:bold', '', prev, '→', next);
            fiber.hooks[idx] = next;
            scheduleRerender();
        }
    };

    return [fiber.hooks[idx], setState];
}
