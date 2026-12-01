import { type RefObject, useEffect, useState } from 'react';

export default function useIsScrollable<T extends HTMLElement>(ref: RefObject<T | null>, content?: unknown) {
  const [isScrollable, setIsScrollable] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const update = () =>
      setIsScrollable(element.scrollHeight > element.clientHeight || element.scrollWidth > element.clientWidth);
    update();

    const observer = new ResizeObserver(update);
    observer.observe(element);
    Array.from(element.children).forEach(child => observer.observe(child));
    return () => observer.disconnect();
  }, [ref, content]);

  return isScrollable;
}
