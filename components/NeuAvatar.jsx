export default function NeuAvatar({ state = "idle", size = 56 }) {
  return (
    <div className={"neu-avatar neu-" + state} style={{ width: size, height: size }} aria-hidden="true">
      <span className="neu-ring" />
      <svg viewBox="0 0 64 64" width={size} height={size}>
        <defs>
          <linearGradient id="neuGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#7C3AED" />
            <stop offset="1" stopColor="#0D9488" />
          </linearGradient>
        </defs>
        <circle cx="32" cy="32" r="30" fill="url(#neuGrad)" />
        <g className="neu-eyes">
          <ellipse cx="23" cy="27" rx="3.4" ry="4.2" fill="white" />
          <ellipse cx="41" cy="27" rx="3.4" ry="4.2" fill="white" />
        </g>
        {state === "speaking" ? (
          <ellipse className="neu-talk" cx="32" cy="43" rx="6" ry="4.5" fill="white" />
        ) : (
          <path d="M23 41 Q32 49 41 41" stroke="white" strokeWidth="3" strokeLinecap="round" fill="none" />
        )}
      </svg>
    </div>
  );
}