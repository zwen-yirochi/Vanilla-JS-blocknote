import { useState, useRef } from '../../core/hooks/index.js';
import Block, { focusBlock } from './Block.jsx';
import SlashMenu from './SlashMenu.jsx';

let blockIdCounter = 1;
function genId() {
    return 'block-' + (blockIdCounter++);
}

function createBlock(type, content, metadata) {
    return {
        id: genId(),
        type: type || 'paragraph',
        content: content || '',
        metadata: metadata || {},
    };
}

function useBlocks() {
    const [blocks, setBlocks] = useState(() => [createBlock('paragraph')]);
    const [focusInfo, setFocusInfo] = useState(null);
    // tick을 사용하여 같은 블록으로의 연속 포커스 요청 구분
    const tickRef = useRef(0);

    function requestFocus(blockId, position) {
        tickRef.current++;
        setFocusInfo({ blockId, position, tick: tickRef.current });
    }

    function updateBlock(id, content) {
        setBlocks(prev => prev.map(b =>
            b.id === id ? { ...b, content } : b
        ));
    }

    function splitBlock(id, cursorPos, currentText) {
        const before = currentText.slice(0, cursorPos);
        const after = currentText.slice(cursorPos);
        const newBlock = createBlock('paragraph', after);

        setBlocks(prev => {
            const idx = prev.findIndex(b => b.id === id);
            if (idx === -1) return prev;
            const updated = [...prev];
            updated[idx] = { ...updated[idx], content: before };
            updated.splice(idx + 1, 0, newBlock);
            return updated;
        });

        // 새 블록의 DOM content를 설정하고 포커스
        requestFocus(newBlock.id, 'start');

        // 이전 블록의 DOM도 갱신 (split으로 내용이 잘렸으므로)
        requestAnimationFrame(() => {
            const prevEl = document.querySelector(`[data-block-id="${id}"]`);
            if (prevEl && prevEl.textContent !== before) {
                prevEl.textContent = before;
            }
        });
    }

    function deleteBlock(id) {
        setBlocks(prev => {
            if (prev.length <= 1) return prev;
            const idx = prev.findIndex(b => b.id === id);
            if (idx === -1) return prev;

            const prevBlockId = idx > 0 ? prev[idx - 1].id : null;
            const updated = prev.filter(b => b.id !== id);

            if (prevBlockId) {
                requestFocus(prevBlockId, 'end');
            }

            return updated;
        });
    }

    function mergeWithPrev(id, currentText) {
        setBlocks(prev => {
            const idx = prev.findIndex(b => b.id === id);
            if (idx <= 0) return prev;

            const prevBlock = prev[idx - 1];
            const mergePos = prevBlock.content.length;
            const mergedContent = prevBlock.content + currentText;

            const updated = [...prev];
            updated[idx - 1] = { ...prevBlock, content: mergedContent };
            updated.splice(idx, 1);

            // 이전 블록 DOM 업데이트 + 포커스
            requestAnimationFrame(() => {
                const el = document.querySelector(`[data-block-id="${prevBlock.id}"]`);
                if (el) {
                    el.textContent = mergedContent;
                }
            });
            requestFocus(prevBlock.id, mergePos);

            return updated;
        });
    }

    function changeBlockType(id, type, metadata) {
        setBlocks(prev => prev.map(b =>
            b.id === id ? { ...b, type, metadata: { ...b.metadata, ...metadata } } : b
        ));
    }

    function toggleTodo(id) {
        setBlocks(prev => prev.map(b =>
            b.id === id
                ? { ...b, metadata: { ...b.metadata, checked: !b.metadata?.checked } }
                : b
        ));
    }

    return {
        blocks,
        focusInfo,
        updateBlock,
        splitBlock,
        deleteBlock,
        mergeWithPrev,
        changeBlockType,
        toggleTodo,
        requestFocus,
    };
}

export default function BlockEditor() {
    const {
        blocks,
        focusInfo,
        updateBlock,
        splitBlock,
        deleteBlock,
        mergeWithPrev,
        changeBlockType,
        toggleTodo,
        requestFocus,
    } = useBlocks();

    const [slashMenu, setSlashMenu] = useState(null);
    // slashMenu: { blockId, position: {top, left}, filter: '' } | null

    function handleSlashMenu(blockId, position) {
        setSlashMenu({ blockId, position, filter: '' });
    }

    function handleSlashSelect(type, metadata) {
        if (!slashMenu) return;
        changeBlockType(slashMenu.blockId, type, metadata);
        setSlashMenu(null);
        requestFocus(slashMenu.blockId, 'start');
    }

    function handleSlashClose() {
        if (!slashMenu) return;
        const blockId = slashMenu.blockId;
        setSlashMenu(null);
        requestFocus(blockId, 'start');
    }

    function handleArrowUp(blockId) {
        const idx = blocks.findIndex(b => b.id === blockId);
        if (idx > 0) {
            requestFocus(blocks[idx - 1].id, 'end');
        }
    }

    function handleArrowDown(blockId) {
        const idx = blocks.findIndex(b => b.id === blockId);
        if (idx < blocks.length - 1) {
            requestFocus(blocks[idx + 1].id, 'start');
        }
    }

    return (
        <div className="block-editor">
            {blocks.map(block => (
                <Block
                    key={block.id}
                    block={block}
                    onUpdate={updateBlock}
                    onSplit={splitBlock}
                    onDelete={deleteBlock}
                    onMergeWithPrev={mergeWithPrev}
                    onChangeType={changeBlockType}
                    onToggleTodo={toggleTodo}
                    onArrowUp={handleArrowUp}
                    onArrowDown={handleArrowDown}
                    onSlashMenu={handleSlashMenu}
                    focusInfo={focusInfo}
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
