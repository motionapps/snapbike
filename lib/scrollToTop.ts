import { createContext, useContext, useLayoutEffect, useRef } from 'react';

/** Set when a tab opens (at once) or its button is pressed again (animated); nonce makes each one new. */
export type ScrollToTopRequest = { tab: string; nonce: number; animated: boolean } | null;

export const ScrollToTopContext = createContext<ScrollToTopRequest>(null);

/** Runs `scroll` when the tab opens, or its button is pressed while it is already shown. */
export function useScrollToTop(tab: string, scroll: (animated: boolean) => void) {
  const request = useContext(ScrollToTopContext);
  const scrollRef = useRef(scroll);
  scrollRef.current = scroll;
  // Before paint, so an opening tab never shows its old position.
  useLayoutEffect(() => {
    if (request?.tab === tab) scrollRef.current(request.animated);
  }, [request, tab]);
}
