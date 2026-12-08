import Link from "next/link";
import { ChevronLeft } from "./Icons";

// 부산 상징마크 4색을 네 칸으로 나눈 작은 표식(공식 로고를 따라 그린 것은 아님)
export function BusanMark({ size = 20 }: { size?: number }) {
  return (
    <span aria-hidden className="inline-grid shrink-0 grid-cols-2 gap-[2px] overflow-hidden rounded-[5px]" style={{ width: size, height: size }}>
      <span className="bg-[var(--busan-sky)]" />
      <span className="bg-[var(--busan-blue)]" />
      <span className="bg-[var(--busan-violet)]" />
      <span className="bg-[var(--busan-magenta)]" />
    </span>
  );
}

export function Wordmark() {
  return (
    <Link href="/" translate="no" className="inline-flex items-center gap-2 rounded-md text-lg font-bold tracking-tight">
      <BusanMark />
      <span>FairRide <span className="font-normal text-[var(--muted)]">Busan</span></span>
    </Link>
  );
}

export function BackLink({ label = "FairRide" }: { label?: string }) {
  return (
    <Link href="/" className="no-print -ml-1 inline-flex min-h-11 items-center gap-1 rounded-md pr-2 text-sm text-[var(--muted)] transition-colors hover:text-[var(--ink)]">
      <ChevronLeft size={16} />
      {label}
    </Link>
  );
}

// 체인 기록을 가리키는 곳에만 쓰는 솔라나 표시
export function SolanaSeal({ children = "Sealed on Solana", className = "" }: { children?: React.ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full bg-[var(--chip)] py-1 pl-1.5 pr-2.5 text-xs font-bold ${className}`}>
      <span aria-hidden className="sol-gradient size-3 rounded-full" />
      {children}
    </span>
  );
}
