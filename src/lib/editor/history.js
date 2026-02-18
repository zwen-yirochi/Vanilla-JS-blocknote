/**
 * History 관리 (순수 state 기반, DOM 읽기 없음)
 *
 * createHistory() 팩토리가 반환하는 객체:
 * - pushImmediate(blocks, cursor?) : 구조적 변경 전 즉시 스냅샷 저장
 * - pushDebounced(blocks, cursor?)  : typing 시 500ms 디바운스 스냅샷
 * - undo(currentBlocks, currentCursor) : undo, 복원할 상태 반환
 * - redo(currentBlocks, currentCursor) : redo, 복원할 상태 반환
 * - dispose() : 디바운스 타이머 정리
 */

const MAX_HISTORY = 100;
const DEBOUNCE_MS = 500;

function blocksEqual(a, b) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
        const ba = a[i], bb = b[i];
        if (ba.id !== bb.id || ba.type !== bb.type || ba.content !== bb.content || ba.depth !== bb.depth) return false;
        // metadata 비교 (shallow)
        const ma = ba.metadata || {}, mb = bb.metadata || {};
        const keysA = Object.keys(ma), keysB = Object.keys(mb);
        if (keysA.length !== keysB.length) return false;
        for (const k of keysA) {
            if (ma[k] !== mb[k]) return false;
        }
    }
    return true;
}

export function createHistory() {
    const past = [];
    const future = [];
    let debounceTimer = null;

    function pushToStack(stack, snapshot) {
        stack.push(snapshot);
        if (stack.length > MAX_HISTORY) {
            stack.shift();
        }
    }

    function flushDebounce() {
        if (debounceTimer) {
            clearTimeout(debounceTimer);
            debounceTimer = null;
        }
    }

    function pushImmediate(blocks, cursor) {
        flushDebounce();
        const snapshot = { blocks: blocks.map(b => ({ ...b })), cursor: cursor || null };
        pushToStack(past, snapshot);
        future.length = 0;
    }

    function pushDebounced(blocks, cursor) {
        flushDebounce();
        debounceTimer = setTimeout(() => {
            const snapshot = { blocks: blocks.map(b => ({ ...b })), cursor: cursor || null };
            const last = past[past.length - 1];
            if (!last || !blocksEqual(last.blocks, snapshot.blocks)) {
                pushToStack(past, snapshot);
                future.length = 0;
            }
            debounceTimer = null;
        }, DEBOUNCE_MS);
    }

    function undo(currentBlocks, currentCursor) {
        flushDebounce();
        if (past.length === 0) return null;

        const currentSnapshot = { blocks: currentBlocks.map(b => ({ ...b })), cursor: currentCursor || null };
        pushToStack(future, currentSnapshot);

        const prev = past.pop();
        return prev;
    }

    function redo(currentBlocks, currentCursor) {
        flushDebounce();
        if (future.length === 0) return null;

        const currentSnapshot = { blocks: currentBlocks.map(b => ({ ...b })), cursor: currentCursor || null };
        pushToStack(past, currentSnapshot);

        const next = future.pop();
        return next;
    }

    function dispose() {
        flushDebounce();
    }

    return { pushImmediate, pushDebounced, undo, redo, dispose };
}
