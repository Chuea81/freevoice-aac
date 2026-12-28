import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

// Outside the scrolling track so the cues never move a learned word position.
export function ShortcutRow({ className, label, children }: {
  className: string; label: string; children: ReactNode;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  useLayoutEffect(() => {
    const row = track.current!;
    const measure = () => {
      const limit = row.scrollWidth - row.clientWidth;
      const offset = row.scrollLeft + (getComputedStyle(row).direction === 'rtl' ? limit : 0);
      const left = offset > 1;
      const right = offset < limit - 1;
      setEdges(prev => prev.left === left && prev.right === right ? prev : { left, right });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    for (const child of row.children) observer.observe(child);
    row.addEventListener('scroll', measure);
    measure();
    return () => {
      observer.disconnect();
      row.removeEventListener('scroll', measure);
    };
  }, [children]);

  return (
    <div className="shortcut-frame">
      <div ref={track} className={className} role="toolbar" aria-label={label}
        onFocus={event => {
          // Browsers can leave a partially visible shortcut under an edge cue.
          if (event.target.matches('button:focus-visible')) {
            event.target.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
          }
        }}>
        {children}
      </div>
      {edges.left && <span aria-hidden="true" className="shortcut-edge left">‹</span>}
      {edges.right && <span aria-hidden="true" className="shortcut-edge right">›</span>}
    </div>
  );
}
