/**
 * useRef.js
 * 참조 Hook
 */

import dispatcher from '../dispatcher/Dispatcher.js';

/**
 * 변경 가능한 참조 객체 생성
 * 
 * @param {*} initialValue - 초기값
 * @returns {{current: *}} ref 객체
 * 
 * @example
 * const inputRef = useRef(null);
 * const countRef = useRef(0);
 * 
 * // .current로 접근
 * inputRef.current = document.querySelector('#input');
 * countRef.current++;
 */
export function useRef(initialValue) {
    const hook = dispatcher.useHook('ref', () => ({
        current: initialValue
    }));

    return hook.data;
}