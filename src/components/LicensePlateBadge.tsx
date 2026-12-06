import React from 'react';

interface LicensePlateBadgeProps {
  plate: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Lao-style yellow license plate badge with dark border (e.g. "ລພ 6222").
 */
export const LicensePlateBadge: React.FC<LicensePlateBadgeProps> = ({
  plate,
  size = 'md',
  className = '',
}) => {
  const sizeClasses = {
    sm: 'px-2 py-0.5 text-xs rounded-md border-[1.5px]',
    md: 'px-2.5 py-1 text-sm rounded-lg border-2',
    lg: 'px-4 py-1.5 text-lg rounded-xl border-2',
  }[size];

  return (
    <span
      className={`inline-flex items-center justify-center bg-[#FACC15] text-slate-950 border-slate-900 font-bold tracking-wide shadow-[0_1px_0_rgba(15,23,42,0.25)] whitespace-nowrap shrink-0 ${sizeClasses} ${className}`}
    >
      {plate}
    </span>
  );
};
