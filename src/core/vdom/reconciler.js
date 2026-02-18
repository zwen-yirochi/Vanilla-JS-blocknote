/**
 * reconciler.js - Render Phase (재조정)
 *
 * React의 ReactFiberBeginWork.js + ReactChildFiber.js에 대응한다.
 *
 * 두 가지 경로를 처리한다:
 *   1. Mount (mountTree) — 새 VNode 트리를 최초로 DOM으로 변환
 *   2. Reconcile (reconcile) — 이전/새 VNode 트리를 비교하여 patches 수집
 *
 * Fiber 할당은 workLoop이 소유하며, allocFiber 콜백으로 주입받는다.
 * → workLoop → reconciler 단방향 의존, 순환 참조 없음.
 */

import { TEXT_NODE, normalizeChildren, getDom, vnodeLabel, domLabel, changedKeys } from './shared.js';
import { Fragment } from './VNode.js';
import { startRender, finishRender } from '../dispatcher/Dispatcher.js';
import { createInstance, createTextInstance } from './hostConfig.js';

// ==================== Mount: VNode → DOM ====================
//
// 새 VNode 서브트리를 재귀적으로 순회하며 실제 DOM을 생성한다.
// 컴포넌트를 만나면 allocFiber()로 Fiber를 할당받아 호출한다.
// 생성된 DOM은 아직 문서에 마운트되지 않은 상태다.

export function mountTree(vnode, allocFiber) {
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
            const dom = mountTree(child, allocFiber);
            if (dom) fragment.appendChild(dom);
        }
        vnode._dom = children.length > 0 ? getDom(children[0]) : null;
        return fragment;
    }

    // 함수형 컴포넌트
    if (typeof vnode.type === 'function') {
        const { idx, fiber } = allocFiber();

        startRender(fiber);
        const childVNode = vnode.type(vnode.props);
        finishRender();

        fiber.output = childVNode;

        const dom = mountTree(childVNode, allocFiber);
        vnode._dom = getDom(childVNode);
        return dom;
    }

    // HTML 요소
    const element = createInstance(vnode.type, vnode.props);
    vnode._dom = element;

    const children = normalizeChildren(vnode.props.children);
    vnode.props.children = children;
    for (const child of children) {
        const dom = mountTree(child, allocFiber);
        if (dom) element.appendChild(dom);
    }

    return element;
}

// ==================== Reconcile: 이전 ↔ 새 VNode 비교 ====================
//
// 이전 VNode(oldVNode)과 새 VNode(newVNode)을 비교하여
// patches 배열에 변경 사항을 수집한다. DOM은 일절 건드리지 않는다.

export function reconcile(oldVNode, newVNode, patches, parentDOM, allocFiber) {
    // Case 1: 새 노드 추가
    if (oldVNode == null) {
        if (newVNode == null) return;
        console.log(`[reconcile] CREATE ${vnodeLabel(newVNode)}`);
        const dom = mountTree(newVNode, allocFiber);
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
        const newDOM = mountTree(newVNode, allocFiber);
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
        reconcileChildren(oldVNode, newVNode, patches, dom, allocFiber);
        return;
    }

    // Case 6: 같은 함수형 컴포넌트
    if (typeof newVNode.type === 'function') {
        reconcileComponent(oldVNode, newVNode, patches, parentDOM, allocFiber);
        return;
    }

    // Case 7: Fragment
    if (newVNode.type === Fragment) {
        console.log('[reconcile] FRAGMENT');
        reconcileFragmentChildren(oldVNode, newVNode, patches, parentDOM, allocFiber);
        return;
    }
}

// ==================== 컴포넌트 재조정 ====================
//
// 1. allocFiber()로 기존 Fiber를 가져온다
// 2. startRender(fiber) — Dispatcher에 현재 Fiber 등록
// 3. 컴포넌트 함수를 다시 호출한다 — 내부의 useState가 Fiber에서 최신 상태를 읽음
// 4. finishRender() — Dispatcher 정리
// 5. 이전 출력(fiber.output)과 새 출력(newChildVNode)을 reconcile
// 6. fiber.output을 새 출력으로 갱신

function reconcileComponent(oldVNode, newVNode, patches, parentDOM, allocFiber) {
    const { idx, fiber } = allocFiber();
    const name = newVNode.type.name || 'Anonymous';

    console.groupCollapsed(`[component] <${name}> fiber #${idx}`);

    startRender(fiber);
    const newChildVNode = newVNode.type(newVNode.props);
    finishRender();

    const oldChildVNode = fiber.output;
    reconcile(oldChildVNode, newChildVNode, patches, parentDOM, allocFiber);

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

function reconcileChildren(oldVNode, newVNode, patches, parentDOM, allocFiber) {
    // contentEditable 요소는 자체적으로 DOM을 관리하므로 자식 diffing 스킵
    if (parentDOM.contentEditable === 'true') return;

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
    oldKeyedMap.forEach((child, key) => {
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
        reconcile(oldChild, newChild, patches, parentDOM, allocFiber);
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

function reconcileFragmentChildren(oldVNode, newVNode, patches, parentDOM, allocFiber) {
    const oldChildren = normalizeChildren(oldVNode.props.children);
    const newChildren = normalizeChildren(newVNode.props.children);
    newVNode.props.children = newChildren;

    const maxLen = Math.max(oldChildren.length, newChildren.length);
    for (let i = 0; i < maxLen; i++) {
        reconcile(oldChildren[i] || null, newChildren[i] || null, patches, parentDOM, allocFiber);
    }

    newVNode._dom = newChildren.length > 0 ? getDom(newChildren[0]) : null;
}
