const illustrations = {
  sun: <><circle cx="16" cy="16" r="7" fill="#ffcc5d"/><path d="M16 2v3m0 22v3M2 16h3m22 0h3M6 6l2 2m16 16 2 2M6 26l2-2M24 8l2-2"/></>,
  glass: <><path d="M7 6h18l-3 22H10z" fill="#fff"/><path d="M9 16q3-3 7 0t7 0l-1 12H10z" fill="#77ceef"/><path d="m13 20 .6 4" stroke="white"/></>,
  chat: <><path d="M9 9h13a6 6 0 0 1 6 6v5a6 6 0 0 1-4 5l1 4-8-4H9z" fill="#83cda9"/><path d="M9 4h9a6 6 0 0 1 6 6v4a6 6 0 0 1-6 6h-6l-7 5 1-6a6 6 0 0 1-3-5v-4a6 6 0 0 1 6-6Z" fill="#fff"/><path d="M9 12h.1m4.4 0h.1m4.4 0h.1" strokeWidth="2.8"/></>,
  mug: <><path d="M23 13q8-1 6 5-1 4-7 4M11 8q2-2 0-5m6 5q2-2 0-5M4 28h21"/><path d="M5 12h18v8a8 8 0 0 1-8 8h-2a8 8 0 0 1-8-8z" fill="#fbb389"/><path d="M10 16v5" stroke="white"/></>,
  heart: <path d="M16 28C10 23 3 18 3 11a7 7 0 0 1 13-3 7 7 0 0 1 13 3c0 7-7 12-13 17Z" fill="#ff9995"/>,
  clock: <><circle cx="16" cy="16" r="12" fill="#d8cdfd"/><path d="M16 9v8l5 3"/></>,
  calendar: <><rect x="4" y="6" width="24" height="22" rx="4" fill="#fff"/><path d="M4 13h24M10 3v6m12-6v6"/><path d="m11 20 3 3 6-6" stroke="#147960" strokeWidth="3"/></>,
  note: <><path d="M7 3h13l6 6v20H7z" fill="#fff"/><path d="M20 4v6h5M12 15h9m-9 5h9m-9 5h5"/></>,
  hand: <path d="M8 19v-9a2 2 0 0 1 4 0v5-10a2 2 0 0 1 4 0v10V4a2 2 0 0 1 4 0v11-8a2 2 0 0 1 4 0v10-5a2 2 0 0 1 4 0v8c0 12-15 13-20 5l-5-7q-1-4 2-3z" fill="#ffc67d"/>,
  pause: <><circle cx="16" cy="16" r="13" fill="#cebfff"/><path d="M12 11v10m8-10v10" strokeWidth="3"/></>,
  saved: <path d="M7 28V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v22l-9-6z" fill="#a1dfc4"/>,
  applause: <><path d="m12 17 1-11a1.8 1.8 0 1 1 3.6.4l-.1 6 2-7c.8-2 4-1 3.5 1l-2 9 4-5c2-2 4 .2 3 2l-6 12z" fill="#ffaa57"/><path d="m11 19 8-8c1.6-1.6 3.5.2 2.2 2l-5 6 8.8-7c1.6-1.2 3.4.9 2 2.2L20 21l7-4c2-.9 3 1.2 1 2.7L18 28q-6 4-11-1l-4-5 5-11c1-2 4-1 3.5 1z" fill="#ffd577"/><path d="M4 5l3 2M9 2l1 3M2 10h2"/></>,
  chime: <><path d="M12 24q4 9 8 0M15 3h2v3h-2z"/><path d="M5 24q4-4 4-11a7 7 0 0 1 14 0q0 7 4 11z" fill="#aa99ed"/><path d="M4 14q-1-6 3-9m18 0q4 3 3 9M14 11l-1 5"/></>,
  wah: <><path d="M3 12h4v5H3m4-3h11M8 14q-6 0-5 7t7 5h6q6 0 5-6t-5-5H9q-3 2 1 5h5M10 10v5m4-5v5"/><path d="M16 12q6-1 10-8v19q-4-7-10-7z" fill="#ffb586"/><path d="M29 10v8"/></>,
  coin: <><circle cx="13" cy="18" r="11" fill="#ffbd52"/><circle cx="13" cy="18" r="7.5" fill="#ffdf80"/><path d="M13 14v8m-2-6 2-2M25 2l1.4 4 4 1.5-4 1.5-1.4 4-1.4-4-4-1.5 4-1.5z" fill="#fff"/></>,
  copy: <><rect x="10" y="10" width="17" height="18" rx="3"/><path d="M6 22H4V4h17v2"/></>,
  phone: <path d="M5 4h6l2 7-4 3q3 6 9 9l3-4 7 2v6q-2 4-11-1Q4 19 3 7z"/>,
  external: <path d="M7 25 25 7M8 7h17v17"/>,
  mark: <><path d="M5 20V9Q5 4 11 4h12q6 0 6 6v8q0 6-6 6h-8l-6 5v-5q-4 0-4-4Z" fill="currentColor" stroke="none"/><path d="M11 13v3m4-7v10m4-8v6m4-4v2" stroke="#fff" strokeWidth="2.3"/></>,
};

export type Illustration = keyof typeof illustrations;
export function ConversationIcon({ name }: { name: Illustration }) {
  return <svg className="talk-icon" viewBox="0 0 32 32" width="32" height="32" fill="none" stroke="currentColor"
    strokeLinejoin="round" strokeLinecap="round" strokeWidth="1.8" aria-hidden="true" focusable="false">
    {illustrations[name]}
  </svg>;
}
