'use client';

import Image from 'next/image';

interface LogoProps {
  className?: string;
  size?: number;
}

export function Logo({ className = '', size = 28 }: LogoProps) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <Image
        src="/ondolearn-mark.svg"
        alt="OndoLearn"
        width={size}
        height={size}
        className="rounded-lg"
      />
      <span className="text-sm font-semibold text-terminal-accent">OndoLearn</span>
    </div>
  );
}