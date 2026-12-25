import React, { useMemo } from 'react';
import { RotateCcw } from 'lucide-react';
import { computeReplayGainDb } from '../core/parsers';
import { EQ_PRESETS } from '../core/seedData';
import { EQ_LABELS, type EqState, type ReplayGainMode, type Track } from '../core/types';

interface EqualizerViewProps {
  eq: EqState;
  replayGainMode: ReplayGainMode;
  currentTrack: Track | null;
  onUpdateEq: (next: EqState) => void;
  onSelectPreset: (presetId: string) => void;
  onSetReplayGainMode: (mode: ReplayGainMode) => void;
}

export const EqualizerView: React.FC<EqualizerViewProps> = React.memo(
  ({ eq, replayGainMode, currentTrack, onUpdateEq, onSelectPreset, onSetReplayGainMode }) => {
    const activeGainDb = currentTrack
      ? computeReplayGainDb(
          replayGainMode,
          currentTrack.replayGainTrackDb,
          currentTrack.replayGainAlbumDb
        )
      : 0;

    const curvePath = useMemo(() => {
      const width = 600;
      const height = 96;
      const pts = eq.bands.map((db, idx) => {
        const x = (idx / (eq.bands.length - 1)) * width;
        const effectiveDb = eq.enabled ? db : 0;
        const y = height / 2 - (effectiveDb / 12) * (height * 0.4);
        return { x, y };
      });

      let d = `M ${pts[0].x} ${pts[0].y}`;
      for (let i = 0; i < pts.length - 1; i += 1) {
        const curr = pts[i];
        const next = pts[i + 1];
        const cx = (curr.x + next.x) / 2;
        d += ` C ${cx} ${curr.y}, ${cx} ${next.y}, ${next.x} ${next.y}`;
      }
      return {
        stroke: d,
        fill: `${d} L ${width} ${height} L 0 ${height} Z`,
      };
    }, [eq.bands, eq.enabled]);

    const handleBandChange = (idx: number, val: number) => {
      const bands = [...eq.bands];
      bands[idx] = val;
      onUpdateEq({ ...eq, presetId: 'custom', bands });
    };

    const resetFlat = () => {
      onSelectPreset('flat');
      onUpdateEq({
        enabled: eq.enabled,
        presetId: 'flat',
        preampDb: 0,
        bands: Array(10).fill(0),
        balance: 0,
        bassBoostDb: 0,
        clarityDb: 0,
      });
    };

    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold text-[#F4FAF8] tracking-tight">
              Эквалайзер и звук
            </h1>
            <p className="text-sm text-[#8AA399] mt-1">
              10-полосный фильтр Web Audio, эффекты сцены и нормализация громкости ReplayGain.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={resetFlat}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-medium bg-white/6 hover:bg-white/12 text-[#EDF5F2] transition-colors cursor-pointer"
            >
              <RotateCcw size={14} />
              Сбросить
            </button>
            <button
              type="button"
              onClick={() => onUpdateEq({ ...eq, enabled: !eq.enabled })}
              aria-pressed={eq.enabled}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                eq.enabled
                  ? 'bg-[#20B982] text-[#030A07] hover:bg-[#31CD94]'
                  : 'bg-white/10 text-[#9AB3A9] hover:bg-white/16'
              }`}
            >
              {eq.enabled ? 'Эквалайзер включён' : 'Эквалайзер выключен'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {EQ_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectPreset(preset.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                eq.presetId === preset.id
                  ? 'bg-white/14 text-[#9AF5D0]'
                  : 'bg-white/5 text-[#8AA399] hover:text-[#EDF5F2] hover:bg-white/10'
              }`}
            >
              {preset.name}
            </button>
          ))}
          {eq.presetId === 'custom' && (
            <span className="text-xs text-[#9AF5D0]/80 px-2">Пользовательский</span>
          )}
        </div>

        <section className="glass-panel rounded-[32px] p-5 sm:p-7 flex flex-col gap-6">
          <div className="w-full h-24 rounded-2xl bg-black/50 border border-white/10 overflow-hidden px-2 py-1">
            <svg
              viewBox="0 0 600 96"
              preserveAspectRatio="none"
              className="w-full h-full"
              aria-label="Кривая частотной характеристики эквалайзера"
            >
              <defs>
                <linearGradient id="eqCurveFill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#9AF5D0" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#20B982" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              <line
                x1="0"
                y1="48"
                x2="600"
                y2="48"
                stroke="rgba(255,255,255,0.12)"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              <path d={curvePath.fill} fill="url(#eqCurveFill)" />
              <path
                d={curvePath.stroke}
                fill="none"
                stroke={eq.enabled ? '#E9FFF6' : '#526B62'}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          </div>

          <div className="overflow-x-auto pb-2">
            <div className="grid grid-cols-10 gap-2 sm:gap-4 min-w-[540px] items-center justify-items-center">
              {EQ_LABELS.map((label, idx) => {
                const val = eq.bands[idx] ?? 0;
                return (
                  <div key={label} className="flex flex-col items-center gap-2.5">
                    <span className="font-mono text-[11px] tabular-nums text-[#D8F5EA]">
                      {val > 0 ? `+${val.toFixed(1)}` : val.toFixed(1)}
                    </span>
                    <input
                      type="range"
                      min={-12}
                      max={12}
                      step={0.5}
                      value={val}
                      disabled={!eq.enabled}
                      onChange={(e) => handleBandChange(idx, Number(e.target.value))}
                      aria-label={`Частота ${label} Гц`}
                      className="eq-slider disabled:opacity-40"
                    />
                    <span className="font-mono text-[11px] text-[#6F8B80]">{label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="glass-panel rounded-[28px] p-6 flex flex-col gap-5">
            <h2 className="text-base font-semibold text-[#F4FAF8]">Тонкая настройка и эффекты</h2>

            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between text-xs">
                <label htmlFor="eq-preamp" className="text-[#9AB3A9]">
                  Предусиление (Preamp)
                </label>
                <span className="font-mono tabular-nums text-[#D8F5EA]">
                  {eq.preampDb > 0 ? `+${eq.preampDb.toFixed(1)}` : eq.preampDb.toFixed(1)} дБ
                </span>
              </div>
              <input
                id="eq-preamp"
                type="range"
                min={-12}
                max={6}
                step={0.5}
                value={eq.preampDb}
                onChange={(e) => onUpdateEq({ ...eq, preampDb: Number(e.target.value) })}
                className="emerald-slider w-full"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between text-xs">
                <label htmlFor="eq-bass" className="text-[#9AB3A9]">
                  Усиление баса (95 Гц)
                </label>
                <span className="font-mono tabular-nums text-[#D8F5EA]">
                  +{eq.bassBoostDb.toFixed(1)} дБ
                </span>
              </div>
              <input
                id="eq-bass"
                type="range"
                min={0}
                max={9}
                step={0.5}
                value={eq.bassBoostDb}
                onChange={(e) => onUpdateEq({ ...eq, bassBoostDb: Number(e.target.value) })}
                className="emerald-slider w-full"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between text-xs">
                <label htmlFor="eq-clarity" className="text-[#9AB3A9]">
                  Прозрачность верхов (5.2 кГц)
                </label>
                <span className="font-mono tabular-nums text-[#D8F5EA]">
                  +{eq.clarityDb.toFixed(1)} дБ
                </span>
              </div>
              <input
                id="eq-clarity"
                type="range"
                min={0}
                max={6}
                step={0.5}
                value={eq.clarityDb}
                onChange={(e) => onUpdateEq({ ...eq, clarityDb: Number(e.target.value) })}
                className="emerald-slider w-full"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between text-xs">
                <label htmlFor="eq-balance" className="text-[#9AB3A9]">
                  Стереобаланс
                </label>
                <span className="font-mono tabular-nums text-[#D8F5EA]">
                  {eq.balance === 0
                    ? 'Центр'
                    : eq.balance < 0
                      ? `Л ${Math.round(Math.abs(eq.balance) * 100)}%`
                      : `П ${Math.round(eq.balance * 100)}%`}
                </span>
              </div>
              <input
                id="eq-balance"
                type="range"
                min={-1}
                max={1}
                step={0.05}
                value={eq.balance}
                onChange={(e) => onUpdateEq({ ...eq, balance: Number(e.target.value) })}
                className="emerald-slider w-full"
              />
            </div>
          </section>

          <section className="glass-panel rounded-[28px] p-6 flex flex-col justify-between gap-5">
            <div className="flex flex-col gap-4">
              <div>
                <h2 className="text-base font-semibold text-[#F4FAF8]">Нормализация ReplayGain</h2>
                <p className="text-xs text-[#7C978C] mt-1 leading-relaxed">
                  Выравнивает громкость между треками и альбомами без сжатия динамического диапазона.
                </p>
              </div>

              <div className="inline-flex p-1 rounded-xl bg-black/45 border border-white/10 w-fit">
                {(
                  [
                    { id: 'off', label: 'Выкл' },
                    { id: 'track', label: 'По треку' },
                    { id: 'album', label: 'По альбому' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSetReplayGainMode(item.id)}
                    className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      replayGainMode === item.id
                        ? 'bg-white/14 text-[#9AF5D0]'
                        : 'text-[#7C978C] hover:text-[#EDF5F2]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 flex flex-col gap-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#7C978C]">Текущая запись</span>
                <span className="text-[#F4FAF8] font-medium truncate max-w-[200px]">
                  {currentTrack?.title ?? 'Не выбрана'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#7C978C]">Применённая поправка</span>
                <span className="font-mono tabular-nums text-[#9AF5D0]">
                  {activeGainDb > 0 ? `+${activeGainDb.toFixed(1)}` : activeGainDb.toFixed(1)} дБ
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>
    );
  }
);
EqualizerView.displayName = 'EqualizerView';
