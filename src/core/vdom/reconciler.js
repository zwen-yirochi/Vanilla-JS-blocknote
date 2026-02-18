/**
 * reconciler.js - Render Phase (재조정)
 *
 * React의 ReactFiberBeginWork.js + ReactChildFiber.js에 대응한다.
 *
 * 두 가지 경로를 처리한다:
 *   1. Mount (mountTree) — 새 VNode 트리를 최초로 DOM으로 변환
 *   2. Reconcile (reconcile) — 이전/새 VNode 트리를 비교하여 patches 수집
 *
 * Fiber 할당은 workLoop이 소유하며, fiberCtx 객체로 주입받는다.
 *   fiberCtx.alloc()    — Fiber 할당
 *   fiberCtx.skip(n)    — memo bailout 시 서브트리 건너뜀
 *   fiberCtx.getIndex() — subtreeSize 계산용
 */

import { TEXT_NODE, normalizeChildren, getDom, vnodeLabel, domLabel, changedKeys } from './shared.js';
import { Fragment } from './VNode.js';
import { MEMO_TYPE } from './memo.js';
import { startRender, finishRender } from '../dispatcher/Dispatcher.js';
import { createInstance, createTextInstance } from './hostConfig.js';

// ==================== Mount: VNode → DOM ====================
//
// 새 VNode 서브트리를 재귀적으로 순회하며 실제 DOM을 생성한다.
// 컴포넌트를 만나면 fiberCtx.alloc()로 Fiber를 할당받아 호출한다.
// 생성된 DOM은 아직 문서에 마운트되지 않은 상태다.

export function mountTree(vnode, fiberCtx) {
    if (vnode == null) return null;

    // 텍스트 노드
    if (vnode.type === TEXT_NODE) {
        const dom = createTextInstance(vnode.props.text);
        vnode._dom = dom;
        return dom;
    }

    // 정규화되지 않은 텍스트 (안전장치)
    if (typeof vnode === 'string' || typeof vnode === 'number') {
        return createTextInstance(String(vnode));
    }

    // Fragment → 자식만 마운트
    if (vnode.type === Fragment) {
        const fragment = document.createDocumentFragment();
        const children = normalizeChildren(vnode.props.children);
        vnode.props.children = children;
        for (const child of children) {
            const dom = mountTree(child, fiberCtx);
            if (dom) fragment.appendChild(dom);
        }
        vnode._dom = children.length > 0 ? getDom(children[0]) : null;
        return fragment;
    }

    // 함수형 컴포넌트 (memo 포함)
    if (typeof vnode.type === 'function' || vnode.type?.$$typeof === MEMO_TYPE) {
        const isMemo = vnode.type?.$$typeof === MEMO_TYPE;
        const Component = isMemo ? vnode.type.type : vnode.type;

        const { idx, fiber } = fiberCtx.alloc();

        startRender(fiber);
        const childVNode = Component(vnode.props);
        finishRender();

        fiber.output = childVNode;

        const dom = mountTree(childVNode, fiberCtx);
        vnode._dom = getDom(childVNode);

        // 서브트리 크기 기록 (memo bailout에서 skip할 fiber 수)
        fiber.subtreeSize = fiberCtx.getIndex() - idx;

        return dom;
    }

    // HTML 요소
    const element = createInstance(vnode.type, vnode.props);
    vnode._dom = element;

    const children = normalizeChildren(vnode.props.children);
    vnode.props.children = children;
    for (const child of children) {
        const dom = mountTree(child, fiberCtx);
        if (dom) element.appendChild(dom);
    }

    return element;
}

// ==================== Reconcile: 이전 ↔ 새 VNode 비교 ====================
//
// 이전 VNode(oldVNode)과 새 VNode(newVNode)을 비교하여
// patches 배열에 변경 사항을 수집한다. DOM은 일절 건드리지 않는다.

