export function LogoMark({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="15" fill="hsl(192 91% 56%)" />
      <circle cx="16" cy="16" r="15" fill="none" stroke="hsl(190 90% 85%)" strokeWidth="1.5" />
      <path d="M5 19c3-2.4 5.5-2.4 8 0s5 2.4 7.5 0 5-2.4 7.5 0" fill="none" stroke="hsl(222 60% 10%)" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M11 13.5 16 8l5 5.5" fill="none" stroke="hsl(222 60% 10%)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="23.5" cy="9" r="1.7" fill="#fff" opacity=".85" />
    </svg>
  );
}
