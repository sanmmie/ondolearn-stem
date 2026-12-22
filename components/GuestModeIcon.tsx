'use client';

interface GuestModeIconProps {
  className?: string;
}

const GUEST_MODE_SVG_PATH = "M12 15v2m-6 4h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2H6a2 2 0 0 0-2-2v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6M8.42 8.34l1.42-1.42A12 12 0 0 1 12 2.75a12 12 0 0 1 12 12M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z";

export function GuestModeIcon({ className = 'w-12 h-12 mx-auto mb-4 text-terminal-muted/30' }: { className?: string }) {
  return (
    <svg
      className={`w-12 h-12 mx-auto mb-4 text-terminal-muted/30 ${className}`}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.5}
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d={GUEST_MODE_SVG_PATH}
      />
    </svg>
  );
}