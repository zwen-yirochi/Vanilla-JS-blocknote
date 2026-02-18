/**
 * workLoop.js - 스케줄링, Fiber 관리, 렌더링 진입점
 *
 * React의 ReactFiberWorkLoop.js에 대응한다.
 *
 * 책임:
 *   1. Fiber 배열의 유일한 소유자 (fiberCtx 콜백으로 reconciler에 제공)
 *   2. 마이크로태스크 기반 배치 스케줄링
 *   3. Render Phase → Commit Phase 오케스트레이션
 *   4. 최상위 render() 진입점
 */

import { vnodeLabel } from './shared.js';
import { setRerenderFn, flushEffects } from '../dispatcher/Dispatcher.js';
import { mountTree, reconcile } from './reconciler.js';
import { commitPhase } from './commitWork.js';

// ==================== 루트 상태 ====================

let rootVNode = null;
let rootContainer = null;
let prevTree = null;

// ==================== Fiber 관리 ====================
//
// fibers 배열과 fiberIndex는 이 모듈만 소유한다.
// reconciler는 fiberCtx 콜백을 통해 Fiber를 할당받는다.

let fibers = [];
let fiberIndex = 0;

// reconciler에 제공되는 Fiber 컨텍스트.
// reconciler는 이 객체를 통해서만 Fiber에 접근한다.
//   alloc()    — 다음 Fiber를 할당하고 인덱스를 1 전진
//   skip(n)    — memo bailout 시 서브트리의 Fiber n개를 건너뜀
//   getIndex() — 현재 인덱스 조회 (subtreeSize 계산용)
const fiberCtx = {
    alloc() {
        const idx = fiberIndex++;
        if (!fibers[idx]) {
            fibers[idx] = { hooks: [], output: null };
        }
        return { idx, fiber: fibers[idx] };
    },
    skip(count) {
        fiberIndex += count;
    },
    getIndex() {
        return fiberIndex;
    },
};

// ==================== 배치 스케줄링 ====================
//
// 마이크로태스크 큐에 리렌더를 예약한다.
// setState가 동기적으로 여러 번 호출되어도 렌더링은 한 번만 실행된다.

let isScheduled = false;

function requestRerender() {
    if (isScheduled) {
        console.log('%c[Batch]%c Rerender already scheduled, skipping', 'color:#9333ea;font-weight:bold', '');
        return;
    }
    isScheduled = true;
    console.log('%c[Batch]%c Rerender scheduled (microtask queued)', 'color:#9333ea;font-weight:bold', '');

    Promise.resolve().then(() => {
        isScheduled = false;
        doRerender();
    });
}

// ==================== Rerender 오케스트레이션 ====================

function doRerender() {
    fiberIndex = 0;   // Fiber 인덱스만 리셋 (fibers 배열은 유지!)

    console.group('%c=== Rerender ===', 'color:#dc2626;font-weight:bold');

    // Render Phase: patches 수집 (DOM 조작 없음)
    const patches = [];
    console.group('%c[Render Phase]%c VNode 트리 비교 → patches 수집', 'color:#2563eb;font-weight:bold', '');
    reconcile(prevTree, rootVNode, patches, rootContainer, fiberCtx);
    console.groupEnd();
    console.log(`%c[Render Phase]%c ${patches.length} patches 수집 완료`, 'color:#2563eb;font-weight:bold', '');

    // Commit Phase: patches를 순회하며 DOM에 일괄 반영
    console.group(`%c[Commit Phase]%c ${patches.length} patches → DOM 반영`, 'color:#059669;font-weight:bold', '');
    commitPhase(patches);
    console.groupEnd();

    prevTree = rootVNode;
    flushEffects();

    console.groupEnd();
}

// ==================== 최상위 render ====================

export function render(vnode, container) {
    console.log('%c[Initial Render]%c ' + vnodeLabel(vnode), 'color:#dc2626;font-weight:bold', '');

    rootVNode = vnode;
    rootContainer = container;
    prevTree = null;
    fibers = [];
    fiberIndex = 0;
    setRerenderFn(requestRerender);

    container.innerHTML = '';
    const dom = mountTree(vnode, fiberCtx);
    if (dom) container.appendChild(dom);
    prevTree = vnode;
    flushEffects();
}
