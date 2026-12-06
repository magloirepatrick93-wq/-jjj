import { useId } from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
}

const ICON_SIZES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'w-7 h-7',
  md: 'w-8 h-8',
  lg: 'w-12 h-12',
};

const TEXT_SIZES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'text-base',
  md: 'text-lg',
  lg: 'text-xl',
};

export function BrandLogo({
  size = 'md',
  showWordmark = true,
}: BrandLogoProps) {
  const uid = useId().replace(/:/g, '');
  const bgId = `sc-bg-${uid}`;
  const topId = `sc-top-${uid}`;

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${ICON_SIZES[size]} shrink-0`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id={bgId}
            x1="8"
            y1="6"
            x2="56"
            y2="58"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#0F766E" />
            <stop offset="100%" stopColor="#115E59" />
          </linearGradient>
          <linearGradient
            id={topId}
            x1="18"
            y1="14"
            x2="46"
            y2="30"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#CCFBF1" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="60" height="60" rx="15" fill={`url(#${bgId})`} />
        <path
          d="M32 13L49 22.5V41.5L32 51L15 41.5V22.5L32 13Z"
          fill="#134E4A"
          fillOpacity="0.38"
          stroke="#99F6E4"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="M32 13L49 22.5L32 32L15 22.5L32 13Z" fill={`url(#${topId})`} />
        <path
          d="M15 22.5L32 32V51L15 41.5V22.5Z"
          fill="#5EEAD4"
          fillOpacity="0.88"
        />
        <path
          d="M49 22.5L32 32V51L49 41.5V22.5Z"
          fill="#2DD4BF"
          fillOpacity="0.48"
        />
        <path
          d="M36.5 36.5L40 40L46 31.5"
          stroke="#FFFFFF"
          strokeWidth="2.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M19.5 30.5L27.5 35M19.5 36.5L25 39.6"
          stroke="#0F766E"
          strokeWidth="2.25"
          strokeLinecap="round"
        />
      </svg>

      {showWordmark && (
        <span
          className={`${TEXT_SIZES[size]} font-bold tracking-tight text-slate-900`}
        >
          Stock<span className="text-teal-700">Clair</span>
        </span>
      )}
    </span>
  );
}
