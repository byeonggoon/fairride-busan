// Lucide 아이콘 경로(ISC). 장식용은 aria-hidden, 의미가 있으면 옆에 글자를 둔다.
import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement> & { size?: number };
function Base({ size = 18, children, ...rest }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden {...rest}>
      {children}
    </svg>
  );
}

export const Camera = (p: P) => (
  <Base {...p}><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" /><circle cx="12" cy="13" r="3" /></Base>
);
export const Pin = (p: P) => (
  <Base {...p}><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" /></Base>
);
export const Crosshair = (p: P) => (
  <Base {...p}><circle cx="12" cy="12" r="10" /><path d="M22 12h-4M6 12H2M12 6V2M12 22v-4" /></Base>
);
export const ChevronDown = (p: P) => <Base {...p}><path d="m6 9 6 6 6-6" /></Base>;
export const ChevronLeft = (p: P) => <Base {...p}><path d="m15 18-6-6 6-6" /></Base>;
export const Check = (p: P) => <Base {...p}><path d="M20 6 9 17l-5-5" /></Base>;
export const X = (p: P) => <Base {...p}><path d="M18 6 6 18M6 6l12 12" /></Base>;
export const Minus = (p: P) => <Base {...p}><path d="M5 12h14" /></Base>;
export const Lock = (p: P) => (
  <Base {...p}><rect width="18" height="11" x="3" y="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></Base>
);
export const Upload = (p: P) => (
  <Base {...p}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" /></Base>
);
export const External = (p: P) => (
  <Base {...p}><path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /></Base>
);
