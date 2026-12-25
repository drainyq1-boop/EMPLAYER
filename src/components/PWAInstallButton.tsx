import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = React.memo(({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center gap-1.5 rounded-xl font-medium transition-all active:scale-95 whitespace-nowrap shrink-0 cursor-pointer ${
          compact
            ? 'px-3 py-1.5 text-xs bg-[#20B982] text-[#030A07] hover:bg-[#31CD94]'
            : 'px-4 py-2 text-xs bg-[#20B982] text-[#030A07] hover:bg-[#31CD94]'
        }`}
      >
        <Download size={14} />
        <span>Установить</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-white/8 text-[#9AF5D0] hover:bg-white/14 transition-all active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Smartphone size={14} />
          <span>На экран</span>
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
            <div className="glass-panel w-full max-w-sm rounded-3xl p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-base font-semibold text-[#F4FAF8]">
                  Установка на iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Закрыть"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[#84A095] hover:text-[#F4FAF8] hover:bg-white/10 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
              <p className="text-sm text-[#B7CEC5] leading-relaxed">
                1. Нажмите кнопку <strong>«Поделиться»</strong> в панели Safari.
                <br />
                2. Прокрутите вниз и выберите <strong>«На экран „Домой“»</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full py-2.5 rounded-xl text-xs font-semibold bg-[#20B982] text-[#030A07] hover:bg-[#31CD94] transition-colors cursor-pointer"
              >
                Понятно
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
});

PWAInstallButton.displayName = 'PWAInstallButton';
