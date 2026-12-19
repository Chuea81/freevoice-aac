import { useCallback, useLayoutEffect, useRef } from 'react';
import { useSettingsStore } from '../store/settingsStore';

export interface UseTouchDelayOptions {
  bypass?: boolean;
  // A Stop press must not become Speak when the active request ends.
  bindToPress?: boolean;
}

export function preventActivationRepeat(e: React.KeyboardEvent<HTMLElement>) {
  if (e.target === e.currentTarget && e.repeat && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
  }
}

// Touch may retain implicit pointer capture even after leaving the button.
export function isWithinPress(
  event: React.PointerEvent<HTMLElement>, start: { x: number; y: number },
): boolean {
  const rect = event.currentTarget.getBoundingClientRect();
  return Math.abs(event.clientX - start.x) <= 10 && Math.abs(event.clientY - start.y) <= 10 &&
    event.clientX >= rect.left && event.clientX < rect.right &&
    event.clientY >= rect.top && event.clientY < rect.bottom;
}

/**
 * Wrap a button's activation in a press-and-hold delay.
 *
 * Usage:
 *   const delayProps = useTouchDelay(() => doThing());
 *   <button {...delayProps}>...</button>
 *
 * When the user's touchDelay setting is 0 (or bypass=true), returns a plain
 * onClick handler. Otherwise returns pointer handlers that require the user
 * to hold for the configured duration before firing. Lifting early cancels.
 */
export function useTouchDelay(
  action: ((source: 'pointer' | 'click') => void) | undefined,
  opts?: UseTouchDelayOptions,
) {
  const touchDelay = useSettingsStore((s) => s.touchDelay);
  const enabled = !opts?.bypass && touchDelay > 0 && typeof action === 'function';

  const press = useRef<{
    id: number; x: number; y: number; button: HTMLElement; timer: ReturnType<typeof setTimeout>;
  } | null>(null);
  const bindToPress = opts?.bindToPress;
  const pointerAction = useRef<typeof action>(undefined);
  const spaceAction = useRef<typeof action>(undefined);
  const actionRef = useRef(action);
  useLayoutEffect(() => { actionRef.current = action; }, [action]);

  const cancelPress = useCallback(function cancelActivePress() {
    const active = press.current;
    if (!active) return;
    clearTimeout(active.timer);
    active.button.classList.remove('touch-holding');
    press.current = null;
    window.removeEventListener('blur', cancelActivePress);
  }, []);

  useLayoutEffect(() => cancelPress, [cancelPress, enabled, touchDelay]);

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    const initial = actionRef.current;
    if (bindToPress) pointerAction.current = initial;
    if (!enabled) return;
    cancelPress();
    const button = e.currentTarget;
    button.classList.add('touch-holding');
    button.style.setProperty('--touch-delay-ms', `${touchDelay}ms`);
    const timer = setTimeout(() => {
      cancelPress();
      button.classList.add('touch-complete-flash');
      setTimeout(() => button.classList.remove('touch-complete-flash'), 280);
      try { navigator.vibrate?.(30); } catch { /* Haptics are optional. */ }
      if (!bindToPress || initial === actionRef.current) actionRef.current?.('pointer');
    }, touchDelay);
    press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, button, timer };
    window.addEventListener('blur', cancelPress);
  }, [bindToPress, cancelPress, enabled, touchDelay]);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const active = press.current;
    if (active?.id === e.pointerId && !isWithinPress(e, active)) cancelPress();
  }, [cancelPress]);

  const handlePointerEnd = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (press.current?.id === e.pointerId) cancelPress();
  }, [cancelPress]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLElement>) => {
    preventActivationRepeat(e);
    if (bindToPress && e.target === e.currentTarget && !e.repeat && e.key === ' ') {
      spaceAction.current = actionRef.current;
    }
  }, [bindToPress]);

  const handleClick = useCallback((e: React.MouseEvent<HTMLElement>) => {
    const pointer = e.detail > 0;
    // Delayed contacts are handled by the hold timer. Native keyboard and
    // assistive activations arrive as zero-detail clicks.
    if (enabled && pointer) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    const captured = pointer ? pointerAction : spaceAction;
    const initial = captured.current;
    captured.current = undefined;
    if (bindToPress && initial && initial !== actionRef.current) return;
    actionRef.current?.(pointer ? 'pointer' : 'click');
  }, [bindToPress, enabled]);

  return {
    onClick: handleClick,
    onKeyDown: handleKeyDown,
    onBlur: () => { spaceAction.current = undefined; },
    onPointerDown: handlePointerDown,
    onPointerMove: handlePointerMove,
    onPointerUp: handlePointerEnd,
    onPointerLeave: handlePointerEnd,
    onPointerCancel: handlePointerEnd,
    onLostPointerCapture: handlePointerEnd,
  };
}

export const TOUCH_DELAY_STEPS = [0, 250, 500, 750, 1000, 1250, 1500, 1750, 2000] as const;

export function formatTouchDelay(ms: number): string {
  if (ms <= 0) return 'Off';
  if (ms === 1000) return '1 second';
  if (ms % 1000 === 0) return `${ms / 1000} seconds`;
  return `${(ms / 1000).toFixed(2).replace(/0$/, '')} seconds`;
}
