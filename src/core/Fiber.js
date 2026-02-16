// Fiber.js
import { parseHTML } from './vdom/parser.js';
import { renderVDOM } from './vdom/renderer.js';

export function createFiber(type, props, container) {
    return {
        type,
        props,
        container,
        hooks: [],
        hookIndex: 0,
        isMounted: false,
        eventHandlers: [],
        vdom: null
    };
}

export function renderFiber(fiber) {
    removeEventListeners(fiber);

    const focusInfo = saveFocusInfo(fiber);

    fiber.hookIndex = 0;

    // this 컨텍스트 생성
    const context = {};

    // 컴포넌트 실행 → HTML 문자열
    const html = fiber.type.call(context, fiber.props);

    // HTML → VDOM
    const newVDOM = parseHTML(html);

    // VDOM → Real DOM
    renderVDOM(fiber.container, newVDOM, context);

    // VDOM 저장
    fiber.vdom = newVDOM;

    restoreFocus(fiber, focusInfo);
    setupEvents(fiber, context);

    return context;
}

// 포커스 저장/복원 (기존 코드)
function saveFocusInfo(fiber) {
    const active = document.activeElement;

    if (!fiber.container.contains(active)) {
        return null;
    }

    let selectionStart = null;
    let selectionEnd = null;

    try {
        selectionStart = active.selectionStart;
        selectionEnd = active.selectionEnd;
    } catch (e) {
        // email, number 등
    }

    return {
        id: active.id,
        selectionStart,
        selectionEnd
    };
}

function restoreFocus(fiber, focusInfo) {
    if (!focusInfo || !focusInfo.id) return;

    requestAnimationFrame(() => {
        const element = fiber.container.querySelector(`#${focusInfo.id}`);
        if (!element) return;

        element.focus();

        if (typeof focusInfo.selectionStart === 'number') {
            try {
                element.setSelectionRange(
                    focusInfo.selectionStart,
                    focusInfo.selectionEnd
                );
            } catch (e) {
                // 무시
            }
        }
    });
}

function removeEventListeners(fiber) {
    if (!fiber.eventHandlers || fiber.eventHandlers.length === 0) {
        return;
    }

    fiber.eventHandlers.forEach(({ handler, eventType }) => {
        fiber.container.removeEventListener(eventType, handler);
    });

    fiber.eventHandlers = [];
}

function setupEvents(fiber, context) {
    const events = ['click', 'change', 'submit', 'input'];

    events.forEach(eventType => {
        const handler = (e) => {
            if (eventType === 'submit') {
                e.preventDefault();
            }

            let target = e.target;
            while (target && target !== fiber.container) {
                const handlerName = target.getAttribute(`data-${eventType}`);

                if (handlerName && typeof context[handlerName] === 'function') {
                    context[handlerName](e);
                    return;
                }

                target = target.parentElement;
            }
        };

        fiber.eventHandlers.push({ handler, eventType });
        fiber.container.addEventListener(eventType, handler);
    });
}