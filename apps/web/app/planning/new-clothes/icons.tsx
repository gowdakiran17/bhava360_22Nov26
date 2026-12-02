const paths = {
  shirt: 'M8 4.3 3.3 6a1 1 0 0 0-.6 1.1l.9 4.2h3.2v8.2a1.6 1.6 0 0 0 1.6 1.6h7.2a1.6 1.6 0 0 0 1.6-1.6v-8.2h3.2l.9-4.2a1 1 0 0 0-.6-1.1L16 4.3a4 4 0 0 1-8 0Z',
  calendar: 'M7 3.5V8m10-4.5V8M4 10h16m-11 5h6m-3-3v6M6 5.5h12a2 2 0 0 1 2 2V19a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7.5a2 2 0 0 1 2-2Z',
  send: 'm19.5 4.5-5.2 15-2.8-7-7-2.8 15-5.2Z',
} as const;

export function ClothesIcon({ name, size }: { name: keyof typeof paths; size: number }) {
  return (
    <svg aria-hidden="true" focusable="false" width={size} height={size} viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}
