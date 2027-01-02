/**
 * The cover of the example article, "Closing the quarter calmly": a tidy desk
 * in the evening, the month ticked off. Drawn for a wide, low frame; narrower
 * ones lose only the wall at the sides.
 */
export function Desk({
  className,
  height,
}: {
  className?: string;
  height?: number;
}) {
  return (
    <svg
      className={className}
      style={{ height }}
      viewBox="0 0 480 120"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="A tidy desk in the evening, with the month ticked off on the calendar"
    >
      <rect width="480" height="120" fill="#24474d" />
      <rect y="96" width="480" height="24" fill="#8a6248" />
      <rect y="96" width="480" height="3" fill="#a87b5b" />
      {/* Everything that stands here, in the middle of the frame. */}
      <g transform="translate(16)">
        <path d="M312 30 372 96H252z" fill="#f6d9a0" opacity=".16" />
        {/* The calendar: every day but the last is ticked off. */}
        <rect x="136" y="16" width="68" height="58" rx="4" fill="#f3ead9" />
        <path d="M136 28V20a4 4 0 0 1 4-4h60a4 4 0 0 1 4 4v8z" fill="#d9775f" />
        {[0, 1, 2].map((row) =>
          [0, 1, 2, 3].map((day) => (
            <rect
              key={day}
              x={144 + day * 14}
              y={35 + row * 12}
              width="9"
              height="7"
              rx="1.5"
              fill={row === 2 && day === 3 ? '#d9775f' : '#9fb9b4'}
            />
          )),
        )}
        {/* The laptop, closed, with a notebook on it. */}
        <rect x="206" y="90" width="76" height="6" rx="2" fill="#c3d0d0" />
        <rect x="214" y="84" width="54" height="6" rx="1.5" fill="#d9a35f" />
        {/* The lamp. */}
        <path
          d="M330 94 342 58 312 32"
          fill="none"
          stroke="#14292d"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M298 38a15 15 0 0 1 26-15z" fill="#14292d" />
        <rect x="316" y="92" width="28" height="4" rx="2" fill="#14292d" />
        {/* A mug and a plant. */}
        <path
          d="M176 82h16v10a4 4 0 0 1-4 4h-8a4 4 0 0 1-4-4z"
          fill="#f3ead9"
        />
        <path
          d="M176 85h-3a3.5 3.5 0 0 0 0 7h3"
          fill="none"
          stroke="#f3ead9"
          strokeWidth="2"
        />
        <path
          d="M92 80C78 74 74 62 76 50c12 4 17 16 16 30zM94 80c-2-20 4-34 16-40 5 16-2 32-16 40zM96 80c4-12 12-18 24-18-2 12-12 18-24 18z"
          fill="#5f9a7c"
        />
        <path d="M82 79h24l-3 17H85z" fill="#c98a6a" />
      </g>
    </svg>
  );
}
