import * as React from "react";
const SvgDeltaosCore = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={256} height={256} {...props}>
    <defs>
      <linearGradient
        id="deltaos-core_svg__c"
        x1="0%"
        x2="0%"
        y1="0%"
        y2="100%"
      >
        <stop offset="0%" stopColor="#3b82f6" />
        <stop offset="55%" stopColor="#1d4ed8" />
        <stop offset="100%" stopColor="#1e3a8a" />
      </linearGradient>
      <linearGradient
        id="deltaos-core_svg__d"
        x1="0%"
        x2="0%"
        y1="0%"
        y2="100%"
      >
        <stop offset="0%" stopColor="#fff" stopOpacity={0.35} />
        <stop offset="45%" stopColor="#fff" stopOpacity={0.02} />
        <stop offset="50%" stopColor="#fff" stopOpacity={0} />
        <stop offset="100%" stopOpacity={0.28} />
      </linearGradient>
      <radialGradient id="deltaos-core_svg__a" cx="50%" cy="42%" r="75%">
        <stop offset="55%" stopColor="#0b1230" stopOpacity={0} />
        <stop offset="100%" stopColor="#020617" stopOpacity={0.9} />
      </radialGradient>
      <filter
        id="deltaos-core_svg__b"
        width="200%"
        height="200%"
        x="-50%"
        y="-50%"
      >
        <feGaussianBlur result="blur" stdDeviation={6} />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
    <path fill="#020617" d="M0 0h256v256H0z" />
    <path fill="url(#deltaos-core_svg__a)" d="M0 0h256v256H0z" />
    <path
      stroke="#1e293b"
      d="M0 64h256M0 128h256M0 192h256M64 0v256M128 0v256M192 0v256"
      opacity={0.5}
    />
    <g filter="url(#deltaos-core_svg__b)">
      <path
        fill="url(#deltaos-core_svg__c)"
        stroke="#93c5fd"
        strokeWidth={1.5}
        d="m128 34 86 50v88l-86 50-86-50V84z"
      />
      <path fill="#fff" d="m128 34 86 50-86-14-86 14z" opacity={0.18} />
      <path
        fill="url(#deltaos-core_svg__d)"
        d="m128 34 86 50v88l-86 50-86-50V84z"
      />
    </g>
    <g stroke="#e0f2fe" strokeWidth={5}>
      <path fill="none" strokeLinejoin="round" d="m128 84 38 80H90z" />
      <path strokeLinecap="round" d="M98 144h60" />
    </g>
    <circle cx={26} cy={26} r={4} fill="#ef4444" opacity={0.85} />
    <circle cx={42} cy={26} r={4} fill="#f59e0b" opacity={0.85} />
    <circle cx={58} cy={26} r={4} fill="#22c55e" opacity={0.85} />
  </svg>
);
export default SvgDeltaosCore;
