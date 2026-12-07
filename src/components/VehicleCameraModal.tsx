import React, { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, RefreshCw, X } from 'lucide-react';

interface VehicleCameraModalProps {
  open: boolean;
  side: 'front' | 'rear';
  plate: string;
  onCapture: (dataUrl: string) => void;
  onClose: () => void;
  onError: (msg: string) => void;
}

const MAX_DIMENSION = 640;
const JPEG_QUALITY = 0.62;

function resizeCanvasToJpeg(
  source: HTMLVideoElement | HTMLImageElement,
  srcWidth: number,
  srcHeight: number
): string {
  const scale = Math.min(1, MAX_DIMENSION / Math.max(srcWidth, srcHeight));
  const targetW = Math.max(1, Math.round(srcWidth * scale));
  const targetH = Math.max(1, Math.round(srcHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas unavailable');
  }
  ctx.drawImage(source, 0, 0, targetW, targetH);
  return canvas.toDataURL('image/jpeg', JPEG_QUALITY);
}

async function compressFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          resolve(resizeCanvasToJpeg(img, img.naturalWidth || img.width, img.naturalHeight || img.height));
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => reject(new Error('ບໍ່ສາມາດອ່ານໄຟລ໌ຮູບພາບໄດ້'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('ບໍ່ສາມາດອ່ານໄຟລ໌ໄດ້'));
    reader.readAsDataURL(file);
  });
}

export const VehicleCameraModal: React.FC<VehicleCameraModalProps> = ({
  open,
  side,
  plate,
  onCapture,
  onClose,
  onError,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraUnavailable, setCameraUnavailable] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  };

  useEffect(() => {
    if (!open) {
      stopStream();
      setCameraUnavailable(null);
      return;
    }

    let cancelled = false;
    const startCamera = async () => {
      setCameraUnavailable(null);
      setCameraReady(false);

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setCameraUnavailable('ບຣາວເຊີນີ້ບໍ່ຮອງຮັບການເປີດກ້ອງໂດຍກົງ — ກະລຸນາໃຊ້ກ້ອງເຄື່ອງ ຫຼື ເລືອກຮູບ');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode,
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
          setCameraReady(true);
        }
      } catch {
        if (!cancelled) {
          setCameraUnavailable(
            'ບໍ່ສາມາດເປີດກ້ອງສົດໄດ້ — ກົດ "ເປີດກ້ອງເຄື່ອງ / ເລືອກຮູບ" ດ້ານລຸ່ມເພື່ອຖ່າຍຮູບແທນ'
          );
        }
      }
    };

    void startCamera();
    return () => {
      cancelled = true;
      stopStream();
    };
  }, [open, facingMode]);

  if (!open) return null;

  const sideLabel = side === 'front' ? 'ດ້ານໜ້າລົດ' : 'ດ້ານຫຼັງລົດ';

  const handleShutter = () => {
    const video = videoRef.current;
    if (!video || !cameraReady || processing) return;
    setProcessing(true);
    try {
      const vw = video.videoWidth || 640;
      const vh = video.videoHeight || 480;
      const dataUrl = resizeCanvasToJpeg(video, vw, vh);
      stopStream();
      onCapture(dataUrl);
    } catch {
      onError('ບໍ່ສາມາດບັນທຶກຮູບຖ່າຍໄດ້');
    } finally {
      setProcessing(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProcessing(true);
    try {
      const dataUrl = await compressFileToDataUrl(file);
      stopStream();
      onCapture(dataUrl);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ບໍ່ສາມາດອ່ານຮູບພາບໄດ້');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/90 flex flex-col justify-between p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`ຖ່າຍຮູບ${sideLabel}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 text-white pt-safe">
        <div className="min-w-0">
          <div className="text-sm font-extrabold truncate">
            ຖ່າຍຮູບ{sideLabel}
          </div>
          <div className="text-xs text-white/75 truncate">
            ປ້າຍທະບຽນ {plate} · ບັນທຶກເປັນຫຼັກຖານ
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            stopStream();
            onClose();
          }}
          aria-label="ປິດກ້ອງ"
          className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Camera Viewfinder */}
      <div className="relative flex-1 my-4 rounded-2xl overflow-hidden bg-slate-950 border border-white/15 flex items-center justify-center">
        {cameraUnavailable ? (
          <div className="p-6 text-center space-y-3 max-w-xs">
            <Camera className="w-10 h-10 text-white/60 mx-auto" />
            <p className="text-xs text-white/85 leading-relaxed">{cameraUnavailable}</p>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="w-full h-full object-cover"
            />
            {!cameraReady && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-xs text-white/80">
                ກຳລັງເປີດກ້ອງ...
              </div>
            )}
            <div className="pointer-events-none absolute inset-4 rounded-xl border-2 border-dashed border-white/40" />
            <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/60 text-white text-[11px] font-bold">
              {sideLabel}
            </div>
          </>
        )}
      </div>

      {/* Hidden native camera / gallery input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => void handleFileChange(e)}
        className="hidden"
        aria-label="ເປີດກ້ອງເຄື່ອງ ຫຼື ເລືອກຮູບ"
      />

      {/* Controls */}
      <div className="space-y-2.5 pb-safe">
        {cameraReady && !cameraUnavailable && (
          <div className="flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={() =>
                setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))
              }
              aria-label="ສະຫຼັບກ້ອງໜ້າ/ຫຼັງ"
              className="min-h-[46px] px-4 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <RefreshCw className="w-4 h-4" />
              <span>ສະຫຼັບກ້ອງ</span>
            </button>

            <button
              type="button"
              disabled={processing}
              onClick={handleShutter}
              className="min-h-[52px] px-7 rounded-2xl text-white font-bold text-sm flex items-center gap-2 shadow-lg active:scale-95 transition disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Camera className="w-5 h-5" />
              <span>{processing ? 'ກຳລັງບັນທຶກ...' : 'ຖ່າຍຮູບ'}</span>
            </button>
          </div>
        )}

        <button
          type="button"
          disabled={processing}
          onClick={() => fileInputRef.current?.click()}
          className="w-full min-h-[44px] rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold flex items-center justify-center gap-2"
        >
          <ImagePlus className="w-4 h-4" />
          <span>ເປີດກ້ອງເຄື່ອງ / ເລືອກຮູບຈາກຄັງ</span>
        </button>
      </div>
    </div>
  );
};
