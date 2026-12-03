import { useRef, useEffect } from 'react';

export function useDragScroll<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let isDown = false;
    let startX = 0;
    let startScrollLeft = 0;
    let dragged = false;
    let suppressClick = false;
    let clickResetTimer: number | undefined;
    let previousUserSelect = '';

    const stopDragging = () => {
      isDown = false;
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      el.classList.remove('cursor-grabbing');
      el.style.userSelect = previousUserSelect;

      if (dragged) {
        suppressClick = true;
        clickResetTimer = window.setTimeout(() => {
          suppressClick = false;
        }, 0);
      }

      dragged = false;
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0 || isDown) return;

      isDown = true;
      startX = e.clientX;
      startScrollLeft = el.scrollLeft;
      previousUserSelect = el.style.userSelect;
      el.style.userSelect = 'none';

      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isDown) return;

      const walk = e.clientX - startX;
      if (Math.abs(walk) <= 5) return;

      dragged = true;
      e.preventDefault();
      el.classList.add('cursor-grabbing');
      el.scrollLeft = startScrollLeft - walk;
    };

    const onClickCapture = (e: MouseEvent) => {
      if (suppressClick) {
        e.stopPropagation();
        e.preventDefault();
        suppressClick = false;
        if (clickResetTimer !== undefined) {
          window.clearTimeout(clickResetTimer);
        }
      }
    };

    const onMouseUp = () => {
      if (isDown) stopDragging();
    };

    el.classList.add('cursor-grab');
    el.addEventListener('mousedown', onMouseDown);
    el.addEventListener('click', onClickCapture, true);

    return () => {
      if (isDown) stopDragging();
      el.classList.remove('cursor-grab');
      el.removeEventListener('mousedown', onMouseDown);
      el.removeEventListener('click', onClickCapture, true);
      if (clickResetTimer !== undefined) {
        window.clearTimeout(clickResetTimer);
      }
    };
  }, []);

  return ref;
}