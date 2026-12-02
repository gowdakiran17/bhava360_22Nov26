export function FeedbackIcon({ down }: { down: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width="14"
      height="14"
      viewBox="0 0 20 20"
      style={down ? { transform: 'rotate(180deg)' } : undefined}
      fill="currentColor"
      stroke="currentColor"
      strokeWidth=".55"
      strokeLinejoin="round"
    >
      <path d="M2 8h3v9H2zM5 9l4-5V2q3-1 3 2l-1 4h5q2 0 1.5 2L16 16q-.3 1-2 1H8l-3-1z" />
    </svg>
  );
}
export function SendIcon() {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
    >
      <path d="m2 9 15-6-5 14-3-6zM9 11l8-8" />
    </svg>
  );
}
