import React from 'react';

/**
 * Toxicus Badge Component (Dark Vintage Lab)
 * Types: 'toxic', 'verdigris', 'amber', 'danger', 'muted'
 */
export default function ToxicusBadge({ children, variant = 'toxic', className = '' }) {
  const getStyles = () => {
    switch (variant) {
      case 'verdigris':
        return 'bg-[#1A2F30] border-[#4B7D7E] text-[#7EC2C4]';
      case 'amber':
        return 'bg-[#382313] border-[#C66B27] text-[#F0A162]';
      case 'danger':
        return 'bg-[#381614] border-[#B84335] text-[#F28D80]';
      case 'muted':
        return 'bg-[#25291E] border-[#2E3326] text-[#787D6B]';
      case 'toxic':
      default:
        return 'bg-[#2E3A14] border-[#7FA028] text-[#C2E26E]';
    }
  };

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-mono font-bold tracking-wider uppercase select-none ${getStyles()} ${className}`}
    >
      {children}
    </span>
  );
}
