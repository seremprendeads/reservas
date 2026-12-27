import { useCallback, useEffect, useState } from 'react';

/** Mide la altura renderizada de un elemento y la mantiene actualizada. */
export function useElementHeight<T extends HTMLElement = HTMLDivElement>() {
  const [node, setNode] = useState<T | null>(null);
  const [height, setHeight] = useState(0);
  const ref = useCallback((el: T | null) => setNode(el), []);

  useEffect(() => {
    if (!node) {
      setHeight(0);
      return;
    }
    const update = () => setHeight(node.getBoundingClientRect().height);
    update();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(node);
    window.addEventListener('resize', update);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [node]);

  return [ref, height] as const;
}
