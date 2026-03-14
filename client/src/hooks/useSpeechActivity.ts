import { useEffect, useState } from "react";

export const useSpeechActivity = (stream: MediaStream | null, enabled: boolean): boolean => {
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    if (!stream || !enabled) {
      setIsSpeaking(false);
      return;
    }

    const AudioContextCtor = window.AudioContext;
    if (!AudioContextCtor) {
      return;
    }

    const context = new AudioContextCtor();
    const analyser = context.createAnalyser();
    analyser.fftSize = 512;
    const dataArray = new Uint8Array(analyser.fftSize);

    const source = context.createMediaStreamSource(stream);
    source.connect(analyser);

    let animationFrame = 0;
    const threshold = 18;

    const detect = () => {
      analyser.getByteTimeDomainData(dataArray);
      let sum = 0;

      for (const value of dataArray) {
        const centered = value - 128;
        sum += centered * centered;
      }

      const rms = Math.sqrt(sum / dataArray.length);
      setIsSpeaking(rms > threshold);
      animationFrame = window.requestAnimationFrame(detect);
    };

    animationFrame = window.requestAnimationFrame(detect);

    return () => {
      window.cancelAnimationFrame(animationFrame);
      source.disconnect();
      analyser.disconnect();
      context.close();
    };
  }, [stream, enabled]);

  return isSpeaking;
};
