import React, { useEffect, useRef, useState } from 'react';

interface MarqueeTextProps {
  text: string;
  className?: string;
  as?: 'h1' | 'p' | 'span';
  durationSec?: number;
}

/**
 * Displays static centered text when it fits cleanly, and smoothly scrolls
 * via pure CSS transform when the text overflows its container.
 */
export const MarqueeText: React.FC<MarqueeTextProps> = React.memo(
  ({ text, className = '', as = 'span', durationSec = 14 }) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const measureRef = useRef<HTMLSpanElement | null>(null);
    const [overflowPx, setOverflowPx] = useState(0);

    useEffect(() => {
      const checkOverflow = () => {
        const container = containerRef.current;
        const inner = measureRef.current;
        if (!container || !inner) return;
        const delta = Math.ceil(inner.scrollWidth - container.clientWidth);
        setOverflowPx(delta > 6 ? delta : 0);
      };

      checkOverflow();
      const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(checkOverflow) : null;
      if (ro && containerRef.current) ro.observe(containerRef.current);
      if (ro && measureRef.current) ro.observe(measureRef.current);
      return () => ro?.disconnect();
    }, [text]);

    const shouldScroll = overflowPx > 0;
    const Tag = as;

    return (
      <div
        ref={containerRef}
        className={`relative w-full overflow-hidden ${shouldScroll ? 'marquee-mask' : 'text-center'}`}
      >
        <Tag
          className={`inline-block whitespace-nowrap ${className} ${
            shouldScroll ? 'marquee-scroll text-left' : 'max-w-full'
          }`}
          style={
            shouldScroll
              ? ({
                  '--marquee-distance': `-${overflowPx + 24}px`,
                  animationDuration: `${Math.max(8, durationSec + overflowPx / 32)}s`,
                } as React.CSSProperties)
              : undefined
          }
        >
          <span ref={measureRef} className="inline-block px-0.5">
            {text}
          </span>
        </Tag>
      </div>
    );
  }
);

MarqueeText.displayName = 'MarqueeText';
