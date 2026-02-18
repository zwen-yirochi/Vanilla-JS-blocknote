/**
 * Slash menu 텍스트 처리 (순수 함수)
 */

/**
 * 슬래시 메뉴 선택 시 /{filter} 텍스트를 제거한 content 반환
 * @param {string} content - 블록의 현재 content
 * @param {number} slashPos - '/' 문자의 위치
 * @param {string} filter - 슬래시 뒤 필터 텍스트
 * @returns {string} 정리된 content
 */
export function removeSlashText(content, slashPos, filter) {
    const endPos = slashPos + 1 + (filter || '').length;
    return content.slice(0, slashPos) + content.slice(endPos);
}
