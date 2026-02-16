/**
 * useRef.js
 * 참조 Hook - 리렌더링 없이 값을 유지하는 mutable 객체
 */

import { getCurrentFiber, getHookIndex } from '../dispatcher/Dispatcher.js';

export function useRef(initialValue) {
    const fiber = getCurrentFiber();
    const idx = getHookIndex();

    if (fiber.hooks[idx] === undefined) {
        fiber.hooks[idx] = { current: initialValue };
    }

    return fiber.hooks[idx];
}
