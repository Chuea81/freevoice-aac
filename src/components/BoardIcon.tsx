// Decorative controls only. Communication pictures and spoken labels stay independent.
const shapes = {
  person: <><circle cx="12" cy="8" r="4" /><path d="M4 21v-1a7 7 0 0 1 7-7h2a7 7 0 0 1 7 7v1" /></>,
  edit: <path d="M15 5l4 4M4 20l4-1L21 6l-3-3L5 16zM12 21h9" />,
  chat: <path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9l-6 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM7 9h9M7 13h5" />,
  display: <><rect x="2" y="4" width="20" height="14" rx="3" /><path d="M8 21h8M12 18v3" /></>,
  access: <><circle cx="12" cy="4" r="2" /><path d="M3 8l9 2 9-2M12 10v4m-5 7 5-7 5 7" /></>,
  grid: <path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z" />,
  backup: <path d="M3 15v4q0 2 2 2h14q2 0 2-2v-4M12 3v13m-5-5 5 5 5-5" />,
  globe: <><circle cx="12" cy="12" r="10" /><ellipse cx="12" cy="12" rx="4" ry="10" /><path d="M2 12h20" /></>,
  lock: <><rect x="4" y="10" width="16" height="12" rx="2" /><path d="M7 10V7a5 5 0 0 1 10 0v3m-5 5v2" /></>,
  info: <><circle cx="12" cy="12" r="10" /><path d="M12 11v6m0-10v.1" /></>,
  close: <path d="M6 6l12 12m0-12L6 18" />,
  mic: <><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10a7 7 0 0 0 14 0m-7 7v5m-4 0h8" /></>,
  speak: <path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14" />,
  stop: <rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor" />,
  type: <>
    <rect x="2" y="5" width="20" height="14" rx="3" />
    <path d="M6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M9 15h6" />
  </>,
  delete: <path d="M2 12l6-8h12q2 0 2 2v12q0 2-2 2H8zM11 9l6 6m0-6l-6 6" />,
  clear: <path d="M4 7h16M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3M6 7l1 12q0 2 2 2h6q2 0 2-2l1-12M10 11v6m4-6v6" />,
  highlight: <path d="M4 15l4-4 1-3 8-6 5 5-6 8-3 1-4 4zM8 11l5 5M2 22h14" />,
  settings: <>
    <circle cx="12" cy="12" r="3.3" />
    <path d="M9 4l.8-2h4.4l.8 2 2 .9 2.2-.4 2.1 3.8L20 10l.1 3.7 1.3 1.8-2.3 4-2.2-.5-2 .9-.7 2H9.8l-.7-2-2.1-.9-2.1.5-2.3-4L4 13.7V10L2.7 8.3l2.1-3.8L7 5z" />
  </>,
  search: <>
    <circle cx="10.5" cy="10.5" r="7" />
    <path d="M16 16l5 5" />
  </>,
  next: <path d="M9 5l7 7-7 7" />,
  home: <path d="M3 10L12 3L21 10V21H15V14H9V21H3Z" />,
};

export function BoardIcon({ name }: { name: keyof typeof shapes }) {
  return (
    <svg className="board-icon" aria-hidden="true" focusable="false" width="23" height="23"
      viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none"
      strokeLinecap="round" strokeLinejoin="round">
      {shapes[name]}
    </svg>
  );
}
