import { useState, useRef } from '../../core/hooks/index.js';
import { ACTION, createBlock } from '../../lib/editor/types.js';
import { getCursorOffset } from '../../lib/editor/cursor.js';
import { removeSlashText } from '../../lib/editor/slashMenu.js';
import { createHistory } from '../../lib/editor/history.js';

/**
 * useBlocks: 블록 상태 + dispatch + history + 포커스 관리
 *
 * 반환: { blocks, focusInfo, slashMenu, dispatch, undo, redo }
 * Block props: { block, dispatch, slashMenuState } (3개)
 */
export function useBlocks() {
    const [blocks, setBlocks] = useState(() => [createBlock('paragraph')]);
    const [focusInfo, setFocusInfo] = useState(null);
    const [slashMenu, setSlashMenu] = useState(null);

    const tickRef = useRef(0);
    const blocksRef = useRef(blocks);
    blocksRef.current = blocks;

    const historyRef = useRef(null);
    if (!historyRef.current) {
        historyRef.current = createHistory();
    }

    function requestFocus(blockId, position) {
        tickRef.current++;
        setFocusInfo({ blockId, position, tick: tickRef.current });
    }

    function captureCursor() {
        const active = document.activeElement;
        const blockId = active?.dataset?.blockId;
        if (!blockId) return null;
        return { blockId, position: getCursorOffset(active) };
    }

    function snapshotBeforeStructural() {
        const cursor = captureCursor();
        historyRef.current.pushImmediate(blocksRef.current, cursor);
    }

    function dispatch(action) {
        switch (action.type) {
            case ACTION.UPDATE_CONTENT: {
                setBlocks(prev => prev.map(b =>
                    b.id === action.blockId ? { ...b, content: action.content } : b
                ));
                break;
            }

            case ACTION.CONTENT_CHANGE: {
                const cursor = captureCursor();
                historyRef.current.pushDebounced(blocksRef.current, cursor);
                break;
            }

            case ACTION.SPLIT: {
                snapshotBeforeStructural();
                const { blockId, cursorPos, currentText } = action;
                const before = currentText.slice(0, cursorPos);
                const after = currentText.slice(cursorPos);

                let newBlock;
                setBlocks(prev => {
                    const idx = prev.findIndex(b => b.id === blockId);
                    if (idx === -1) return prev;
                    newBlock = createBlock('paragraph', after, {}, prev[idx].depth || 0);
                    const updated = [...prev];
                    updated[idx] = { ...updated[idx], content: before };
                    updated.splice(idx + 1, 0, newBlock);
                    return updated;
                });
                requestFocus(newBlock.id, 'start');
                break;
            }

            case ACTION.DELETE: {
                snapshotBeforeStructural();
                setBlocks(prev => {
                    if (prev.length <= 1) return prev;
                    const idx = prev.findIndex(b => b.id === action.blockId);
                    if (idx === -1) return prev;

                    const prevBlockId = idx > 0 ? prev[idx - 1].id : null;
                    const updated = prev.filter(b => b.id !== action.blockId);

                    if (prevBlockId) {
                        requestFocus(prevBlockId, 'end');
                    }
                    return updated;
                });
                break;
            }

            case ACTION.MERGE_WITH_PREV: {
                snapshotBeforeStructural();
                setBlocks(prev => {
                    const idx = prev.findIndex(b => b.id === action.blockId);
                    if (idx <= 0) return prev;

                    const prevBlock = prev[idx - 1];
                    const mergePos = prevBlock.content.length;
                    const mergedContent = prevBlock.content + action.currentText;

                    const updated = [...prev];
                    updated[idx - 1] = { ...prevBlock, content: mergedContent };
                    updated.splice(idx, 1);

                    requestFocus(prevBlock.id, mergePos);
                    return updated;
                });
                break;
            }

            case ACTION.CHANGE_TYPE: {
                const { blockId, blockType, metadata, skipSnapshot } = action;
                if (!skipSnapshot) snapshotBeforeStructural();
                setBlocks(prev => prev.map(b =>
                    b.id === blockId ? { ...b, type: blockType, metadata: { ...b.metadata, ...metadata } } : b
                ));
                break;
            }

            case ACTION.TOGGLE_TODO: {
                setBlocks(prev => prev.map(b =>
                    b.id === action.blockId
                        ? { ...b, metadata: { ...b.metadata, checked: !b.metadata?.checked } }
                        : b
                ));
                break;
            }

            case ACTION.INDENT: {
                snapshotBeforeStructural();
                setBlocks(prev => prev.map(b =>
                    b.id === action.blockId ? { ...b, depth: Math.min((b.depth || 0) + 1, 3) } : b
                ));
                break;
            }

            case ACTION.OUTDENT: {
                snapshotBeforeStructural();
                setBlocks(prev => prev.map(b =>
                    b.id === action.blockId ? { ...b, depth: Math.max((b.depth || 0) - 1, 0) } : b
                ));
                break;
            }

            case ACTION.ARROW_UP: {
                const idx = blocksRef.current.findIndex(b => b.id === action.blockId);
                if (idx > 0) {
                    requestFocus(blocksRef.current[idx - 1].id, 'end');
                }
                break;
            }

            case ACTION.ARROW_DOWN: {
                const idx = blocksRef.current.findIndex(b => b.id === action.blockId);
                if (idx < blocksRef.current.length - 1) {
                    requestFocus(blocksRef.current[idx + 1].id, 'start');
                }
                break;
            }

            case ACTION.OPEN_SLASH_MENU: {
                setSlashMenu({
                    blockId: action.blockId,
                    position: action.position,
                    slashPos: action.slashPos,
                    filter: '',
                });
                break;
            }

            case ACTION.UPDATE_SLASH_FILTER: {
                setSlashMenu(prev => prev ? { ...prev, filter: action.filter } : null);
                break;
            }

            case ACTION.CLOSE_SLASH_MENU: {
                setSlashMenu(null);
                break;
            }

            default:
                break;
        }
    }

    function handleSlashSelect(selectedType, metadata) {
        if (!slashMenu) return;
        const { blockId, slashPos, filter } = slashMenu;
        const block = blocksRef.current.find(b => b.id === blockId);

        // /{filter} 텍스트 제거 (순수 함수 사용)
        const el = document.querySelector(`[data-block-id="${blockId}"]`);
        const currentContent = el ? el.textContent || '' : (block ? block.content : '');
        const cleaned = removeSlashText(currentContent, slashPos, filter);

        dispatch({ type: ACTION.UPDATE_CONTENT, blockId, content: cleaned });

        // 타입 변환 필요한 경우
        const isSameType = block && block.type === selectedType &&
            (selectedType !== 'heading' || block.metadata?.level === metadata?.level);
        if (!isSameType) {
            dispatch({ type: ACTION.CHANGE_TYPE, blockId, blockType: selectedType, metadata, skipSnapshot: true });
        }

        setSlashMenu(null);
        requestFocus(blockId, slashPos);
    }

    function undo() {
        const cursor = captureCursor();
        const snapshot = historyRef.current.undo(blocksRef.current, cursor);
        if (!snapshot) return;
        setBlocks(snapshot.blocks);
        if (snapshot.cursor) {
            requestFocus(snapshot.cursor.blockId, snapshot.cursor.position);
        }
    }

    function redo() {
        const cursor = captureCursor();
        const snapshot = historyRef.current.redo(blocksRef.current, cursor);
        if (!snapshot) return;
        setBlocks(snapshot.blocks);
        if (snapshot.cursor) {
            requestFocus(snapshot.cursor.blockId, snapshot.cursor.position);
        }
    }

    return {
        blocks,
        focusInfo,
        slashMenu,
        dispatch,
        handleSlashSelect,
        undo,
        redo,
        requestFocus,
    };
}
