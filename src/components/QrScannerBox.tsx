import React, { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, Flashlight, FlashlightOff, QrCode, Search, X } from 'lucide-react';

interface QrScannerBoxProps {
  onScanCode: (code: string) => void;
  onToast: (msg: string) => void;
}

export const QrScannerBox: React.FC<QrScannerBoxProps> = ({ onScanCode, onToast }) => {
  const readerId = useId().replace(/:/g, '_');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const onScanRef = useRef(onScanCode);
  onScanRef.current = onScanCode;

  const stopCamera = async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    setTorchOn(false);
    setTorchSupported(false);
    if (instance) {
      try {
        if (instance.isScanning) {
          await instance.stop();
        }
        await instance.clear();
      } catch {
        // Ignore cleanup race errors
      }
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    if (!cameraOpen) return;

    let cancelled = false;
    const start = async () => {
      setCameraError(null);
      try {
        const qr = new Html5Qrcode(readerId);
        scannerRef.current = qr;
        await qr.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 210, height: 210 } },
          (decodedText) => {
            if (cancelled) return;
            onScanRef.current(decodedText.trim());
            void stopCamera();
          },
          () => {
            // Ignore per-frame decode misses
          }
        );

        if (cancelled) {
          await stopCamera();
          return;
        }

        // Inspect active video track for torch capability
        const container = document.getElementById(readerId);
        const video = container?.querySelector('video');
        const stream = video?.srcObject as MediaStream | null;
        const track = stream?.getVideoTracks?.()[0];
        if (track && typeof track.getCapabilities === 'function') {
          const caps = track.getCapabilities() as MediaTrackCapabilities & { torch?: boolean };
          if (caps.torch) {
            setTorchSupported(true);
          }
        }
      } catch {
        if (!cancelled) {
          setCameraError('ບໍ່ສາມາດເປີດກ້ອງສະແກນ QR ໄດ້ — ກະລຸນາໃຊ້ຊ່ອງປ້ອນລະຫັດດ້ານລຸ່ມ');
          setCameraOpen(false);
        }
      }
    };

    void start();
    return () => {
      cancelled = true;
      void stopCamera();
    };
  }, [cameraOpen, readerId]);

  const toggleTorch = async () => {
    const container = document.getElementById(readerId);
    const video = container?.querySelector('video');
    const stream = video?.srcObject as MediaStream | null;
    const track = stream?.getVideoTracks?.()[0];
    if (!track) return;

    try {
      const next = !torchOn;
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      onToast('ອຸປະກອນບໍ່ຮອງຮັບການເປີດໄຟແຟລັດ');
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    onScanCode(manualCode.trim());
    setManualCode('');
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 shadow-xs space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-soft-text)' }}
          >
            <QrCode className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              ສະແກນ QR ປີ້ລົດ
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
              ສະແກນຫຼືພິມເລກທີປີ້ / ປ້າຍທະບຽນ
            </div>
          </div>
        </div>

        {!cameraOpen ? (
          <button
            type="button"
            onClick={() => setCameraOpen(true)}
            className="min-h-[40px] px-3.5 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5 shrink-0 transition active:scale-95"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Camera className="w-4 h-4" />
            <span>ເປີດກ້ອງ</span>
          </button>
        ) : (
          <div className="flex items-center gap-1.5 shrink-0">
            {torchSupported && (
              <button
                type="button"
                onClick={toggleTorch}
                className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center border ${
                  torchOn
                    ? 'bg-amber-400 text-slate-950 border-amber-500'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
                aria-label="ເປີດ/ປິດໄຟແຟລັດ"
              >
                {torchOn ? <Flashlight className="w-4 h-4" /> : <FlashlightOff className="w-4 h-4" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => void stopCamera()}
              className="min-h-[40px] px-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-1"
            >
              <X className="w-4 h-4" />
              <span>ປິດ</span>
            </button>
          </div>
        )}
      </div>

      {cameraOpen && (
        <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-950">
          <div id={readerId} className="w-full min-h-[220px]" />
        </div>
      )}

      {cameraError && (
        <div className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 rounded-xl px-3 py-2">
          {cameraError}
        </div>
      )}

      {/* Manual search / fallback input */}
      <form onSubmit={handleManualSubmit} className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder="ປ້ອນເລກທີປີ້ ຫຼື ປ້າຍທະບຽນ..."
            className="w-full min-h-[42px] pl-9 pr-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
          />
        </div>
        <button
          type="submit"
          disabled={!manualCode.trim()}
          className="min-h-[42px] px-4 rounded-xl text-sm font-semibold bg-slate-900 dark:bg-slate-700 text-white disabled:opacity-40 transition"
        >
          ຄົ້ນຫາ
        </button>
      </form>
    </div>
  );
};
