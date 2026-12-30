"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/shared/button";
import { Banner } from "@/components/shared/banner";
import { markCameraTested } from "./camera-tested";

/** Shows the camera picture and a microphone level. Nothing is recorded or sent. */
export function CameraCheck({ visitId }: { visitId: string }) {
  const t = useTranslations("owner.room");
  const video = useRef<HTMLVideoElement>(null);
  const meter = useRef<HTMLDivElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    if (!stream || !video.current) return;
    video.current.srcObject = stream;
    const audio = new AudioContext();
    const analyser = audio.createAnalyser();
    audio.createMediaStreamSource(stream).connect(analyser);
    const samples = new Uint8Array(analyser.fftSize);
    let frame = 0;
    const draw = () => {
      analyser.getByteTimeDomainData(samples);
      const loudest = samples.reduce((max, s) => Math.max(max, Math.abs(s - 128)), 0) / 128;
      if (meter.current) meter.current.style.transform = `scaleX(${Math.min(1, loudest * 2)})`;
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      cancelAnimationFrame(frame);
      audio.close();
      stream.getTracks().forEach((track) => track.stop());
    };
  }, [stream]);

  async function start() {
    try {
      setStream(await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: true }));
      setBlocked(false);
      markCameraTested(visitId);
    } catch (cause) {
      console.warn(cause);
      setBlocked(true);
    }
  }

  return (
    <div className="grid gap-3">
      {stream ? (
        <>
          <video ref={video} autoPlay muted playsInline aria-label={t("your_camera")} className="aspect-video w-full -scale-x-100 rounded-lg bg-inverse object-cover" />
          <div className="grid gap-1">
            <p className="text-sm">{t("say_something")}</p>
            <div className="h-2 overflow-hidden rounded-full bg-muted"><div ref={meter} className="h-full origin-left scale-x-0 rounded-full bg-primary" /></div>
          </div>
        </>
      ) : (
        <Button variant="outline" onClick={start}>{t("test_camera")}</Button>
      )}
      {blocked && <Banner tone="danger">{t("camera_blocked")}</Banner>}
    </div>
  );
}
