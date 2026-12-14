export function PitchBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <svg
        viewBox="0 0 1200 760"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full opacity-[0.045]"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        {/* Outer Touchlines */}
        <rect x="60" y="40" width="1080" height="680" rx="16" />
        {/* Halfway Line */}
        <line x1="600" y1="40" x2="600" y2="720" />
        {/* Center Circle & Spot */}
        <circle cx="600" cy="380" r="105" />
        <circle cx="600" cy="380" r="5" fill="currentColor" />
        {/* Left Penalty Area & Goal Box */}
        <rect x="60" y="190" width="165" height="380" />
        <rect x="60" y="290" width="60" height="180" />
        <circle cx="170" cy="380" r="4" fill="currentColor" />
        {/* Right Penalty Area & Goal Box */}
        <rect x="975" y="190" width="165" height="380" />
        <rect x="1080" y="290" width="60" height="180" />
        <circle cx="1030" cy="380" r="4" fill="currentColor" />
        {/* Corner Arcs */}
        <path d="M 60 64 A 24 24 0 0 0 84 40" />
        <path d="M 1116 40 A 24 24 0 0 0 1140 64" />
        <path d="M 60 696 A 24 24 0 0 1 84 720" />
        <path d="M 1116 720 A 24 24 0 0 1 1140 696" />
      </svg>
    </div>
  );
}