export function reconcile(oldVNode, newVNode, patches, parentDOM, fiberCtx) {
    // Case 1: 새 노드 추가
    if (oldVNode == null) {
        if (newVNode == null) return;
        console.log(`[reconcile] CREATE ${vnodeLabel(newVNode)}`);
        const dom = mountTree(newVNode, fiberCtx);
        if (dom) patches.push({ type: 'CREATE', parent: parentDOM, dom });
        return;
    }

    // Case 2: 노드 제거
    if (newVNode == null) {
        console.log(`[reconcile] REMOVE ${vnodeLabel(oldVNode)}`);
        const dom = getDom(oldVNode);
        if (dom) patches.push({ type: 'REMOVE', dom });
        return;
    }

    // Case 3: 텍스트 노드 비교
    if (oldVNode.type === TEXT_NODE && newVNode.type === TEXT_NODE) {
        newVNode._dom = oldVNode._dom;
        if (oldVNode.props.text !== newVNode.props.text) {
            console.log(`[reconcile] TEXT "${oldVNode.props.text}" → "${newVNode.props.text}"`);
            patches.push({ type: 'UPDATE_TEXT', dom: oldVNode._dom, newText: newVNode.props.text });
        }
        return;
    }

    // Case 4: 타입이 다름 → 교체
    if (oldVNode.type !== newVNode.type) {
        console.log(`[reconcile] REPLACE ${vnodeLabel(oldVNode)} → ${vnodeLabel(newVNode)}`);
        const newDOM = mountTree(newVNode, fiberCtx);
        const oldDOM = getDom(oldVNode);
        if (oldDOM && newDOM) {
            patches.push({ type: 'REPLACE', parent: parentDOM, newDom: newDOM, oldDom: oldDOM });
        } else if (newDOM) {
            patches.push({ type: 'CREATE', parent: parentDOM, dom: newDOM });
        }
        return;
    }

    // Case 5: 같은 HTML 요소 → props + 자식 비교
    if (typeof newVNode.type === 'string') {
        const dom = oldVNode._dom;
        newVNode._dom = dom;
        const { changed, removed } = changedKeys(oldVNode.props, newVNode.props);
        if (changed.length > 0 || removed.length > 0) {
            console.log(`[reconcile] UPDATE <${newVNode.type}> changed:[${changed}] removed:[${removed}]`);
        } else {
            console.log(`[reconcile] UPDATE <${newVNode.type}> (no prop changes)`);
        }
        patches.push({ type: 'UPDATE_PROPS', dom, oldProps: oldVNode.props, newProps: newVNode.props });
        reconcileChildren(oldVNode, newVNode, patches, dom, fiberCtx);
        return;
    }

    // Case 6: 같은 함수형 컴포넌트 (memo 포함)
    if (typeof newVNode.type === 'function' || newVNode.type?.$$typeof === MEMO_TYPE) {
        reconcileComponent(oldVNode, newVNode, patches, parentDOM, fiberCtx);
        return;
    }

    // Case 7: Fragment
    if (newVNode.type === Fragment) {
        console.log('[reconcile] FRAGMENT');
        reconcileFragmentChildren(oldVNode, newVNode, patches, parentDOM, fiberCtx);
        return;
    }
}

// ==================== 컴포넌트 재조정 ====================
//
// memo 컴포넌트인 경우:
//   1. fiberCtx.alloc()로 Fiber를 가져온다
//   2. compare(oldProps, newProps) → true이면 bailout
//      bailout 시 fiberCtx.skip()으로 서브트리의 Fiber를 건너뛴다
//   3. false이면 일반 컴포넌트와 동일하게 처리
//
// 일반 컴포넌트인 경우:
//   1. fiberCtx.alloc()로 Fiber를 가져온다
//   2. startRender → 컴포넌트 호출 → finishRender
//   3. 이전 출력(fiber.output)과 새 출력을 reconcile
//   4. fiber.subtreeSize 갱신 (다음 bailout에서 사용)

function reconcileComponent(oldVNode, newVNode, patches, parentDOM, fiberCtx) {
    const isMemo = newVNode.type?.$$typeof === MEMO_TYPE;
    const Component = isMemo ? newVNode.type.type : newVNode.type;
    const compare = isMemo ? newVNode.type.compare : null;

    const { idx, fiber } = fiberCtx.alloc();
    const name = Component.name || 'Anonymous';

    // ── Memo bailout ──
    // fiber.output이 있다 = 이전 렌더 결과가 존재 (초기 마운트가 아님)
    // compare()가 true를 반환하면 props가 동일하다고 판단, 컴포넌트 호출을 건너뛴다.
    if (isMemo && fiber.output) {
        if (compare(oldVNode.props, newVNode.props)) {
            console.log(
                `%c[memo]%c <${name}> bailout — props unchanged`,
                'color:#10b981;font-weight:bold', ''
            );

            // 이 컴포넌트의 서브트리에 속한 자식 Fiber들을 건너뛴다.
            // alloc()이 이미 자신의 인덱스를 1 전진시켰으므로, 나머지만 skip.
            if (fiber.subtreeSize > 1) {
                fiberCtx.skip(fiber.subtreeSize - 1);
            }

            // 이전 출력의 DOM을 그대로 재사용
            newVNode._dom = getDom(fiber.output);
            return;
        }
    }

    // ── 일반 경로: 컴포넌트 호출 + reconcile ──
    console.groupCollapsed(`[component] <${name}${isMemo ? ' (memo)' : ''}> fiber #${idx}`);

    startRender(fiber);
    const newChildVNode = Component(newVNode.props);
    finishRender();

    const oldChildVNode = fiber.output;
    reconcile(oldChildVNode, newChildVNode, patches, parentDOM, fiberCtx);

    // 서브트리 크기 갱신: 이 컴포넌트 + 그 아래 모든 컴포넌트의 Fiber 수
    fiber.subtreeSize = fiberCtx.getIndex() - idx;

    fiber.output = newChildVNode;
    newVNode._dom = getDom(newChildVNode);

    console.groupEnd();
}

