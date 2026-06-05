import { useEffect, useRef, useState } from "react";

export function useFpsMeter() {
  const [fps, setFps] = useState(60);
  const frames = useRef(0);
  const lastTime = useRef(performance.now());

  useEffect(() => {
    let animationFrame = 0;

    const tick = (time: number) => {
      frames.current += 1;
      const elapsed = time - lastTime.current;
      if (elapsed >= 500) {
        setFps(Math.round((frames.current * 1000) / elapsed));
        frames.current = 0;
        lastTime.current = time;
      }
      animationFrame = requestAnimationFrame(tick);
    };

    animationFrame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animationFrame);
  }, []);

  return fps;
}
