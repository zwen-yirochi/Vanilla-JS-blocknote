/**
 * commitWork.js - Commit Phase
 *
 * React의 ReactFiberCommitWork.js에 대응한다.
 * Render Phase에서 수집된 patches를 순회하며 DOM에 일괄 반영한다.
 * 이 단계에서만 실제 DOM 조작이 발생한다.
 */

import { changedKeys, domLabel } from './shared.js';
import { updateProps } from './hostConfig.js';

export function commitPhase(patches) {
    for (const patch of patches) {
        switch (patch.type) {
            case 'CREATE':
                console.log(`  CREATE ${domLabel(patch.dom)} → ${domLabel(patch.parent)}`);
                patch.parent.appendChild(patch.dom);
                break;

            case 'REMOVE':
                console.log(`  REMOVE ${domLabel(patch.dom)}`);
                if (patch.dom && patch.dom.parentNode) {
                    patch.dom.parentNode.removeChild(patch.dom);
                }
                break;

            case 'REPLACE':
                console.log(`  REPLACE ${domLabel(patch.oldDom)} → ${domLabel(patch.newDom)}`);
                if (patch.oldDom && patch.oldDom.parentNode) {
                    patch.oldDom.parentNode.replaceChild(patch.newDom, patch.oldDom);
                }
                break;

            case 'UPDATE_PROPS': {
                const { changed, removed } = changedKeys(patch.oldProps, patch.newProps);
                if (changed.length > 0 || removed.length > 0) {
                    console.log(`  UPDATE_PROPS ${domLabel(patch.dom)} [${[...changed, ...removed.map(r => '-' + r)]}]`);
                }
                updateProps(patch.dom, patch.oldProps, patch.newProps);
                break;
            }

            case 'UPDATE_TEXT':
                console.log(`  UPDATE_TEXT → "${patch.newText}"`);
                patch.dom.textContent = patch.newText;
                break;

            case 'REORDER': {
                let moves = 0;
                patch.childDoms.forEach((dom, i) => {
                    if (dom && patch.parent.childNodes[i] !== dom) {
                        patch.parent.insertBefore(dom, patch.parent.childNodes[i] || null);
                        moves++;
                    }
                });
                if (moves > 0) {
                    console.log(`  REORDER ${domLabel(patch.parent)} (${moves} moves)`);
                }
                break;
            }
        }
    }
}
