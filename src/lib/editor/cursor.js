/**
 * 커서 위치 유틸리티 (DOM 조작 격리)
 */

export function getCursorOffset(element) {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return 0;

    const range = sel.getRangeAt(0);
    const preRange = document.createRange();
    preRange.selectNodeContents(element);
    preRange.setEnd(range.startContainer, range.startOffset);
    return preRange.toString().length;
}

export function setCursorOffset(element, offset) {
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
        range.selectNodeContents(element);
        range.collapse(false);
    }

    sel.removeAllRanges();
    sel.addRange(range);
}

export function focusBlock(blockId, position) {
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
}
