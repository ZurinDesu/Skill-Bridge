import { BadgeCheck } from 'lucide-react';

interface VerificationBadgeProps {
  verified: boolean;
  size?: 'sm' | 'md';
}

export function VerificationBadge({ verified, size = 'sm' }: VerificationBadgeProps) {
  if (!verified) return null;

  const sizeClasses =
    size === 'sm' ? 'text-[10px] px-2 py-0.5' : 'text-xs px-2.5 py-1';
  const iconSize = size === 'sm' ? 10 : 12;

  return (
    <span
      className={`inline-flex items-center gap-1 bg-blue-100 text-blue-700 font-semibold rounded-full ${sizeClasses}`}
    >
      <BadgeCheck size={iconSize} />
      Verified
    </span>
  );
}