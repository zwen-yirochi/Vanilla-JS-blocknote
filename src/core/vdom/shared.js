/**
 * shared.js - 공유 상수, 유틸리티, 로깅 헬퍼
 *
 * 모든 vdom 모듈이 의존하는 기반 모듈.
 * 다른 vdom 모듈을 import하지 않는다 (VNode.js 제외).
 */

import { Fragment } from './VNode.js';
import { MEMO_TYPE } from './memo.js';

// ==================== 상수 ====================

export const TEXT_NODE = Symbol('TextNode');

// ==================== 로깅 헬퍼 ====================

export function vnodeLabel(vnode) {
    if (!vnode) return '(null)';
    if (vnode.type === TEXT_NODE) return `"${vnode.props.text.slice(0, 30)}"`;
    if (vnode.type === Fragment) return '<Fragment>';
    if (vnode.type?.$$typeof === MEMO_TYPE) return `<Memo(${vnode.type.type.name || 'Anonymous'})>`;
    if (typeof vnode.type === 'function') return `<${vnode.type.name || 'Anonymous'}>`;
    if (typeof vnode.type === 'string') return `<${vnode.type}>`;
    return '(unknown)';
}

export function domLabel(dom) {
    if (!dom) return '(null)';
    if (dom.nodeType === 3) return `"${dom.textContent.slice(0, 30)}"`;
    return `<${dom.tagName?.toLowerCase() || '?'}>`;
}

export function changedKeys(oldProps, newProps) {
    const changed = [];
    const removed = [];
    for (const key of Object.keys(oldProps)) {
        if (key === 'children') continue;
        if (!(key in newProps)) removed.push(key);
    }
    for (const key of Object.keys(newProps)) {
        if (key === 'children') continue;
        if (oldProps[key] !== newProps[key]) changed.push(key);
    }
    return { changed, removed };
}

// ==================== 정규화 ====================
//
// children을 flat + filter하고, 텍스트를 _dom 추적 가능한 객체로 변환한다.
// Fragment는 자식으로 풀어서 투명하게 처리한다.

export function normalizeChildren(children) {
    if (!children) return [];
    const result = [];
    for (const child of [children].flat(Infinity)) {
        if (child == null || typeof child === 'boolean') continue;
        if (typeof child === 'object' && child.type === Fragment) {
            result.push(...normalizeChildren(child.props.children));
        } else if (typeof child === 'string' || typeof child === 'number') {
            result.push({ type: TEXT_NODE, props: { text: String(child) }, key: null, _dom: null });
        } else {
            result.push(child);
        }
    }
    return result;
}

// ==================== VNode → DOM 참조 ====================

export function getDom(vnode) {
    if (vnode == null) return null;
    return vnode._dom || null;
}
