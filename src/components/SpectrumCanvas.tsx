import React, { useEffect, useRef } from 'react';

interface SpectrumCanvasProps {
  getAnalyser: () => AnalyserNode | null;
  isPlaying: boolean;
  accentColor?: string;
  className?: string;
}

const BAR_COUNT = 32;

export const SpectrumCanvas: React.FC<SpectrumCanvasProps> = ({
  getAnalyser,
  isPlaying,
  accentColor = '#20B982',
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    const smoothed = new Float32Array(BAR_COUNT);
    const freqBuffer = new Uint8Array(64);
    let phase = 0;

    const drawFrame = () => {
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      const analyser = getAnalyser();
      let hasSignal = false;
      if (analyser && isPlaying) {
        analyser.getByteFrequencyData(freqBuffer);
        for (let i = 0; i < freqBuffer.length; i += 1) {
          if (freqBuffer[i] > 2) {
            hasSignal = true;
            break;
          }
        }
      }

      const gap = 4;
      const barWidth = Math.max(2, (width - gap * (BAR_COUNT - 1)) / BAR_COUNT);
      phase += isPlaying ? 0.09 : 0.025;

      for (let i = 0; i < BAR_COUNT; i += 1) {
        let target = 0.08;
        if (hasSignal) {
          const bin = Math.min(freqBuffer.length - 1, Math.floor((i / BAR_COUNT) * 38));
          target = Math.max(0.08, freqBuffer[bin] / 255);
        } else if (isPlaying && !prefersReduced) {
          const wave =
            Math.sin(phase + i * 0.42) * 0.25 +
            Math.cos(phase * 0.7 - i * 0.21) * 0.16 +
            0.34;
          target = Math.max(0.1, Math.min(0.86, wave));
        } else {
          target = 0.08 + Math.abs(Math.sin(i * 0.55)) * 0.08;
        }

        smoothed[i] += (target - smoothed[i]) * (isPlaying ? 0.28 : 0.14);
        const barHeight = Math.max(3, smoothed[i] * (height - 4));
        const x = i * (barWidth + gap);
        const y = height - barHeight;

        const grad = ctx.createLinearGradient(0, y, 0, height);
        grad.addColorStop(0, isPlaying ? '#9AF5D0' : 'rgba(154,245,208,0.34)');
        grad.addColorStop(1, isPlaying ? accentColor : 'rgba(32,185,130,0.16)');
        ctx.fillStyle = grad;

        const r = Math.min(2.5, barWidth / 2);
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, r);
        ctx.fill();
      }

      if (isPlaying && !prefersReduced) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [getAnalyser, isPlaying, accentColor]);

  return (
    <canvas
      ref={canvasRef}
      width={360}
      height={52}
      className={`w-full ${className || 'h-12'}`}
      aria-hidden="true"
      data-testid="spectrum-canvas"
    />
  );
};
