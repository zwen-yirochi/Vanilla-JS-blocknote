/**
 * useCallback - 콜백 메모이제이션 Hook
 *
 * deps가 변경되지 않으면 동일한 함수 참조를 반환한다.
 * 자식 컴포넌트에 전달되는 콜백의 참조 안정성을 보장한다.
 *
 * useMemo(() => callback, deps)의 축약형이다.
 *
 * 사용법:
 *   const handleClick = useCallback(() => { doSomething(a) }, [a]);
 */

import { useMemo } from './useMemo.js';

export function useCallback(callback, deps) {
    return useMemo(() => callback, deps);
}
