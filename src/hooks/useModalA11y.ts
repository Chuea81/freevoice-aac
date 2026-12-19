import { useEffect, useRef } from 'react';

const openDialogs: HTMLElement[] = [];

/**
 * A11Y-03: makes a modal usable for keyboard / switch / screen-reader users.
 * Attach the returned ref to the modal's content element (and give it
 * role="dialog" aria-modal="true" tabIndex={-1}). While open it:
 *  - moves focus into the dialog,
 *  - traps Tab within it,
 *  - closes on Escape,
 *  - restores focus to the element focused before it opened.
 */
export function useModalA11y<T extends HTMLElement = HTMLDivElement>(
  open: boolean,
  onClose: () => void,
) {
  const ref = useRef<T>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const node = ref.current;
    if (!node) return;
    openDialogs.push(node);
    const prevFocus = document.activeElement as HTMLElement | null;

    const focusables = (): HTMLElement[] => {
      const sel = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
      return Array.from(node.querySelectorAll<HTMLElement>(sel)).filter(
        (el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true' && el.offsetParent !== null,
      );
    };

    // Long previews start at their heading, before any confirmation actions.
    const initial = node?.querySelector<HTMLElement>('[data-modal-start]');
    (initial ?? focusables()[0] ?? node)?.focus?.();

    const onKey = (e: KeyboardEvent) => {
      if (!node.isConnected || openDialogs.at(-1) !== node) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const f = focusables();
      if (f.length === 0) { e.preventDefault(); node.focus(); return; }
      const first = f[0];
      const last = f[f.length - 1];
      const active = document.activeElement;
      // Clicking the backdrop can put focus on the document body.
      if (!node.contains(active)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
        return;
      }
      // A heading, status or error can receive programmatic focus before
      // the first button. Reverse traversal must stay inside the dialog.
      const beforeFirst = active === first || active === node ||
        (active && (active.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING));
      if (e.shiftKey && beforeFirst) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      const index = openDialogs.lastIndexOf(node);
      const wasTop = index === openDialogs.length - 1;
      if (index >= 0) openDialogs.splice(index, 1);
      if (wasTop && prevFocus?.isConnected) prevFocus.focus();
    };
  }, [open]);

  return ref;
}
