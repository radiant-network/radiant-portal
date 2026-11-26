import { type RefObject, useEffect, useState } from 'react';

export default function useIsTruncated<T extends HTMLElement>(ref: RefObject<T | null>, content?: unknown) {
  const [isTruncated, setIsTruncated] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const update = () => setIsTruncated(element.scrollWidth > element.clientWidth);
    update();

    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, content]);

  return isTruncated;
}
