/**
 * Block 타입 정의, ACTION 상수, 팩토리 함수
 */

let blockIdCounter = 1;

export function genId() {
    return 'block-' + (blockIdCounter++);
}

export function createBlock(type, content, metadata, depth) {
    return {
        id: genId(),
        type: type || 'paragraph',
        content: content || '',
        metadata: metadata || {},
        depth: depth || 0,
    };
}

export const ACTION = {
    UPDATE_CONTENT: 'UPDATE_CONTENT',
    SPLIT: 'SPLIT',
    DELETE: 'DELETE',
    MERGE_WITH_PREV: 'MERGE_WITH_PREV',
    CHANGE_TYPE: 'CHANGE_TYPE',
    TOGGLE_TODO: 'TOGGLE_TODO',
    INDENT: 'INDENT',
    OUTDENT: 'OUTDENT',
    ARROW_UP: 'ARROW_UP',
    ARROW_DOWN: 'ARROW_DOWN',
    CONTENT_CHANGE: 'CONTENT_CHANGE',
    OPEN_SLASH_MENU: 'OPEN_SLASH_MENU',
    UPDATE_SLASH_FILTER: 'UPDATE_SLASH_FILTER',
    CLOSE_SLASH_MENU: 'CLOSE_SLASH_MENU',
};
