"use client";

import jsQR from "jsqr";
import { useEffect, useRef } from "react";

/**
 * Arka kamerayı açar, kareleri jsQR ile tarar; ilk okunan QR metnini `onResult` ile verir.
 * Kamera izni reddedilirse ya da desteklenmiyorsa `onError` çağrılır.
 */
export function QrScanner({
  onResult,
  onError,
  hint,
}: {
  onResult: (text: string) => void;
  onError: () => void;
  hint: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const done = useRef(false);
  // Geri çağrıları ref'te tut: efekt yalnızca bir kez kurulsun.
  const cb = useRef({ onResult, onError });
  useEffect(() => {
    cb.current = { onResult, onError };
  });

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    function tick() {
      if (stopped || done.current) return;
      const video = videoRef.current;
      if (video && ctx && video.readyState >= video.HAVE_ENOUGH_DATA) {
        // Hız için tarama karesini küçült.
        const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(img.data, img.width, img.height, { inversionAttempts: "attemptBoth" });
        if (code?.data) {
          done.current = true;
          cb.current.onResult(code.data);
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    }

    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (stopped) return;
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
        raf = requestAnimationFrame(tick);
      } catch {
        if (!stopped) cb.current.onError();
      }
    })();

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className="relative overflow-hidden rounded-xl bg-black">
      <video ref={videoRef} playsInline muted className="aspect-square w-full object-cover" />
      <div className="pointer-events-none absolute inset-[18%] rounded-2xl border-2 border-white/80" />
      <p className="absolute inset-x-0 bottom-2 text-center text-xs text-white/90">{hint}</p>
    </div>
  );
}
