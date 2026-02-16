/**
 * renderer.js - VNode → Real DOM + Reconciliation
 *
 */

import { finishRender, flushEffects, setRerenderFn, startRender } from '../dispatcher/Dispatcher.js';
import { Fragment } from './VNode.js';

// ==================== Fiber 관리 ====================

let rootVNode = null;
let rootContainer = null;

let fibers = [];
let fiberIndex = 0;

let rerenderScheduled = false;

function doRerender() {
    if (rerenderScheduled) return;
    rerenderScheduled = true;

    requestAnimationFrame(() => {
        rerenderScheduled = false;
        fiberIndex = 0;
        // innerHTML = '' 대신 reconcile로 기존 DOM을 패치
        reconcile(rootContainer, rootVNode, rootVNode, 0);
        flushEffects();
    });
}

// ==================== 초기 렌더: VNode → DOM ====================

function createDOM(vnode) {
    if (typeof vnode === 'string' || typeof vnode === 'number') {
        return document.createTextNode(vnode);
    }

    if (!vnode) return null;

    if (vnode.type === Fragment) {
        const fragment = document.createDocumentFragment();
        mountChildren(fragment, vnode.props.children);
        return fragment;
    }

    // 함수형 컴포넌트
    if (typeof vnode.type === 'function') {
        const idx = fiberIndex++;
        if (!fibers[idx]) {
            fibers[idx] = { hooks: [], output: null };
        }

        startRender(fibers[idx]);
        const childVNode = vnode.type(vnode.props);
        finishRender();

        // 컴포넌트의 출력을 Fiber에 저장 → reconcile 시 이전 트리로 사용
        fibers[idx].output = childVNode;

        return createDOM(childVNode);
    }

    // HTML 요소
    const element = document.createElement(vnode.type);

    for (const [key, value] of Object.entries(vnode.props)) {
        if (key === 'children') continue;
        setProp(element, key, value);
    }

    mountChildren(element, vnode.props.children);

    return element;
}

function mountChildren(parent, children) {
    if (!children) return;
    for (const child of children) {
        const dom = createDOM(child);
        if (dom) parent.appendChild(dom);
    }
}

// ==================== 재조정 (Reconciliation) ====================
//
// 이전 VNode과 새 VNode을 비교하여 실제 DOM을 최소한으로 수정한다.
// key 기반 리스트 diffing 없이, 인덱스 기반으로 자식을 비교한다.

function reconcile(parentDom, oldVNode, newVNode, index) {
    const domNode = parentDom.childNodes[index];

    // 1. 새 노드 추가
    if (oldVNode == null) {
        if (newVNode == null) return;
        parentDom.appendChild(createDOM(newVNode));
        return;
    }

    // 2. 노드 삭제
    if (newVNode == null) {
        parentDom.removeChild(domNode);
        return;
    }

    // 3. 둘 다 텍스트 → 내용만 비교
    if (isText(oldVNode) && isText(newVNode)) {
        if (String(oldVNode) !== String(newVNode)) {
            domNode.textContent = newVNode;
        }
        return;
    }

    // 4. 타입이 다름 → 교체
    if (!sameType(oldVNode, newVNode)) {
        parentDom.replaceChild(createDOM(newVNode), domNode);
        return;
    }

    // 5. 함수형 컴포넌트 (같은 타입)
    //    컴포넌트를 다시 실행하고, 이전 output과 새 output을 재조정
    if (typeof newVNode.type === 'function') {
        const idx = fiberIndex++;
        const fiber = fibers[idx];

        startRender(fiber);
        const newOutput = newVNode.type(newVNode.props);
        finishRender();

        reconcile(parentDom, fiber.output, newOutput, index);
        fiber.output = newOutput;
        return;
    }

    // 6. 같은 HTML 요소 → props 업데이트 + 자식 재조정
    updateProps(domNode, oldVNode.props, newVNode.props);
    reconcileChildren(domNode, oldVNode.props.children || [], newVNode.props.children || []);
}

function reconcileChildren(parentDom, oldChildren, newChildren) {
    // contentEditable 요소는 자체적으로 DOM을 관리하므로 자식 diffing 스킵
    if (parentDom.contentEditable === 'true') return;

    // 인덱스 기반 비교: 같은 위치의 노드끼리 비교
    for (let i = 0; i < newChildren.length; i++) {
        reconcile(parentDom, oldChildren[i] ?? null, newChildren[i], i);
    }

    // 새 트리보다 기존 노드가 많으면 뒤에서부터 제거
    while (parentDom.childNodes.length > newChildren.length) {
        parentDom.removeChild(parentDom.lastChild);
    }
}

function isText(vnode) {
    return typeof vnode === 'string' || typeof vnode === 'number';
}

function sameType(a, b) {
    if (isText(a) || isText(b)) return false;
    return a.type === b.type;
}

// ==================== Props 업데이트 ====================

function updateProps(dom, oldProps, newProps) {
    // 삭제된 props
    for (const key of Object.keys(oldProps)) {
        if (key === 'children') continue;
        if (!(key in newProps)) {
            removeProp(dom, key, oldProps[key]);
        }
    }

    // 추가/변경된 props
    for (const [key, value] of Object.entries(newProps)) {
        if (key === 'children') continue;
        if (oldProps[key] !== value) {
            setProp(dom, key, value, oldProps[key]);
        }
    }
}

function setProp(dom, key, value, oldValue) {
    // 이벤트: 이전 리스너 제거 → 새 리스너 등록
    if (key.startsWith('on') && typeof value === 'function') {
        const eventName = key.slice(2).toLowerCase();
        if (typeof oldValue === 'function') {
            dom.removeEventListener(eventName, oldValue);
        }
        dom.addEventListener(eventName, value);
        return;
    }

    if (key === 'className') { dom.className = value; return; }
    if (key === 'style' && typeof value === 'object') {
        // 이전 스타일 키를 리셋한 후 새 스타일 적용
        if (oldValue && typeof oldValue === 'object') {
            for (const k of Object.keys(oldValue)) {
                if (!(k in value)) dom.style[k] = '';
            }
        }
        Object.assign(dom.style, value);
        return;
    }
    if (key === 'value' || key === 'checked' || key === 'contentEditable') { dom[key] = value; return; }
    if (typeof value === 'boolean') { if (value) dom.setAttribute(key, ''); else dom.removeAttribute(key); return; }
    if (value != null) dom.setAttribute(key, value);
}

function removeProp(dom, key, oldValue) {
    if (key.startsWith('on') && typeof oldValue === 'function') {
        dom.removeEventListener(key.slice(2).toLowerCase(), oldValue);
        return;
    }
    if (key === 'className') { dom.className = ''; return; }
    if (key === 'value') { dom.value = ''; return; }
    dom.removeAttribute(key);
}

// ==================== 최상위 render ====================

export function render(vnode, container) {
    rootVNode = vnode;
    rootContainer = container;
    fibers = [];
    fiberIndex = 0;
    setRerenderFn(doRerender);

    container.innerHTML = '';
    const dom = createDOM(vnode);
    if (dom) container.appendChild(dom);
    flushEffects();
}
