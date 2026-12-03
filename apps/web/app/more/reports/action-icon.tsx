const paths = {
  share: 'M12 16V3m-4 4 4-4 4 4M5 11v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8',
  pdf: 'M6 3h8l5 5v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm7 0v6h6m-7 2v7m-3-3 3 3 3-3',
  ask: 'm4 10 16-6-6 16-3-7-7-3Zm7 3 9-9',
};

export function ReportActionIcon({
  kind,
  size,
}: {
  kind: keyof typeof paths;
  size: number;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[kind]} />
    </svg>
  );
}
