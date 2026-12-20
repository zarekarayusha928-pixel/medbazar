import React, { useEffect, useRef } from 'react';
import { useTheme } from '@/context/ThemeContext';

/**
 * Global ambient cursor glow overlay + single shared pointer listener for `.mb-card-glow` cards.
 * - Enabled ONLY in dark theme; returns null and attaches no listeners in light theme.
 * - Uses requestAnimationFrame to update CSS variables (--mx, --my, --x, --y) smoothly.
 * - Automatically disabled on touch devices (pointer: coarse) and prefers-reduced-motion.
 */
export const CursorGlow: React.FC = () => {
  const { isDark } = useTheme();
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isDark) return;

    const finePointer = window.matchMedia?.('(pointer: fine)');
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!finePointer?.matches || reducedMotion?.matches) return;

    const el = overlayRef.current;
    if (!el) return;

    let rafId = 0;
    let lastX = -9999;
    let lastY = -9999;
    let lastCard: HTMLElement | null = null;
    let isActive = false;

    const update = () => {
      rafId = 0;
      el.style.setProperty('--mx', `${lastX}px`);
      el.style.setProperty('--my', `${lastY}px`);
      if (!isActive) {
        el.setAttribute('data-active', 'true');
        isActive = true;
      }
      if (lastCard) {
        const rect = lastCard.getBoundingClientRect();
        lastCard.style.setProperty('--x', `${lastX - rect.left}px`);
        lastCard.style.setProperty('--y', `${lastY - rect.top}px`);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      lastX = e.clientX;
      lastY = e.clientY;
      const target = e.target as HTMLElement | null;
      lastCard = target?.closest?.('.mb-card-glow') as HTMLElement | null;
      if (!rafId) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    const onPointerLeave = () => {
      el.setAttribute('data-active', 'false');
      isActive = false;
      lastCard = null;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [isDark]);

  if (!isDark) return null;

  return <div ref={overlayRef} className="mb-cursor-glow" aria-hidden="true" />;
};
