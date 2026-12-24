import type { ElementId } from '../types/game';

export function TitleLockup({ className = '' }: { className?: string }) {
  return (
    <div className={className}>
      <svg
        viewBox="0 0 560 156"
        className="w-full h-auto max-w-[490px] drop-shadow-[0_6px_22px_rgba(0,0,0,0.85)]"
        role="img"
        aria-label="Pejuang Tanah Java"
      >
        <defs>
          <linearGradient id="ptjGold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FBE5A4" />
            <stop offset="50%" stopColor="#D4A243" />
            <stop offset="100%" stopColor="#8F631F" />
          </linearGradient>
          <linearGradient id="ptjMaroon" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#4C0D13" stopOpacity="0" />
            <stop offset="50%" stopColor="#9E222D" />
            <stop offset="100%" stopColor="#4C0D13" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Gunungan / Wayang diamond accent */}
        <path
          d="M280 6 L296 20 L280 34 L264 20 Z"
          fill="none"
          stroke="url(#ptjGold)"
          strokeWidth="2"
        />
        <circle cx="280" cy="20" r="3.5" fill="#F0C96F" />
        <line x1="64" y1="20" x2="250" y2="20" stroke="url(#ptjGold)" strokeWidth="1.2" opacity="0.65" />
        <line x1="310" y1="20" x2="496" y2="20" stroke="url(#ptjGold)" strokeWidth="1.2" opacity="0.65" />

        {/* Main Title */}
        <text
          x="280"
          y="88"
          textAnchor="middle"
          fill="url(#ptjGold)"
          fontFamily="Cinzel, Georgia, serif"
          fontWeight="800"
          fontSize="66"
          letterSpacing="5"
          stroke="#1C0B0A"
          strokeWidth="3"
          paintOrder="stroke"
        >
          PEJUANG
        </text>

        {/* Maroon divider ribbon */}
        <rect x="44" y="102" width="472" height="2.5" fill="url(#ptjMaroon)" />

        {/* Subtitle */}
        <text
          x="280"
          y="138"
          textAnchor="middle"
          fill="#F5EFE2"
          fontFamily="Cinzel, Georgia, serif"
          fontWeight="700"
          fontSize="29"
          letterSpacing="12"
        >
          TANAH JAVA
        </text>
      </svg>
    </div>
  );
}

export function ElementCrest({
  element,
  color = '#F0C96F',
  size = 24,
}: {
  element: ElementId;
  color?: string;
  size?: number;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      {element === 'api' && (
        <path
          d="M12 2.5C12.5 6.5 17 9 17 13.8C17 17.5 14.5 20.5 12 21.5C9.5 20.5 7 17.5 7 13.8C7 11.4 8.2 9.4 9.5 8.1C9.5 10.2 10.6 11 11.3 10.6C10.5 7.8 10.8 4.8 12 2.5Z"
          fill={color}
        />
      )}
      {element === 'tanah' && (
        <path
          d="M3 19L9.5 7L14 14L16.5 10L21 19H3Z"
          fill={color}
          stroke="#120F0E"
          strokeWidth="1"
        />
      )}
      {element === 'air' && (
        <path
          d="M12 3C12 3 6 10.1 6 14.5C6 18.1 8.7 21 12 21C15.3 21 18 18.1 18 14.5C18 10.1 12 3 12 3Z"
          fill={color}
        />
      )}
      {element === 'udara' && (
        <g stroke={color} strokeWidth="2.2" strokeLinecap="round">
          <path d="M4 9H15C16.7 9 18 7.7 18 6C18 4.3 16.7 3 15 3" />
          <path d="M3 13H18.5C20 13 21 14 21 15.5C21 17 20 18 18.5 18" />
          <path d="M6 17H13" />
        </g>
      )}
      {element === 'kilat' && (
        <path d="M13.5 2L5 13H11.5L10 22L19 10.5H12.5L13.5 2Z" fill={color} />
      )}
      {element === 'besi' && (
        <path
          d="M12 2.5L20 6V11.5C20 16.4 16.5 20.1 12 21.5C7.5 20.1 4 16.4 4 11.5V6L12 2.5Z"
          fill={color}
        />
      )}
      {element === 'daun' && (
        <path
          d="M19.5 4.5C11 4.5 5 9.5 5 18C5 18.5 5.2 19 5.5 19.5C14 19.5 19.5 13.5 19.5 4.5ZM8.5 16L15 9.5"
          stroke={color}
          strokeWidth="2"
          fill={color}
          fillOpacity="0.28"
          strokeLinecap="round"
        />
      )}
      {element === 'bayangan' && (
        <path
          d="M15.5 3.5C10.8 4.2 7 8.3 7 13.2C7 17.5 10.2 21 14.5 21C16.2 21 17.7 20.5 19 19.6C14.5 19.4 11.2 15.9 11.2 11.6C11.2 8.2 12.9 5.2 15.5 3.5Z"
          fill={color}
        />
      )}
      {element === 'raksasa' && (
        <g fill={color}>
          <path d="M6 19V11L9 7L12 10L15 7L18 11V19H6Z" />
          <rect x="4" y="19" width="16" height="2.5" rx="1" />
        </g>
      )}
      {element === 'kayu' && (
        <g stroke={color} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 21V6" />
          <path d="M12 11L7 7" />
          <path d="M12 13L17 8.5" />
          <path d="M8.5 21C10 18 14 18 15.5 21" />
        </g>
      )}
    </svg>
  );
}
