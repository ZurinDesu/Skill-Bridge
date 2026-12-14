import type { LucideIcon } from 'lucide-react';

interface StatsCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  color: string;
}

/**
 * Shared dashboard metric card.
 * Keep the icon anchored independently from the text so long labels
 * never push it below the value or change the card's height.
 */
export function StatsCard({ label, value, icon: Icon, color }: StatsCardProps) {
  return (
    <div className="relative min-h-[176px] h-full bg-white rounded-2xl p-6 border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
      <div className="min-w-0 pr-14">
        <p className="min-h-10 max-w-full text-sm leading-5 text-slate-500 font-medium break-words">
          {label}
        </p>
        <p className="text-3xl leading-9 font-bold text-slate-800 mt-2 tabular-nums">
          {value}
        </p>
      </div>
      <div
        className={`absolute top-6 right-6 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${color}`}
        aria-hidden="true"
      >
        <Icon className="text-white" size={24} />
      </div>
    </div>
  );
}
