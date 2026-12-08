// 介面圖示：同一套線條粗細，按鈕本身用 aria-label 說明用途。
const paths = {
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  group: 'M4 5h6M4 9h16v3H4zM4 16h6M4 19.5h16',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  tag: 'M4 4h7l9 9-7 7-9-9zM8 8h.01',
  export: 'M12 15V4M8 8l4-4 4 4M5 13v7h14v-7',
  import: 'M12 4v11M8 11l4 4 4-4M5 13v7h14v-7',
  help: 'M9 9.5a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.1-1.5 2.4M12 18h.01',
  refresh: 'M20 12a8 8 0 1 1-2.5-5.8M20 3v5h-5',
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}
