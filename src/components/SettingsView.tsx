import React, { useMemo } from 'react';
import { Moon, CheckCircle2, AlertCircle, XCircle, Smartphone } from 'lucide-react';
import { detectCodecSupport } from '../core/codecCheck';
import type { BlurQuality, PlayerSettings } from '../core/types';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  settings: PlayerSettings;
  sleepRemainingSec: number | null;
  sleepEndOfTrack: boolean;
  onUpdateSettings: (next: Partial<PlayerSettings>) => void;
  onSetSleepTimer: (minutes: number | 'track' | null) => void;
}

const SLEEP_OPTIONS: Array<{ label: string; value: number | 'track' | null }> = [
  { label: 'Выкл', value: null },
  { label: '15 мин', value: 15 },
  { label: '30 мин', value: 30 },
  { label: '45 мин', value: 45 },
  { label: '60 мин', value: 60 },
  { label: 'До конца трека', value: 'track' },
];

const BLUR_OPTIONS: Array<{ id: BlurQuality; label: string }> = [
  { id: 'off', label: 'Без размытия (быстрее)' },
  { id: 'eco', label: 'Лёгкое' },
  { id: 'standard', label: 'Стандарт' },
];

export const SettingsView: React.FC<SettingsViewProps> = React.memo(
  ({ settings, sleepRemainingSec, sleepEndOfTrack, onUpdateSettings, onSetSleepTimer }) => {
    const codecs = useMemo(() => detectCodecSupport(), []);

    const sleepStatusText = sleepEndOfTrack
      ? 'Остановка в конце текущего трека'
      : sleepRemainingSec !== null
        ? `Осталось ${Math.ceil(sleepRemainingSec / 60)} мин`
        : 'Таймер не активен';

    return (
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#F4FAF8] tracking-tight">
            Настройки
          </h1>
          <p className="text-sm text-[#8AA399] mt-1">
            Таймер сна, параметры производительности и проверка декодеров устройства.
          </p>
        </div>

        <div className="glass-panel rounded-[28px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Smartphone size={18} className="text-[#9AF5D0] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-[#F4FAF8]">
                Приложение для телефона и APK
              </h2>
              <p className="text-xs text-[#8AA399] mt-1 leading-relaxed">
                Emerald Player готов как PWA: можно установить сразу из браузера на экран или
                вставить опубликованную ссылку на <span className="text-[#D8E7E1]">pwabuilder.com</span>,
                чтобы скачать готовый файл APK для Android.
              </p>
            </div>
          </div>
          <div className="shrink-0">
            <PWAInstallButton />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="glass-panel rounded-[28px] p-6 flex flex-col gap-4">
            <div>
              <h2 className="text-base font-semibold text-[#F4FAF8] flex items-center gap-2">
                <Moon size={16} className="text-[#9AF5D0]" />
                Таймер сна
              </h2>
              <p className="text-xs text-[#7C978C] mt-1">
                {sleepStatusText} · громкость плавно затухает перед остановкой
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {SLEEP_OPTIONS.map((opt) => {
                const active =
                  (opt.value === null && sleepRemainingSec === null && !sleepEndOfTrack) ||
                  (opt.value === 'track' && sleepEndOfTrack) ||
                  (typeof opt.value === 'number' &&
                    sleepRemainingSec !== null &&
                    !sleepEndOfTrack &&
                    Math.round(sleepRemainingSec / 60) <= opt.value &&
                    Math.round(sleepRemainingSec / 60) > opt.value - 15);
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => onSetSleepTimer(opt.value)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-white/14 text-[#9AF5D0]'
                        : 'bg-white/5 text-[#8AA399] hover:text-[#EDF5F2] hover:bg-white/10'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="glass-panel rounded-[28px] p-6 flex flex-col gap-4">
            <div>
              <h2 className="text-base font-semibold text-[#F4FAF8]">
                Производительность и стекло
              </h2>
              <p className="text-xs text-[#7C978C] mt-1">
                По умолчанию размытие отключено для максимальной плавности без лагов.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {BLUR_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ blurQuality: opt.id })}
                  className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    settings.blurQuality === opt.id
                      ? 'bg-white/14 text-[#9AF5D0]'
                      : 'bg-white/5 text-[#8AA399] hover:text-[#EDF5F2] hover:bg-white/10'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-3 pt-2 border-t border-white/10">
              {(
                [
                  {
                    key: 'adaptiveBackdrop',
                    label: 'Адаптивное свечение под обложку',
                  },
                  {
                    key: 'showSpectrum',
                    label: 'Спектральный анализатор (повышает нагрузку)',
                  },
                  {
                    key: 'gesturesEnabled',
                    label: 'Жесты свайпа по обложке',
                  },
                  {
                    key: 'autoplayOnSelect',
                    label: 'Автовоспроизведение при выборе трека',
                  },
                ] as const
              ).map((toggle) => (
                <label
                  key={toggle.key}
                  className="flex items-center justify-between gap-3 text-sm text-[#D8E7E1] cursor-pointer"
                >
                  <span>{toggle.label}</span>
                  <input
                    type="checkbox"
                    checked={settings[toggle.key]}
                    onChange={(e) => onUpdateSettings({ [toggle.key]: e.target.checked })}
                    className="w-4 h-4 accent-[#20B982] rounded cursor-pointer"
                  />
                </label>
              ))}
            </div>
          </section>
        </div>

        {/* Crossfade & Gapless audio transitions */}
        <section className="glass-panel rounded-[28px] p-6 flex flex-col gap-5">
          <div>
            <h2 className="text-base font-semibold text-[#F4FAF8]">
              Плавные переходы (Crossfade) и Gapless
            </h2>
            <p className="text-xs text-[#7C978C] mt-1">
              Перетекание треков друг в друга через двойную шину Web Audio API без пауз и щелчков.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <div className="flex flex-col gap-2">
              <div className="flex justify-between text-xs">
                <label htmlFor="crossfade-slider" className="text-[#9AB3A9]">
                  Длительность Crossfade
                </label>
                <span className="font-mono tabular-nums text-[#9AF5D0]">
                  {settings.crossfadeSec === 0 ? 'Выкл' : `${settings.crossfadeSec.toFixed(1)} сек`}
                </span>
              </div>
              <input
                id="crossfade-slider"
                type="range"
                min={0}
                max={10}
                step={0.5}
                value={settings.crossfadeSec}
                onChange={(e) => onUpdateSettings({ crossfadeSec: Number(e.target.value) })}
                className="emerald-slider w-full"
              />
              <div className="flex justify-between text-[11px] font-mono text-[#607A70] tabular-nums">
                <span>0 сек</span>
                <span>5 сек</span>
                <span>10 сек</span>
              </div>
            </div>

            <label className="flex items-center justify-between gap-4 text-sm text-[#D8E7E1] cursor-pointer md:pl-6 md:border-l md:border-white/10">
              <div>
                <div className="font-medium">Воспроизведение без пауз (Gapless)</div>
                <div className="text-xs text-[#7C978C] mt-0.5">
                  Мгновенный стык между треками, если Crossfade выключен
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.gapless}
                onChange={(e) => onUpdateSettings({ gapless: e.target.checked })}
                className="w-4 h-4 accent-[#20B982] rounded cursor-pointer shrink-0"
              />
            </label>
          </div>
        </section>

        <section className="glass-panel rounded-[28px] overflow-hidden">
          <div className="px-6 py-4 border-b border-white/10">
            <h2 className="text-base font-semibold text-[#F4FAF8]">
              Проверка аудиоформатов в текущей среде
            </h2>
            <p className="text-xs text-[#7C978C] mt-0.5">
              Результат <span className="font-mono">HTMLAudioElement.canPlayType()</span> для всех 11 форматов.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-[#6F8B80]">
                  <th className="py-3 px-6 font-medium">Формат</th>
                  <th className="py-3 px-4 font-medium">Тип</th>
                  <th className="py-3 px-4 font-medium">Статус</th>
                  <th className="py-3 px-6 font-medium">Примечание</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {codecs.map((item) => (
                  <tr key={item.format} className="hover:bg-white/3">
                    <td className="py-3 px-6">
                      <div className="font-mono text-xs font-semibold text-[#F4FAF8]">
                        {item.format}
                      </div>
                      <div className="text-[11px] text-[#6F8B80]">{item.label}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#9AB3A9] whitespace-nowrap">
                      {item.category}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {item.status === 'probably' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#9AF5D0]">
                          <CheckCircle2 size={14} />
                          Поддерживается
                        </span>
                      ) : item.status === 'maybe' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs text-amber-200">
                          <AlertCircle size={14} />
                          Частично
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#8AA399]">
                          <XCircle size={14} />
                          Не поддерживается
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-6 text-xs text-[#7C978C]">{item.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="glass-panel rounded-[28px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-xs text-[#7C978C]">
            Клавиатура: <span className="font-mono text-[#9AF5D0]">Пробел</span> пауза/старт ·{' '}
            <span className="font-mono text-[#9AF5D0]">← / →</span> перемотка 5 сек ·{' '}
            <span className="font-mono text-[#9AF5D0]">M</span> звук
          </p>
          <span className="text-xs text-[#607A70]">Emerald Player · Obsidian Glass 0.2.0</span>
        </section>
      </div>
    );
  }
);
SettingsView.displayName = 'SettingsView';
