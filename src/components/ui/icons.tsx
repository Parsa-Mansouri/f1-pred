const base = {
  viewBox: "0 0 20 20",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

type IconProps = { className?: string };

export const LockIcon = ({ className = "size-4" }: IconProps) => (
  <svg {...base} className={className}>
    <rect x="4" y="9" width="12" height="8" rx="1" />
    <path d="M7 9V6.5a3 3 0 0 1 6 0V9" />
  </svg>
);
export const CheckIcon = ({ className = "size-4" }: IconProps) => (
  <svg {...base} className={className}>
    <path d="m4 10.5 4 4 8-9" />
  </svg>
);
export const CloseIcon = ({ className = "size-5" }: IconProps) => (
  <svg {...base} className={className}>
    <path d="m5 5 10 10M15 5 5 15" />
  </svg>
);
export const BackIcon = ({ className = "size-5" }: IconProps) => (
  <svg {...base} className={className}>
    <path d="m12 4-6 6 6 6" />
  </svg>
);
export const EyeIcon = ({ className = "size-5", off = false }: IconProps & { off?: boolean }) => (
  <svg {...base} className={className}>
    <path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10Z" />
    <circle cx="10" cy="10" r="2.25" />
    {off && <path d="M3 17 17 3" />}
  </svg>
);
