"use client";
// 하차 후 판정 카드: 낸 금액 + 정상 범위 띠. 띠 위 택시(정상 ✓ / 확인 필요 ? / 과다 청구 경고등 !)가 낸 금액 위치를 가리킨다.
import type { Verdict } from "@/lib/fare";
import type { Dict } from "@/lib/i18n";
import { won } from "@/lib/store";
import { TaxiMark } from "./TaxiMark";

type Fair = { min: number; max: number };

// 정상 범위 띠 위에 청구 금액 위치를 찍어, 숫자를 읽지 않아도 얼마나 벗어났는지 보이게 한다.
function FareBar({ charged, fair, verdict, t }: { charged: number; fair: Fair; verdict: Verdict; t: Dict }) {
  const top = Math.max(charged, fair.max) * 1.15;
  const pct = (v: number) => `${Math.min(100, (v / top) * 100)}%`;
  return (
    <div aria-hidden className="mt-8">
      <div className="relative h-2.5 rounded-full bg-white/25">
        <div className="absolute inset-y-0 rounded-full bg-white/70" style={{ left: pct(fair.min), width: `calc(${pct(fair.max)} - ${pct(fair.min)})` }} />
        {/* 낸 금액 위치: 바퀴가 띠 위에 닿게 택시를 올린다(판정 배지 ✓ ? ! 포함) */}
        <div className="absolute -bottom-[1px] -translate-x-1/2 drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)]" style={{ left: `clamp(22px, ${pct(charged)}, calc(100% - 22px))` }}>
          <TaxiMark state={verdict} size={50} label="" />
        </div>
      </div>
      <div className="relative mt-1.5 h-4 text-xs opacity-90">
        <span className="absolute whitespace-nowrap" style={{ left: `min(${pct(fair.min)}, calc(100% - 5.5rem))` }}>{t.fairRange}</span>
        {charged > fair.max * 1.4 && <span className="absolute -translate-x-full whitespace-nowrap" style={{ left: `calc(${pct(charged)} + 10px)` }}>{t.youPaid}</span>}
      </div>
    </div>
  );
}

export function VerdictCard({ verdict, charged, fair, t }: { verdict: Verdict; charged: number; fair: Fair; t: Dict }) {
  const ratio = charged / fair.max;
  const tone = verdict === "fair" ? "bg-[var(--ok)]" : verdict === "check" ? "bg-[var(--warn)]" : "bg-[var(--danger)]";
  const title = verdict === "fair" ? t.vFair : verdict === "check" ? t.vCheck : t.vOver;
  return (
    <div role="status" className={`rounded-2xl p-5 text-white ${tone}`}>
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-bold">{title}</p>
          <p className="num mt-0.5 text-[2.1rem] font-extrabold leading-tight tracking-tight">{won(charged)}</p>
        </div>
        {verdict !== "fair" && (
          <p className="num shrink-0 self-start rounded-full bg-white/20 px-2.5 py-1 text-sm font-extrabold">{ratio.toFixed(1)}×</p>
        )}
      </div>
      <p className="mt-3 text-sm leading-relaxed">
        {t.rangeLine} <b className="num">{won(fair.min)} – {won(fair.max)}</b>
        {verdict !== "fair" && <>. {t.timesOver(ratio.toFixed(1))}</>}
      </p>
      <FareBar charged={charged} fair={fair} verdict={verdict} t={t} />
    </div>
  );
}
