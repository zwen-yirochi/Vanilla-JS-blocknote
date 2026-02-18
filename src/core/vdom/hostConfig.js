/**
 * hostConfig.js - 플랫폼별 DOM 조작
 *
 * React의 ReactDOMHostConfig.js에 대응한다.
 * 컴포넌트, Fiber, Fragment를 모른다.
 * 오직 순수한 DOM 요소/텍스트 노드 생성과 속성 관리만 담당한다.
 */

// ==================== DOM 노드 생성 ====================

export function createInstance(type, props) {
    const element = document.createElement(type);
    for (const [key, value] of Object.entries(props)) {
        if (key === 'children') continue;
        setProp(element, key, value);
    }
    return element;
}

export function createTextInstance(text) {
    return document.createTextNode(text);
}

// ==================== Props 업데이트 ====================

export function updateProps(dom, oldProps, newProps) {
    // 제거된 props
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

export function setProp(dom, key, value, oldValue) {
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

export function removeProp(dom, key, oldValue) {
    if (key.startsWith('on') && typeof oldValue === 'function') {
        dom.removeEventListener(key.slice(2).toLowerCase(), oldValue);
        return;
    }
    if (key === 'className') { dom.className = ''; return; }
    if (key === 'value') { dom.value = ''; return; }
    dom.removeAttribute(key);
}
