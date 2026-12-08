import { useCallback, useLayoutEffect, useRef } from "react";

/**
 * Returns a function whose identity never changes but which always runs the
 * latest `fn`. Use it for callbacks passed to React.memo children, so they
 * don't re-render just because the parent re-created a handler.
 * Don't call the returned function during render.
 */
export default function useStableCallback<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
    const ref = useRef(fn);
    useLayoutEffect(() => {
        ref.current = fn;
    });
    return useCallback((...args: A) => ref.current(...args), []);
}
