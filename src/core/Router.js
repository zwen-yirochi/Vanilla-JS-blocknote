// core/Router.js
/**
 * React Router 스타일의 라우터
 */

import { render, unmount } from './render.js';

class Router {
    constructor() {
        this.routes = [];
        this.container = null;
        this.currentFiber = null;
        this.listeners = [];
    }

    // 컨테이너 설정
    setContainer(element) {
        this.container = element;
        return this;
    }

    // 라우트 등록
    addRoute(path, Component) {
        // 와일드카드(*) 처리
        if (path === '*') {
            this.routes.push({
                path,
                pattern: null, // 와일드카드는 패턴 없음
                paramNames: [],
                Component,
                isWildcard: true
            });
            return this;
        }

        // 동적 세그먼트 파싱
        const paramNames = [];
        const pattern = path.replace(/:([^\/]+)/g, (_, paramName) => {
            paramNames.push(paramName);
            return '([^/]+)';
        });

        this.routes.push({
            path,
            pattern: new RegExp(`^${pattern}$`),
            paramNames,
            Component,
            isWildcard: false
        });

        return this;
    }

    // 라우터 초기화
    init() {
        // hashchange 이벤트 리스닝
        window.addEventListener('hashchange', () => this.handleRoute());

        // popstate 이벤트 리스닝 (뒤로가기/앞으로가기)
        window.addEventListener('popstate', () => this.handleRoute());

        // 링크 클릭 인터셉트
        document.addEventListener('click', (e) => {
            const anchor = e.target.closest('a[href^="#"]');
            if (anchor) {
                e.preventDefault();
                const path = anchor.getAttribute('href').substring(1);
                this.navigate(path);
            }
        });

        // 초기 라우트 렌더링
        this.handleRoute();

        return this;
    }

    // 프로그래매틱 네비게이션
    navigate(path, replace = false) {
        if (!path.startsWith('/')) {
            path = '/' + path;
        }

        if (replace) {
            window.location.replace(`#${path}`);
        } else {
            window.location.hash = path;
        }
    }

    // 현재 경로 가져오기
    getCurrentPath() {
        return window.location.hash.substring(1) || '/';
    }

    // 라우트 매칭 및 렌더링
    handleRoute() {
        const fullPath = this.getCurrentPath();

        // 쿼리 파라미터 분리
        const [pathname, search] = fullPath.split('?');
        const cleanPath = pathname || '/';

        // 쿼리 파라미터 파싱
        const searchParams = new URLSearchParams(search || '');
        const query = Object.fromEntries(searchParams.entries());

        // 라우트 매칭
        let matchedRoute = null;
        let params = {};

        for (const route of this.routes) {
            // 와일드카드는 스킵 (마지막에 처리)
            if (route.isWildcard) continue;

            const match = cleanPath.match(route.pattern);
            if (match) {
                matchedRoute = route;

                // URL 파라미터 추출
                route.paramNames.forEach((name, index) => {
                    params[name] = match[index + 1];
                });

                break;
            }
        }

        // 404 처리 (와일드카드 찾기)
        if (!matchedRoute) {
            matchedRoute = this.routes.find(r => r.isWildcard);
            if (!matchedRoute) {
                console.error('No route matched and no fallback route defined');
                this.container.innerHTML = '<h1>404 - Page Not Found</h1>';
                return;
            }
        }

        // 기존 페이지 언마운트
        if (this.currentFiber) {
            unmount(this.container);
        }

        // 새 페이지 렌더링
        const { fiber } = render(matchedRoute.Component, this.container, {
            params,
            query,
            pathname: cleanPath,
            search
        });

        this.currentFiber = fiber;

        // 리스너들에게 알림
        this.notifyListeners({ pathname: cleanPath, params, query, search });
    }

    // 라우트 변경 리스너 추가
    listen(callback) {
        this.listeners.push(callback);
        return () => {
            this.listeners = this.listeners.filter(l => l !== callback);
        };
    }

    notifyListeners(location) {
        this.listeners.forEach(listener => listener(location));
    }
}

// 싱글톤 인스턴스
const router = new Router();
export default router;