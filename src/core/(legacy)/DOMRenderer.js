class DOMRenderer {
    constructor(component) {
        this.component = component;
        this.isScheduled = false;
    }

    mount() {
        this._render();
        this.component.setEvent?.();
        this.component._isMounted = true;
        this.component.componentDidMount?.();
    }

    scheduleUpdate() {
        if (this.isScheduled || !this.component._isMounted) return;
        this.isScheduled = true;

        // React는 자체 스케줄러(MessageChannel 등)를 사용하지만,
        // 여기서는 마이크로태스크로 간단히 배치 업데이트를 구현합니다.
        Promise.resolve().then(() => {
            this.isScheduled = false;
            this._render();
            this.component.setEvent?.();
            this.component.componentDidUpdate?.(
                this.component._previousState
            );
        });
    }

    unmount() {
        if (!this.component._isMounted) return;
        this.component.componentWillUnmount?.();
        this.component.clearChildren();
        this.component.removeAllEventListeners();
        this.component.targetElement.innerHTML = '';
        this.component._isMounted = false;
    }

    _render() {
        this.component.removeAllEventListeners();
        this.component.clearChildren();
        const output = this.component.render();
        this.component.targetElement.innerHTML = output;
    }


    // ==================== 포커스 복원 헬퍼 (임시) ====================

    saveFocusInfo() {
        const active = document.activeElement;

        // 이 컴포넌트 내부의 요소인지 확인
        if (!this.component.targetElement.contains(active)) {
            return null;
        }

        return {
            id: active.id,
            tagName: active.tagName,
            selectionStart: active.selectionStart,
            selectionEnd: active.selectionEnd
        };
    }

    restoreFocus(focusInfo) {
        if (!focusInfo || !focusInfo.id) return;

        const element = this.component.targetElement.querySelector(`#${focusInfo.id}`);
        if (element) {
            element.focus();

            // 커서 위치 복원
            if (typeof focusInfo.selectionStart === 'number') {
                element.setSelectionRange(
                    focusInfo.selectionStart,
                    focusInfo.selectionEnd
                );
            }
        }
    }
}

export default DOMRenderer;




