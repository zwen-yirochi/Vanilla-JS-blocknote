/**
 * Dispatcher - renderer와 hooks 사이의 공유 상태
 *
 *   renderer.js → Dispatcher ← useState.js, useEffect.js
 */

let currentFiber = null;
let hookIndex = 0;
let rerenderFn = null;

// ==================== renderer가 호출 ====================

export function startRender(fiber) {
    currentFiber = fiber;
    hookIndex = 0;
}

export function finishRender() {
    currentFiber = null;
}

export function setRerenderFn(fn) {
    rerenderFn = fn;
}

// ==================== hooks가 호출 ====================

export function getCurrentFiber() {
    return currentFiber;
}

export function getHookIndex() {
    return hookIndex++;
}

export function scheduleRerender() {
    if (rerenderFn) rerenderFn();
}

// ==================== Effect 큐 ====================
// useEffect는 렌더링 중에 여기에 등록만 하고,
// renderer가 DOM 업데이트 후 flushEffects()로 실행한다.

let pendingEffects = [];

export function pushEffect(effect) {
    pendingEffects.push(effect);
}

export function flushEffects() {
    const effects = pendingEffects;
    pendingEffects = [];

    if (effects.length > 0) {
        console.log(`%c[Effects]%c ${effects.length} effect(s) flushing`, 'color:#6366f1;font-weight:bold', '');
    }

    for (const { hookData, callback } of effects) {
        // 이전 cleanup 실행
        if (hookData.cleanup) hookData.cleanup();

        // callback 실행, 반환된 cleanup 저장
        const cleanup = callback();
        hookData.cleanup = typeof cleanup === 'function' ? cleanup : null;
    }
}
