export function ByteMascot({ pose = "welcoming", size = 72, className = "" }) {
  const antennaColor =
    pose === "celebrating"
      ? "var(--brand-yellow)"
      : pose === "debugging"
      ? "var(--brand-orange)"
      : pose === "thinking"
      ? "var(--brand-purple)"
      : "var(--brand-green)";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Antenna */}
      <line x1="60" y1="12" x2="60" y2="24" stroke="#171717" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="60" cy="10" r="5" fill={antennaColor} stroke="#171717" strokeWidth="2.5" />

      {/* Retro CRT Head */}
      <rect x="24" y="24" width="72" height="54" rx="12" fill="#FFFDF7" stroke="#171717" strokeWidth="3.5" />
      {/* Inner Screen */}
      <rect x="32" y="32" width="56" height="36" rx="7" fill="#171717" />

      {/* Expressive Eyes / Face by Pose */}
      {pose === "sleeping" ? (
        <>
          <path d="M41 49 Q46 53 51 49" stroke="#A8DEB5" strokeWidth="3" strokeLinecap="round" />
          <path d="M69 49 Q74 53 79 49" stroke="#A8DEB5" strokeWidth="3" strokeLinecap="round" />
          <text x="86" y="28" fill="#171717" fontSize="11" fontWeight="700" fontFamily="monospace">
            z
          </text>
        </>
      ) : pose === "confused" ? (
        <>
          <circle cx="46" cy="48" r="4.5" fill="#F2D34F" />
          <circle cx="74" cy="46" r="3" fill="#F2D34F" />
          <path d="M53 58 Q60 54 67 59" stroke="#F2A7C3" strokeWidth="2.5" strokeLinecap="round" />
          <text x="92" y="24" fill="#171717" fontSize="14" fontWeight="900">
            ?
          </text>
        </>
      ) : pose === "thinking" ? (
        <>
          <circle cx="46" cy="46" r="4" fill="#C5A5E8" />
          <circle cx="74" cy="46" r="4" fill="#C5A5E8" />
          <line x1="53" y1="58" x2="66" y2="57" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="96" cy="20" r="3.5" fill="#F2D34F" stroke="#171717" strokeWidth="2" />
        </>
      ) : pose === "celebrating" ? (
        <>
          <path d="M41 48 L46 43 L51 48" stroke="#F2D34F" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M69 48 L74 43 L79 48" stroke="#F2D34F" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M50 56 Q60 64 70 56" stroke="#A8DEB5" strokeWidth="3" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="46" cy="47" r="4.5" fill="#A8DEB5" />
          <circle cx="74" cy="47" r="4.5" fill="#A8DEB5" />
          <circle cx="47.5" cy="45.5" r="1.5" fill="#FFFFFF" />
          <circle cx="75.5" cy="45.5" r="1.5" fill="#FFFFFF" />
          <path d="M51 56 Q60 62 69 56" stroke="#F2D34F" strokeWidth="2.5" strokeLinecap="round" />
        </>
      )}

      {/* Body */}
      <rect x="40" y="78" width="40" height="22" rx="7" fill="var(--brand-blue)" stroke="#171717" strokeWidth="3.5" />

      {/* Cartoon Gloves / Arms */}
      {pose === "welcoming" || pose === "celebrating" ? (
        <>
          <path d="M40 84 L22 70" stroke="#171717" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="19" cy="68" r="6" fill="#FFFFFF" stroke="#171717" strokeWidth="2.5" />
          <path d="M80 84 L98 70" stroke="#171717" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="101" cy="68" r="6" fill="#FFFFFF" stroke="#171717" strokeWidth="2.5" />
        </>
      ) : (
        <>
          <path d="M40 86 L25 92" stroke="#171717" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="22" cy="93" r="5.5" fill="#FFFFFF" stroke="#171717" strokeWidth="2.5" />
          <path d="M80 86 L95 92" stroke="#171717" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="98" cy="93" r="5.5" fill="#FFFFFF" stroke="#171717" strokeWidth="2.5" />
        </>
      )}

      {/* Debugging Magnifying Glass */}
      {pose === "debugging" && (
        <>
          <circle cx="95" cy="66" r="9" fill="#ADD8EF" fillOpacity="0.65" stroke="#171717" strokeWidth="2.5" />
          <line x1="89" y1="73" x2="82" y2="82" stroke="#171717" strokeWidth="3" strokeLinecap="round" />
        </>
      )}

      {/* Sneakers */}
      <rect x="38" y="100" width="16" height="10" rx="5" fill="var(--brand-orange)" stroke="#171717" strokeWidth="3" />
      <rect x="66" y="100" width="16" height="10" rx="5" fill="var(--brand-orange)" stroke="#171717" strokeWidth="3" />
    </svg>
  );
}
