/**
 * Reconciler.js
 * 
 * 역할: Fiber 생명주기 관리
 */

import dispatcher from './dispatcher/Dispatcher.js';
import { createFiber, renderFiber } from './Fiber.js';

class Reconciler {
    constructor() {
        this.fibers = new Map();
    }

    // ==================== 마운트 ====================
    mount(container, Component, props = {}) {
        // 1. Fiber 생성
        const fiber = createFiber(Component, props, container);
        this.fibers.set(container, fiber);

        // 2. 렌더링
        this._render(fiber);

        // 3. 마운트 완료
        fiber.isMounted = true;

        // 4. Effect 실행
        this._runEffects(fiber, 'mount');

        return { fiber };
    }

    // ==================== 언마운트 ====================
    unmount(container) {
        const fiber = this.fibers.get(container);
        if (!fiber) return;

        this._cleanupEffects(fiber);
        container.innerHTML = '';
        this.fibers.delete(container);
        fiber.isMounted = false;
    }

    // ==================== 업데이트 ====================
    scheduleUpdate(fiber) {
        if (!fiber.isMounted) return;

        requestAnimationFrame(() => {
            this._render(fiber);
            this._runEffects(fiber, 'update');
        });
    }

    // ==================== Fiber 조회 ====================
    getFiber(container) {
        return this.fibers.get(container);
    }

    // ==================== Private: 렌더링 ====================
    _render(fiber) {
        dispatcher.startRender(fiber);
        renderFiber(fiber);
        dispatcher.finishRender();
    }

    // ==================== Private: Effect 실행 ====================
    _runEffects(fiber, phase) {
        if (!fiber.hooks) return;

        fiber.hooks.forEach(hook => {
            if (hook.type !== 'effect') return;

            const effectData = hook.data;

            if (phase === 'mount') {
                // 마운트: 모든 Effect 실행
                this._executeEffect(effectData);
            } else if (phase === 'update' && effectData.hasChanged) {
                // 업데이트: 변경된 것만
                if (effectData.cleanup) {
                    effectData.cleanup();
                    effectData.cleanup = null;
                }
                this._executeEffect(effectData);
            }
        });
    }

    _executeEffect(effectData) {
        try {
            const cleanup = effectData.callback();
            if (typeof cleanup === 'function') {
                effectData.cleanup = cleanup;
            }
        } catch (error) {
            console.error('Effect error:', error);
        }
    }

    _cleanupEffects(fiber) {
        if (!fiber.hooks) return;

        fiber.hooks.forEach(hook => {
            if (hook.type === 'effect' && hook.data.cleanup) {
                hook.data.cleanup();
            }
        });
    }
}

const reconciler = new Reconciler();
export default reconciler;