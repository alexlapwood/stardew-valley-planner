import { type Accessor, createEffect, createSignal, onCleanup } from "solid-js";

export function useIsVisible(
  element: Accessor<Element | undefined>,
): Accessor<boolean> {
  // jsdom has no IntersectionObserver.
  if (!("IntersectionObserver" in window)) {
    return () => true;
  }

  const [isVisible, setIsVisible] = createSignal(false);

  createEffect(() => {
    const target = element();

    if (target === undefined) {
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      const entry = entries.at(-1);

      if (entry !== undefined) {
        setIsVisible(entry.isIntersecting);
      }
    });

    observer.observe(target);
    onCleanup(() => {
      observer.disconnect();
      setIsVisible(false);
    });
  });

  return isVisible;
}
