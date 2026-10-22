/** A checkmark that draws itself in — success feedback for copy actions. */
export function CheckDraw({ size = 15 }: { size?: number }) {
  return (
    <svg className="check-draw" width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 12.5 9.5 18 20 6.5"
        stroke="currentColor"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
