import DOMRenderer from "./DOMRenderer.js";

class Component {
    constructor(targetElement, props = {}) {
        this.targetElement = targetElement;
        this.props = props;
        this.state = {};

        this._isMounted = false;
        this._previousState = null;
        this._previousProps = null;
        this._renderer = this._getRenderer();

        this._children = [];
        this._eventHandlers = [];
        this._setupEventDelegation();
    }

    _getRenderer() {
        if (!this._renderer) {
            this._renderer = new DOMRenderer(this);
        }
        return this._renderer;
    }

    mount() {
        if (this._isMounted) return this;
        this._renderer.mount();
        return this;
    }

    setState(newState) {
        if (!this._isMounted) return;
        this._previousState = { ...this.state };

        this.state = typeof newState === 'function'
            ? { ...this.state, ...newState(this.state) }
            : { ...this.state, ...newState };

        this._renderer.scheduleUpdate();
    }

    unmount() {
        if (!this._isMounted) return;
        this._getRenderer().unmount();
    }

    // 개발자가 오버라이드
    render() { return '<div>Override render()</div>'; }
    setEvent() { }
    componentDidMount() { }
    componentDidUpdate(prevState) { }
    componentWillUnmount() { }


    // ==================== 자식 컴포넌트 관리 ====================

    addChild(child) {
        if (!this._children.includes(child)) {
            this._children.push(child);
        }
        return child;
    }

    clearChildren() {
        this._children.forEach(child => {
            if (child._isMounted) {
                child.unmount();
            }
        });
        this._children = [];
    }


    // ==================== 이벤트 시스템 ====================

    addEventListener(selector, eventType, handler) {
        const element = this.targetElement.querySelector(selector);

        if (!element) {
            console.warn(`[${this.constructor.name}] Element not found: ${selector}`);
            return;
        }

        element.addEventListener(eventType, handler);

        this._eventHandlers.push({
            element,
            eventType,
            handler
        });
    }

    removeAllEventListeners() {
        this._eventHandlers.forEach(({ element, eventType, handler }) => {
            element.removeEventListener(eventType, handler);
        });
        this._eventHandlers = [];
    }


    // ==================== 이벤트 위임 ====================

    _setupEventDelegation() {
        const delegatedEvents = ['click', 'change', 'submit'];

        delegatedEvents.forEach(eventType => {
            this.targetElement.addEventListener(eventType, (e) => {
                if (eventType === 'submit') {
                    e.preventDefault();
                }
                this._handleDelegatedEvent(e, eventType);
            }, false);
        });
    }

    _handleDelegatedEvent(event, eventType) {
        let target = event.target;
        while (target && target !== this.targetElement) {
            const handlerName = target.getAttribute(`data-${eventType}`);

            if (handlerName && typeof this[handlerName] === 'function') {
                this[handlerName](event);
                return;
            }

            target = target.parentElement;
        }
    }
}

export default Component;