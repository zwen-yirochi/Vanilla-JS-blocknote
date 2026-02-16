/**
 * VNode.js - Virtual DOM 노드
 *
 * VNode는 딱 하나의 형태만 갖는다:
 *   { type, props, key }
 *
 * type:  'div' | TodoApp | Fragment
 * props: { className: '...', onClick: fn, children: [...] }
 * key:   Reconciliation용 식별자 (DOM 속성이 아님)
 *
 * children은 props.children에만 존재하며, 그 안에는:
 *   - VNode 객체  { type, props, key }
 *   - string      '안녕하세요'
 *   - number      42
 */

export const Fragment = Symbol('Fragment');

/**
 * JSX Factory — esbuild가 JSX를 만나면 이 함수를 호출한다
 *
 *   <div className="app">Hello</div>
 *     ↓ esbuild
 *   createElement('div', { className: 'app' }, 'Hello')
 *     ↓ 실행
 *   { type: 'div', props: { className: 'app', children: ['Hello'] }, key: null }
 */
export function createElement(type, props, ...rawChildren) {
    const normalizedProps = { ...(props || {}) };

    // key는 props에서 분리 (DOM 속성이 아니라 VDOM 전용)
    const key = normalizedProps.key ?? null;
    delete normalizedProps.key;

    // children 정규화
    //   - 중첩 배열 평탄화: todos.map()이 배열을 반환하므로
    //   - null/undefined/boolean 제거: {show && <div/>} 패턴 지원
    normalizedProps.children = rawChildren
        .flat(Infinity)
        .filter(child => child != null && typeof child !== 'boolean');

    return { type, props: normalizedProps, key };
}
