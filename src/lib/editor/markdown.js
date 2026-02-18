/**
 * Markdown shortcut 매칭 (순수 함수)
 */

const PATTERNS = [
    { regex: /^### $/, type: 'heading', metadata: { level: 3 } },
    { regex: /^## $/, type: 'heading', metadata: { level: 2 } },
    { regex: /^# $/, type: 'heading', metadata: { level: 1 } },
    { regex: /^\[\] $/, type: 'todo', metadata: {} },
];

/**
 * 텍스트가 markdown shortcut에 매칭되는지 확인
 * @param {string} text - 블록의 현재 텍스트
 * @returns {{ type: string, metadata: object, remaining: string } | null}
 */
export function matchMarkdownShortcut(text) {
    for (const pat of PATTERNS) {
        if (pat.regex.test(text)) {
            return {
                type: pat.type,
                metadata: pat.metadata,
                remaining: text.replace(pat.regex, ''),
            };
        }
    }
    return null;
}
