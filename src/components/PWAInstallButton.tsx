import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`flex items-center justify-center gap-2 rounded-xl text-white font-semibold transition active:scale-[0.98] ${
          compact ? 'px-3 py-2 text-xs min-h-[38px]' : 'w-full min-h-[46px] text-sm'
        }`}
        style={{ backgroundColor: 'var(--accent)' }}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>ຕິດຕັ້ງແອັບລົງເຄື່ອງ</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200 ${
            compact ? 'px-3 py-2 text-xs min-h-[38px]' : 'w-full min-h-[46px] text-sm'
          }`}
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>ຕິດຕັ້ງໃນ iPhone / iPad</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-xl">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                ວິທີຕິດຕັ້ງແອັບໃນ iOS Safari
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                1. ກົດປຸ່ມ <strong>Share (ແບ່ງປັນ)</strong> ຢູ່ແຖບດ້ານລຸ່ມຂອງ Safari
                <br />
                2. ເລື່ອນລົງແລ້ວກົດ <strong>Add to Home Screen (ເພີ່ມໃສ່ໜ້າຈໍຫຼັກ)</strong>
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full min-h-[44px] rounded-xl font-semibold text-white"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                ຕົກລົງ
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
