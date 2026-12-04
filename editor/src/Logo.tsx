import React from "react";

/** The Silky Studio logo: a silk ribbon bent into an S, with a keyframe diamond on it (same drawing as brand/logo-small.svg). Square, sharp corners. */
export const Logo: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg className="logo" width={size} height={size} viewBox="0 0 256 256" aria-hidden="true">
    <defs>
      <linearGradient id="lg-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#262b4d" /><stop offset="1" stopColor="#0d1020" /></linearGradient>
      <linearGradient id="lg-rib" x1="0.15" y1="0" x2="0.85" y2="1"><stop offset="0" stopColor="#52e0f2" /><stop offset="0.5" stopColor="#6f8dff" /><stop offset="1" stopColor="#b283ff" /></linearGradient>
    </defs>
    <rect width="256" height="256" fill="url(#lg-bg)" />
    <path d="M 200 78 C 164 18, 52 40, 52 104 C 52 172, 204 116, 204 172 C 204 236, 90 232, 48 180" fill="none" stroke="url(#lg-rib)" strokeWidth="42" strokeLinejoin="round" />
    <path d="M 128 98 L 150 123 L 128 148 L 106 123 Z" fill="#fff" stroke="#0d1020" strokeWidth="8" />
  </svg>
);
