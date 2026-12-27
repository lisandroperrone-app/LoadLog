import React from 'react';
import { ExerciseCategory } from '../types/tracker';

interface IconProps {
  className?: string;
}

function ChestIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M2.5 10.5h19" />
      <rect x="4" y="6.5" width="2.5" height="8" rx="1" />
      <rect x="17.5" y="6.5" width="2.5" height="8" rx="1" />
      <path d="M7.5 14.5c1.5 2.5 3.1 3.5 4.5 3.5s3-1 4.5-3.5" />
    </svg>
  );
}

function BackIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 5.5h16" />
      <path d="M7.5 5.5 10 15.5l2 3 2-3 2.5-10" />
      <path d="M12 5.5v13" />
    </svg>
  );
}

function ShouldersIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="7.5" r="2.75" />
      <path d="M3.5 18c0-4.2 3.2-6.5 8.5-6.5s8.5 2.3 8.5 6.5" />
      <path d="M5.5 13.5 7 18" />
      <path d="M18.5 13.5 17 18" />
    </svg>
  );
}

function LegsIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M8.5 4.5h7l-1 6.5 3.5 3.5-2.5 5" />
      <path d="M8.5 4.5 9.5 11 6 14.5l2.5 5" />
      <path d="M5.5 19.5h4" />
      <path d="M14.5 19.5h4" />
    </svg>
  );
}

function ArmsIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M6.5 18.5h9.2a3.8 3.8 0 0 0 3.8-3.8c0-1.9-1.3-3.4-3-3.7a4.5 4.5 0 0 0-7.4 1.6" />
      <path d="M9.1 12.6 8 7.5a2 2 0 0 1 2-2.4h.5a2 2 0 0 1 2 2l-.3 1.4" />
      <path d="M6.5 18.5c-1.5-2.2-1.8-5.3-1-8.5" />
    </svg>
  );
}

function CoreIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="6" y="4" width="12" height="16" rx="4" />
      <path d="M12 7.5v9" />
      <path d="M8.8 11h6.4" />
      <path d="M9.2 14.5h5.6" />
    </svg>
  );
}

export const CATEGORY_ICON_COMPONENTS: Record<
  ExerciseCategory,
  React.ComponentType<IconProps>
> = {
  Chest: ChestIcon,
  Back: BackIcon,
  Shoulders: ShouldersIcon,
  Legs: LegsIcon,
  Arms: ArmsIcon,
  Core: CoreIcon,
};

export function CategoryIcon({
  category,
  className,
}: {
  category: ExerciseCategory;
  className?: string;
}) {
  const IconComp = CATEGORY_ICON_COMPONENTS[category] ?? ChestIcon;
  return <IconComp className={className} />;
}
