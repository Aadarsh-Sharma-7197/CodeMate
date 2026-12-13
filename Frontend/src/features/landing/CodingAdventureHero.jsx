export function CodingAdventureHero() {
  return (
    <div className="relative w-full overflow-hidden border-t-2 border-b-2 border-[var(--border)] bg-[var(--brand-blue)]/35">
      <svg
        viewBox="0 0 1440 260"
        className="w-full h-44 sm:h-56 md:h-64 block"
        preserveAspectRatio="xMidYMax slice"
        aria-hidden="true"
      >
        {/* Smiling Sun */}
        <g transform="translate(150, 56)">
          <circle cx="0" cy="0" r="28" fill="#F2D34F" stroke="#171717" strokeWidth="3" />
          <line x1="-42" y1="0" x2="-34" y2="0" stroke="#171717" strokeWidth="3" strokeLinecap="round" />
          <line x1="34" y1="0" x2="42" y2="0" stroke="#171717" strokeWidth="3" strokeLinecap="round" />
          <line x1="0" y1="-42" x2="0" y2="-34" stroke="#171717" strokeWidth="3" strokeLinecap="round" />
          <line x1="0" y1="34" x2="0" y2="42" stroke="#171717" strokeWidth="3" strokeLinecap="round" />
          <line x1="-29" y1="-29" x2="-24" y2="-24" stroke="#171717" strokeWidth="3" strokeLinecap="round" />
          <line x1="24" y1="24" x2="29" y2="29" stroke="#171717" strokeWidth="3" strokeLinecap="round" />
          <line x1="29" y1="-29" x2="24" y2="-24" stroke="#171717" strokeWidth="3" strokeLinecap="round" />
          <line x1="-24" y1="24" x2="-29" y2="29" stroke="#171717" strokeWidth="3" strokeLinecap="round" />
          <circle cx="-8" cy="-4" r="2.5" fill="#171717" />
          <circle cx="8" cy="-4" r="2.5" fill="#171717" />
          <path d="M-8 6 Q0 14 8 6" stroke="#171717" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </g>

        {/* Slow Drifting Clouds */}
        <g className="animate-clouds">
          {[0, 1440].map((offset) => (
            <g key={offset} transform={`translate(${offset}, 0)`}>
              <path
                d="M360 66 Q360 48 380 48 Q390 34 410 38 Q430 34 438 50 Q456 52 454 68 Z"
                fill="#FFFFFF"
                stroke="#171717"
                strokeWidth="2.5"
              />
              <path
                d="M840 52 Q840 36 858 36 Q870 22 888 28 Q904 24 912 38 Q928 42 924 56 Z"
                fill="#FFFFFF"
                stroke="#171717"
                strokeWidth="2.5"
              />
              <path
                d="M1220 74 Q1220 58 1238 58 Q1248 44 1266 48 Q1282 44 1288 60 Q1304 62 1300 76 Z"
                fill="#FFFFFF"
                stroke="#171717"
                strokeWidth="2.5"
              />
            </g>
          ))}
        </g>

        {/* Ground Horizon */}
        <rect x="0" y="206" width="1440" height="54" fill="#A8DEB5" stroke="#171717" strokeWidth="3" />
        <line x1="0" y1="224" x2="1440" y2="224" stroke="#171717" strokeWidth="2" strokeDasharray="18 14" />

        {/* Medium-speed Scrolling Scenery (Buildings, Trees, Signposts) */}
        <g className="animate-scenery">
          {[0, 1440].map((offset) => (
            <g key={offset} transform={`translate(${offset}, 0)`}>
              {/* Terminal Building */}
              <rect x="240" y="122" width="84" height="84" rx="6" fill="#C5A5E8" stroke="#171717" strokeWidth="3" />
              <rect x="252" y="134" width="60" height="30" rx="4" fill="#171717" />
              <text x="260" y="154" fill="#A8DEB5" fontSize="13" fontFamily="monospace" fontWeight="700">
                &gt;_
              </text>

              {/* Signpost: BUILD / DEBUG */}
              <line x1="470" y1="138" x2="470" y2="206" stroke="#171717" strokeWidth="4" />
              <rect x="430" y="136" width="76" height="22" rx="4" fill="#F2D34F" stroke="#171717" strokeWidth="2.5" />
              <text x="444" y="151" fill="#171717" fontSize="11" fontWeight="800" fontFamily="sans-serif">
                BUILD →
              </text>
              <rect x="442" y="162" width="76" height="22" rx="4" fill="#F2A7C3" stroke="#171717" strokeWidth="2.5" />
              <text x="454" y="177" fill="#171717" fontSize="11" fontWeight="800" fontFamily="sans-serif">
                DEBUG
              </text>

              {/* Stylized Tree */}
              <rect x="930" y="166" width="14" height="40" fill="#F47B32" stroke="#171717" strokeWidth="2.5" />
              <circle cx="937" cy="148" r="28" fill="#A8DEB5" stroke="#171717" strokeWidth="3" />
              <text x="925" y="153" fill="#171717" fontSize="14" fontFamily="monospace" fontWeight="800">
                {"{}"}
              </text>

              {/* Signpost: COLLAB / SHIP */}
              <line x1="1150" y1="142" x2="1150" y2="206" stroke="#171717" strokeWidth="4" />
              <rect x="1114" y="140" width="80" height="22" rx="4" fill="#ADD8EF" stroke="#171717" strokeWidth="2.5" />
              <text x="1126" y="155" fill="#171717" fontSize="11" fontWeight="800" fontFamily="sans-serif">
                COLLAB
              </text>
              <rect x="1122" y="166" width="70" height="22" rx="4" fill="#F5C5A8" stroke="#171717" strokeWidth="2.5" />
              <text x="1137" y="181" fill="#171717" fontSize="11" fontWeight="800" fontFamily="sans-serif">
                SHIP!
              </text>

              {/* Monitor Tower */}
              <rect x="1310" y="132" width="74" height="74" rx="8" fill="#F2D34F" stroke="#171717" strokeWidth="3" />
              <rect x="1322" y="144" width="50" height="32" rx="4" fill="#FFFFFF" stroke="#171717" strokeWidth="2" />
              <text x="1331" y="165" fill="#171717" fontSize="12" fontFamily="monospace" fontWeight="700">
                &lt;/&gt;
              </text>
            </g>
          ))}
        </g>

        {/* CodeMate Crew Vehicle (Center Foreground) */}
        <g transform="translate(550, 96)" className="animate-bob">
          {/* Developer Buddy 1 (Left) */}
          <circle cx="88" cy="36" r="16" fill="#F5C5A8" stroke="#171717" strokeWidth="3" />
          <path d="M74 30 Q88 18 102 30" fill="#171717" />
          <circle cx="83" cy="36" r="2" fill="#171717" />
          <circle cx="93" cy="36" r="2" fill="#171717" />
          <path d="M84 42 Q88 46 92 42" stroke="#171717" strokeWidth="2" fill="none" strokeLinecap="round" />

          {/* Byte Mascot (Center) */}
          <rect x="136" y="8" width="52" height="40" rx="8" fill="#FFFDF7" stroke="#171717" strokeWidth="3" />
          <rect x="143" y="14" width="38" height="26" rx="4" fill="#171717" />
          <circle cx="154" cy="26" r="3" fill="#A8DEB5" />
          <circle cx="170" cy="26" r="3" fill="#A8DEB5" />
          <path d="M156 33 Q162 37 168 33" stroke="#F2D34F" strokeWidth="2" fill="none" strokeLinecap="round" />

          {/* Developer Buddy 2 (Right) */}
          <circle cx="234" cy="36" r="16" fill="#C5A5E8" stroke="#171717" strokeWidth="3" />
          <circle cx="229" cy="35" r="2" fill="#171717" />
          <circle cx="239" cy="35" r="2" fill="#171717" />
          <path d="M230 42 Q234 46 238 42" stroke="#171717" strokeWidth="2" fill="none" strokeLinecap="round" />

          {/* Buggy Chassis */}
          <path
            d="M28 54 L290 54 Q314 54 318 78 L318 100 L16 100 L16 74 Q16 54 28 54 Z"
            fill="#F47B32"
            stroke="#171717"
            strokeWidth="3.5"
          />
          <rect x="42" y="64" width="248" height="16" rx="4" fill="#F2D34F" stroke="#171717" strokeWidth="2.5" />
          <text x="115" y="76" fill="#171717" fontSize="11" fontWeight="900" fontFamily="sans-serif">
            CODEMATE CREW
          </text>

          {/* Left Spinning Wheel */}
          <g transform="translate(80, 102)">
            <g className="animate-wheel">
              <circle cx="0" cy="0" r="22" fill="#171717" />
              <circle cx="0" cy="0" r="11" fill="#F2F3F5" stroke="#171717" strokeWidth="2" />
              <line x1="-10" y1="0" x2="10" y2="0" stroke="#171717" strokeWidth="2.5" />
              <line x1="0" y1="-10" x2="0" y2="10" stroke="#171717" strokeWidth="2.5" />
            </g>
          </g>

          {/* Right Spinning Wheel */}
          <g transform="translate(254, 102)">
            <g className="animate-wheel">
              <circle cx="0" cy="0" r="22" fill="#171717" />
              <circle cx="0" cy="0" r="11" fill="#F2F3F5" stroke="#171717" strokeWidth="2" />
              <line x1="-10" y1="0" x2="10" y2="0" stroke="#171717" strokeWidth="2.5" />
              <line x1="0" y1="-10" x2="0" y2="10" stroke="#171717" strokeWidth="2.5" />
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
}
