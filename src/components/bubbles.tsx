// Decorative bubbles rising behind every page. Positions are fixed so server and client match.
export function Bubbles() {
  return (
    <div className="bubbles" aria-hidden="true">
      {Array.from({ length: 14 }, (_, i) => {
        const size = 8 + ((i * 37) % 34);
        return (
          <span
            key={i}
            style={{
              left: `${(i * 71) % 100}%`,
              width: size,
              height: size,
              animationDuration: `${14 + ((i * 7) % 16)}s`,
              animationDelay: `-${(i * 3.3) % 18}s`,
            }}
          />
        );
      })}
    </div>
  );
}

/** Pop a ring of small bubbles at a screen point (used for rewards and taps). */
export function burstAt(x: number, y: number, count = 14) {
  if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (let i = 0; i < count; i++) {
    const el = document.createElement("span");
    el.className = "burst";
    const angle = Math.random() * Math.PI * 2;
    const dist = 50 + Math.random() * 90;
    const size = 8 + Math.random() * 14;
    el.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px;--dx:${Math.cos(angle) * dist}px;--dy:${Math.sin(angle) * dist - 60}px`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 950);
  }
}