// ==================== 자식 재조정 (key 기반) ====================
//
// 1단계: 이전 자식을 key → child로 매핑
// 2단계: 새 자식에서 사용되지 않는 이전 자식을 REMOVE (먼저 수집)
// 3단계: 새 자식 순서대로 reconcile (CREATE/UPDATE/REPLACE 수집)
// 4단계: REORDER patch로 DOM 순서 보장

function reconcileChildren(oldVNode, newVNode, patches, parentDOM, fiberCtx) {
    const oldChildren = normalizeChildren(oldVNode.props.children);
    const newChildren = normalizeChildren(newVNode.props.children);

    // 정규화된 자식 저장 (다음 reconciliation에서 사용)
    newVNode.props.children = newChildren;

    // 1단계: 이전 자식을 key → child로 매핑 (O(1) 검색용)
    const oldKeyedMap = new Map();
    oldChildren.forEach((child, i) => {
        const key = child?.key ?? `__index_${i}`;
        oldKeyedMap.set(key, child);
    });

    // 사용될 key를 미리 수집
    const usedKeys = new Set();
    newChildren.forEach((newChild, i) => {
        const key = newChild?.key ?? `__index_${i}`;
        usedKeys.add(key);
    });

    // 제거될 key 수 집계
    let removeCount = 0;
    oldKeyedMap.forEach((_, key) => {
        if (!usedKeys.has(key)) removeCount++;
    });

    const newOnly = newChildren.length - (oldChildren.length - removeCount);
    console.log(
        `[children] ${domLabel(parentDOM)} | ${oldChildren.length} → ${newChildren.length} | removed:${removeCount} new:${newOnly > 0 ? newOnly : 0}`
    );

    // 2단계: 새 트리에 없는 이전 자식 제거 (REMOVE를 먼저 수집)
    oldKeyedMap.forEach((child, key) => {
        if (!usedKeys.has(key)) {
            const dom = getDom(child);
            if (dom) patches.push({ type: 'REMOVE', dom });
        }
    });

    // 3단계: 새 자식 순서대로 reconcile
    newChildren.forEach((newChild, i) => {
        const key = newChild?.key ?? `__index_${i}`;
        const oldChild = oldKeyedMap.get(key) || null;
        reconcile(oldChild, newChild, patches, parentDOM, fiberCtx);
    });

    // 4단계: DOM 순서 보장 (REORDER patch)
    // REMOVE와 CREATE가 모두 commit된 후 실행되어야 하므로 마지막에 push한다.
    const childDoms = newChildren.map(child => getDom(child)).filter(Boolean);
    if (childDoms.length > 0) {
        patches.push({ type: 'REORDER', parent: parentDOM, childDoms });
    }
}

// ==================== Fragment 재조정 ====================
// Fragment는 자체 DOM이 없으므로 자식만 비교한다.

function reconcileFragmentChildren(oldVNode, newVNode, patches, parentDOM, fiberCtx) {
    const oldChildren = normalizeChildren(oldVNode.props.children);
    const newChildren = normalizeChildren(newVNode.props.children);
    newVNode.props.children = newChildren;

    const maxLen = Math.max(oldChildren.length, newChildren.length);
    for (let i = 0; i < maxLen; i++) {
        reconcile(oldChildren[i] || null, newChildren[i] || null, patches, parentDOM, fiberCtx);
    }

    newVNode._dom = newChildren.length > 0 ? getDom(newChildren[0]) : null;
}
