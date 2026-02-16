import { useEffect, useRef } from '../../core/hooks/index.js';

// Module-level composing 상태 (IME 한글 입력 추적)
const composingBlocks = new Set();

/**
 * 커서 위치 유틸리티
 */
function getCursorOffset(element) {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return 0;

    const range = sel.getRangeAt(0);
    const preRange = document.createRange();
    preRange.selectNodeContents(element);
    preRange.setEnd(range.startContainer, range.startOffset);
    return preRange.toString().length;
}

function setCursorOffset(element, offset) {
    const sel = window.getSelection();
    if (!sel) return;

    const range = document.createRange();
    let currentOffset = 0;
    let found = false;

    function walk(node) {
        if (found) return;
        if (node.nodeType === Node.TEXT_NODE) {
            const len = node.textContent.length;
            if (currentOffset + len >= offset) {
                range.setStart(node, offset - currentOffset);
                range.collapse(true);
                found = true;
                return;
            }
            currentOffset += len;
        } else {
            for (const child of node.childNodes) {
                walk(child);
                if (found) return;
            }
        }
    }

    walk(element);

    if (!found) {
        // offset이 텍스트 길이를 초과하면 끝에 위치
        range.selectNodeContents(element);
        range.collapse(false);
    }

    sel.removeAllRanges();
    sel.addRange(range);
}

function focusBlock(blockId, position) {
    // position: 'start' | 'end' | number
    requestAnimationFrame(() => {
        const el = document.querySelector(`[data-block-id="${blockId}"]`);
        if (!el) return;
        el.focus();
        if (position === 'start') {
            setCursorOffset(el, 0);
        } else if (position === 'end') {
            setCursorOffset(el, el.textContent.length);
        } else if (typeof position === 'number') {
            setCursorOffset(el, position);
        }
    });
}

export { focusBlock };

export default function Block({
    block,
    onUpdate,
    onSplit,
    onDelete,
    onMergeWithPrev,
    onChangeType,
    onToggleTodo,
    onArrowUp,
    onArrowDown,
    onSlashMenu,
    focusInfo,
}) {
    const prevContent = useRef(block.content);

    // DOM 동기화: block.content 변경 시 DOM 업데이트
    useEffect(() => {
        const el = document.querySelector(`[data-block-id="${block.id}"]`);
        if (!el) return;

        // content가 외부에서 변경된 경우만 DOM 업데이트 (merge 등)
        if (el.textContent !== block.content && !composingBlocks.has(block.id)) {
            el.textContent = block.content;
        }
        prevContent.current = block.content;
    }, [block.content, block.id]);

    // 포커스 처리
    useEffect(() => {
        if (focusInfo && focusInfo.blockId === block.id) {
            focusBlock(block.id, focusInfo.position);
        }
    }, [focusInfo && focusInfo.blockId, focusInfo && focusInfo.position, focusInfo && focusInfo.tick]);

    const handleInput = (e) => {
        const el = e.target;
        if (composingBlocks.has(block.id)) return;
        const text = el.textContent || '';
        prevContent.current = text;
        onUpdate(block.id, text);
    };

    const handleCompositionStart = () => {
        composingBlocks.add(block.id);
    };

    const handleCompositionEnd = (e) => {
        composingBlocks.delete(block.id);
        const el = e.target;
        const text = el.textContent || '';
        prevContent.current = text;
        onUpdate(block.id, text);
    };

    const handleKeyDown = (e) => {
        if (composingBlocks.has(block.id)) return;

        const el = e.target;
        const cursorPos = getCursorOffset(el);
        const textLen = (el.textContent || '').length;

        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            const text = el.textContent || '';
            onSplit(block.id, cursorPos, text);
            return;
        }

        if (e.key === 'Backspace') {
            if (textLen === 0) {
                e.preventDefault();
                onDelete(block.id);
                return;
            }
            if (cursorPos === 0) {
                e.preventDefault();
                const text = el.textContent || '';
                onMergeWithPrev(block.id, text);
                return;
            }
        }

        if (e.key === 'ArrowUp' && cursorPos === 0) {
            e.preventDefault();
            onArrowUp(block.id);
            return;
        }

        if (e.key === 'ArrowDown' && cursorPos === textLen) {
            e.preventDefault();
            onArrowDown(block.id);
            return;
        }

        // Slash menu: '/' at block start
        if (e.key === '/' && cursorPos === 0 && textLen === 0) {
            e.preventDefault();
            const rect = el.getBoundingClientRect();
            onSlashMenu(block.id, {
                top: rect.bottom + window.scrollY,
                left: rect.left + window.scrollX
            });
            return;
        }
    };

    const blockTypeClass = getBlockTypeClass(block);
    const placeholder = getPlaceholder(block);

    if (block.type === 'todo') {
        return (
            <div className="block-wrapper">
                <div className="block-todo-wrapper">
                    <input
                        type="checkbox"
                        className="block-todo-checkbox"
                        checked={block.metadata?.checked || false}
                        onChange={() => onToggleTodo(block.id)}
                    />
                    <div
                        className={`block-content block-todo-content${block.metadata?.checked ? ' block-todo-checked' : ''}`}
                        contentEditable={true}
                        data-block-id={block.id}
                        data-placeholder={placeholder}
                        onInput={handleInput}
                        onKeyDown={handleKeyDown}
                        onCompositionStart={handleCompositionStart}
                        onCompositionEnd={handleCompositionEnd}
                    />
                </div>
            </div>
        );
    }

    return (
        <div className="block-wrapper">
            <div
                className={`block-content ${blockTypeClass}`}
                contentEditable={true}
                data-block-id={block.id}
                data-placeholder={placeholder}
                onInput={handleInput}
                onKeyDown={handleKeyDown}
                onCompositionStart={handleCompositionStart}
                onCompositionEnd={handleCompositionEnd}
            />
        </div>
    );
}

function getBlockTypeClass(block) {
    if (block.type === 'heading') {
        const level = block.metadata?.level || 1;
        return `block-heading-${level}`;
    }
    return `block-${block.type}`;
}

function getPlaceholder(block) {
    if (block.type === 'heading') {
        const level = block.metadata?.level || 1;
        return `Heading ${level}`;
    }
    if (block.type === 'todo') return 'To-do';
    return "Type '/' for commands";
}
