import React from 'react';

interface SrgoLogoProps {
  size?: 'sm' | 'md' | 'lg';
}

export const SrgoLogo: React.FC<SrgoLogoProps> = ({ size = 'md' }) => {
  const sizeClass =
    size === 'lg'
      ? 'text-4xl md:text-5xl tracking-[-0.04em]'
      : size === 'sm'
      ? 'text-lg tracking-[-0.03em]'
      : 'text-2xl tracking-[-0.035em]';

  return (
    <span
      className={`font-display font-extrabold inline-flex items-baseline select-none whitespace-nowrap shrink-0 ${sizeClass}`}
      aria-label="SRGO"
    >
      <span className="text-zinc-900 dark:text-zinc-50">SR</span>
      <span style={{ color: 'var(--accent)' }}>GO</span>
    </span>
  );
};
