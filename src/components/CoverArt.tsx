import React, { useState } from 'react';
import { Disc3 } from 'lucide-react';

interface CoverArtProps {
  src?: string;
  alt: string;
  accentColor?: string;
  accentSecondary?: string;
  className?: string;
  iconSize?: number;
}

export const CoverArt: React.FC<CoverArtProps> = React.memo(
  ({
    src,
    alt,
    accentColor = '#20B982',
    accentSecondary = '#0D1D19',
    className = '',
    iconSize = 28,
  }) => {
    const [failed, setFailed] = useState(false);

    if (!src || failed) {
      return (
        <div
          className={`flex items-center justify-center overflow-hidden ${className}`}
          style={{
            background: `radial-gradient(circle at 28% 24%, ${accentColor}44 0%, ${accentSecondary} 58%, #020504 100%)`,
          }}
          role="img"
          aria-label={alt}
        >
          <Disc3 size={iconSize} className="text-[#9AF5D0]/55" strokeWidth={1.4} />
        </div>
      );
    }

    return (
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`object-cover ${className}`}
      />
    );
  }
);
CoverArt.displayName = 'CoverArt';
