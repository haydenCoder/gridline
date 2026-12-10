import { useEffect, useState } from "react";

export default function UtcClock() {
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const timestamp = clock.toISOString();
  return <time dateTime={timestamp}>{timestamp.slice(11, 19)} UTC</time>;
}
