"use client";
import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { Camera, CameraOff } from "lucide-react";

/** QR field: camera scan where available, typing the sticker code always works. */
export function QrInput({ name = "qr" }: { name?: string }) {
  const [value, setValue] = useState("");
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!scanning) return;
    let stream: MediaStream | null = null, raf = 0, stopped = false;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (stopped || !video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        const tick = () => {
          const v = video.current;
          if (!v || stopped) return;
          if (v.readyState === v.HAVE_ENOUGH_DATA && ctx) {
            canvas.width = v.videoWidth; canvas.height = v.videoHeight;
            ctx.drawImage(v, 0, 0);
            const code = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
            if (code?.data) { setValue(code.data); setScanning(false); navigator.vibrate?.(60); return; }
          }
          raf = requestAnimationFrame(tick);
        };
        tick();
      } catch {
        setError("Kamera ni dosegljiva. Vpišite kodo z nalepke.");
        setScanning(false);
      }
    })();
    return () => { stopped = true; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); };
  }, [scanning]);

  return (
    <div className="stack" style={{ gap: 8 }}>
      {scanning && <div className="scanner"><video ref={video} playsInline muted /></div>}
      <div className="row" style={{ flexWrap: "nowrap" }}>
        <input className="input" name={name} value={value} onChange={(e) => setValue(e.target.value)} placeholder="Koda z nalepke, npr. PLC-425698-L" required autoComplete="off" />
        <button type="button" className="btn" onClick={() => { setError(""); setScanning((s) => !s); }}>
          {scanning ? <><CameraOff size={16} />Ustavi</> : <><Camera size={16} />Skeniraj</>}
        </button>
      </div>
      {error && <p className="small error">{error}</p>}
    </div>
  );
}
