import React from 'react';

interface SudharvaLogoProps {
  className?: string;
}

/**
 * Native transparent SUDHARVA brand emblem + CSS typography lockup.
 * Replaces the cropped raster screenshot so the logo blends directly into any header background.
 */
export const SudharvaLogo: React.FC<SudharvaLogoProps> = ({ className = '' }) => {
  return (
    <div
      className={`inline-flex flex-col select-none bg-transparent ${className}`}
      aria-label="SUDHARVA - Run Against Diabetes"
    >
      {/* Emblem + Wordmark Row */}
      <div className="flex items-end leading-none">
        {/* Skewed Royal Blue "S" Emblem with Pink Outline & White Runner Silhouette */}
        <svg
          viewBox="0 0 66 56"
          className="w-10 h-9 sm:w-12 sm:h-10 shrink-0 -mr-0.5 overflow-visible"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Slanted athletic S ribbon */}
          <path
            d="M17 5H57L53 16H30L27 23H49C53.5 23 55.5 26 54.2 30.5L49 45C47.7 49 44.5 51 39.8 51H7L11 40H35L38 33H16C11.5 33 9.5 30 10.8 25.5L15.2 11C16.2 7.5 18 5 17 5Z"
            fill="#1644A0"
            stroke="#DB2777"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Dynamic White Sprinter Silhouette inside the S */}
          {/* Head */}
          <circle cx="38.5" cy="14" r="3.4" fill="#FFFFFF" />
          {/* Torso + Forward Arm + Trailing Arm */}
          <path
            d="M35.5 18.8C34.2 18.5 32.5 19 31.2 20.5L26 26.2L29.2 27.6L33.5 23.2L36.2 24.5L32.8 31.4L25.5 36.2L22 43.2L25.6 44.2L28.6 38.2L34.5 34.4L38.2 38.8L37 46.2L40.6 46.6L42.2 37.5L37.4 31.8L40.8 24.5L45.8 26.4L48.6 21.8L46.1 20.2L44.2 22.8L39.6 20.6C38.4 19.4 36.9 19 35.5 18.8Z"
            fill="#FFFFFF"
          />
        </svg>

        {/* Wordmark "UDHARVA" rendered in native italic uppercase HTML/CSS typography */}
        <span
          className="font-sans font-black italic uppercase tracking-[0.04em] text-[22px] sm:text-[26px] leading-[0.88] text-[#1644A0] pb-[3px]"
          style={{
            WebkitTextStroke: '2.2px #DB2777',
            paintOrder: 'stroke fill',
          }}
        >
          UDHARVA
        </span>
      </div>

      {/* Sub-tagline aligned cleanly below wordmark */}
      <span className="mt-1 pl-6 sm:pl-8 text-[8.5px] sm:text-[9.5px] font-bold uppercase tracking-[0.24em] text-slate-600 leading-none whitespace-nowrap">
        RUN AGAINST DIABETES
      </span>
    </div>
  );
};
