/**
 * memo.js - 컴포넌트 메모이제이션
 *
 * React의 React.memo에 대응한다.
 * props가 변경되지 않으면 컴포넌트 호출을 건너뛴다 (bailout).
 * reconciler가 MEMO_TYPE을 감지하여 shallowEqual 비교 후 bailout을 결정한다.
 */

export const MEMO_TYPE = Symbol('memo');

export function memo(component, compare) {
    return {
        $$typeof: MEMO_TYPE,
        type: component,
        compare: compare || shallowEqual,
    };
}

/**
 * React의 shared/shallowEqual.js와 동일한 구현.
 * 두 객체의 1-depth 값을 Object.is로 비교한다.
 */
function shallowEqual(objA, objB) {
    if (Object.is(objA, objB)) return true;

    if (typeof objA !== 'object' || objA === null ||
        typeof objB !== 'object' || objB === null) return false;

    const keysA = Object.keys(objA);
    const keysB = Object.keys(objB);

    if (keysA.length !== keysB.length) return false;

    for (const key of keysA) {
        if (!Object.prototype.hasOwnProperty.call(objB, key) ||
            !Object.is(objA[key], objB[key])) return false;
    }

    return true;
}
