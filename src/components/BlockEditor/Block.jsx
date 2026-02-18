import { useEffect, useRef } from '../../core/hooks/index.js';
import { ACTION } from '../../lib/editor/types.js';
import { getCursorOffset, setCursorOffset } from '../../lib/editor/cursor.js';
import { matchMarkdownShortcut } from '../../lib/editor/markdown.js';

// Module-level composing 상태 (IME 한글 입력 추적)
const composingBlocks = new Set();

export default function Block({ block, dispatch, slashMenuState }) {
    const prevContent = useRef(block.content);

    // DOM 동기화: block.content 변경 시 DOM 업데이트
    useEffect(() => {
        const el = document.querySelector(`[data-block-id="${block.id}"]`);
        if (!el) return;

        if (el.textContent !== block.content && !composingBlocks.has(block.id)) {
            el.textContent = block.content;
        }
        prevContent.current = block.content;
    }, [block.content, block.id]);

    const handleInput = (e) => {
        const el = e.target;
        if (composingBlocks.has(block.id)) return;
        const text = el.textContent || '';

        // Markdown shortcuts (paragraph에서만)
        if (block.type === 'paragraph') {
            const match = matchMarkdownShortcut(text);
            if (match) {
                el.textContent = match.remaining;
                prevContent.current = match.remaining;
                dispatch({ type: ACTION.UPDATE_CONTENT, blockId: block.id, content: match.remaining });
                dispatch({ type: ACTION.CHANGE_TYPE, blockId: block.id, blockType: match.type, metadata: match.metadata });
                setCursorOffset(el, 0);
                return;
            }
        }

        // Slash menu filter 업데이트
        if (slashMenuState && slashMenuState.blockId === block.id) {
            const cursorPos = getCursorOffset(el);
            if (cursorPos <= slashMenuState.slashPos || text[slashMenuState.slashPos] !== '/') {
                dispatch({ type: ACTION.CLOSE_SLASH_MENU });
            } else {
                const filterText = text.slice(slashMenuState.slashPos + 1, cursorPos);
                dispatch({ type: ACTION.UPDATE_SLASH_FILTER, filter: filterText });
            }
        }

        dispatch({ type: ACTION.CONTENT_CHANGE });
        prevContent.current = text;
        dispatch({ type: ACTION.UPDATE_CONTENT, blockId: block.id, content: text });
    };

    const handleCompositionStart = () => {
        composingBlocks.add(block.id);
    };

    const handleCompositionEnd = (e) => {
        composingBlocks.delete(block.id);
        const el = e.target;
        const text = el.textContent || '';
        prevContent.current = text;
        dispatch({ type: ACTION.UPDATE_CONTENT, blockId: block.id, content: text });
    };

    const handleKeyDown = (e) => {
        if (composingBlocks.has(block.id)) return;

        const el = e.target;
        const cursorPos = getCursorOffset(el);
        const textLen = (el.textContent || '').length;
        const mod = e.metaKey || e.ctrlKey;

        // 인라인 포맷팅: Ctrl/Cmd+B/I/U
        if (mod && (e.key === 'b' || e.key === 'i' || e.key === 'u')) {
            e.preventDefault();
            const cmd = { b: 'bold', i: 'italic', u: 'underline' }[e.key];
            document.execCommand(cmd, false, null);
            return;
        }

        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            const text = el.textContent || '';
            dispatch({ type: ACTION.SPLIT, blockId: block.id, cursorPos, currentText: text });
            return;
        }

        if (e.key === 'Backspace') {
            const isNonParagraph = block.type !== 'paragraph';
            if (isNonParagraph) {
                if (textLen === 0 || cursorPos === 0) {
                    e.preventDefault();
                    dispatch({ type: ACTION.CHANGE_TYPE, blockId: block.id, blockType: 'paragraph', metadata: {} });
                    return;
                }
            } else {
                if (textLen === 0) {
                    e.preventDefault();
                    dispatch({ type: ACTION.DELETE, blockId: block.id });
                    return;
                }
                if (cursorPos === 0) {
                    e.preventDefault();
                    const text = el.textContent || '';
                    dispatch({ type: ACTION.MERGE_WITH_PREV, blockId: block.id, currentText: text });
                    return;
                }
            }
        }

        if (e.key === 'Tab') {
            e.preventDefault();
            if (e.shiftKey) {
                dispatch({ type: ACTION.OUTDENT, blockId: block.id });
            } else {
                dispatch({ type: ACTION.INDENT, blockId: block.id });
            }
            return;
        }

        if (e.key === 'ArrowUp' && cursorPos === 0) {
            e.preventDefault();
            dispatch({ type: ACTION.ARROW_UP, blockId: block.id });
            return;
        }

        if (e.key === 'ArrowDown' && cursorPos === textLen) {
            e.preventDefault();
            dispatch({ type: ACTION.ARROW_DOWN, blockId: block.id });
            return;
        }

        // Slash menu: '/' 어디서든 사용 가능
        if (e.key === '/') {
            const rect = el.getBoundingClientRect();
            dispatch({
                type: ACTION.OPEN_SLASH_MENU,
                blockId: block.id,
                position: {
                    top: rect.bottom + window.scrollY,
                    left: rect.left + window.scrollX,
                },
                slashPos: cursorPos,
            });
            return;
        }

        // Escape: 슬래시 메뉴만 닫기
        if (e.key === 'Escape' && slashMenuState && slashMenuState.blockId === block.id) {
            e.preventDefault();
            dispatch({ type: ACTION.CLOSE_SLASH_MENU });
            return;
        }
    };

    const blockTypeClass = getBlockTypeClass(block);
    const placeholder = getPlaceholder(block);
    const depthStyle = block.depth ? { marginLeft: `${block.depth * 24}px` } : undefined;

    if (block.type === 'todo') {
        return (
            <div className="block-wrapper" style={depthStyle}>
                <div className="block-todo-wrapper">
                    <input
                        type="checkbox"
                        className="block-todo-checkbox"
                        checked={block.metadata?.checked || false}
                        onChange={() => dispatch({ type: ACTION.TOGGLE_TODO, blockId: block.id })}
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
        <div className="block-wrapper" style={depthStyle}>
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
