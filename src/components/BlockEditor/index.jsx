import { useEffect } from '../../core/hooks/index.js';
import { focusBlock } from '../../lib/editor/cursor.js';
import { ACTION } from '../../lib/editor/types.js';
import { useBlocks } from './useBlocks.js';
import Block from './Block.jsx';
import SlashMenu from './SlashMenu.jsx';

export default function BlockEditor() {
    const {
        blocks,
        focusInfo,
        slashMenu,
        dispatch,
        handleSlashSelect,
        undo,
        redo,
        requestFocus,
    } = useBlocks();

    // 중앙화된 포커스 처리
    useEffect(() => {
        if (focusInfo) {
            focusBlock(focusInfo.blockId, focusInfo.position);
        }
    }, [focusInfo]);

    // Undo/Redo 키보드 핸들러
    useEffect(() => {
        const handleKeyDown = (e) => {
            const mod = e.metaKey || e.ctrlKey;
            if (mod && e.key === 'z' && !e.shiftKey) {
                e.preventDefault();
                undo();
            } else if (mod && e.key === 'z' && e.shiftKey) {
                e.preventDefault();
                redo();
            } else if (mod && e.key === 'y') {
                e.preventDefault();
                redo();
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, []);

    function handleSlashClose() {
        if (!slashMenu) return;
        dispatch({ type: ACTION.CLOSE_SLASH_MENU });
    }

    function handleEditorClick(e) {
        if (e.target === e.currentTarget) {
            const lastBlock = blocks[blocks.length - 1];
            if (lastBlock) {
                requestFocus(lastBlock.id, 'end');
            }
        }
    }

    return (
        <div className="block-editor" onClick={handleEditorClick}>
            {blocks.map(block => (
                <Block
                    key={block.id}
                    block={block}
                    dispatch={dispatch}
                    slashMenuState={slashMenu}
                />
            ))}
            {slashMenu && (
                <SlashMenu
                    position={slashMenu.position}
                    filter={slashMenu.filter}
                    onSelect={handleSlashSelect}
                    onClose={handleSlashClose}
                />
            )}
        </div>
    );
}
