"use client";
import dynamic from "next/dynamic";
import type { EvidencePackage } from "@/lib/evidence";
import type { VerifyResult } from "@/lib/verify";
import { won } from "@/lib/store";
import { SolanaSeal } from "@/components/Brand";
import { Check, Minus, X } from "@/components/Icons";

const RideMap = dynamic(() => import("@/components/RideMap"), { ssr: false });

function Row({ ok, label, detail }: { ok: boolean | null; label: string; detail: string }) {
  const Icon = ok === null ? Minus : ok ? Check : X;
  const tone = ok === null ? "bg-[var(--chip)] text-[var(--muted)]" : ok ? "bg-[var(--ok-soft)] text-[var(--ok-fg)]" : "bg-[var(--danger-soft)] text-[var(--danger-fg)]";
  const word = ok === null ? "해당 없음" : ok ? "일치" : "불일치";
  return (
    <li className="flex gap-3 py-3">
      <span className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full ${tone}`}>
        <Icon size={14} strokeWidth={3} />
        <span className="sr-only">{word}</span>
      </span>
      <span>
        <b>{label}</b>
        <span className="mt-0.5 block text-sm text-[var(--muted)]">{detail}</span>
      </span>
    </li>
  );
}

export function Result({ pkg, res }: { pkg: EvidencePackage; res: VerifyResult }) {
  const fmt = (s: number) => new Date(s * 1000).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
  return (
    <section className="mt-5 space-y-4">
      <div role="status" className={`reveal rounded-2xl p-5 text-white ${res.ok ? "bg-[var(--ok)]" : "bg-[var(--danger)]"}`}>
        <p className="inline-flex items-center gap-1.5 text-sm font-bold">{res.ok ? <Check size={16} strokeWidth={3} /> : <X size={16} strokeWidth={3} />}{res.ok ? "위·변조 없음" : "불일치 발견"}</p>
        <p className="mt-1 text-xl font-bold leading-snug">
          {res.ok ? `체인 기록 ${res.onchain?.checkpoints}건과 증거 파일이 일치합니다` : "체인 기록과 증거 파일이 다릅니다"}
        </p>
      </div>
      <div className="panel px-4 pt-3">
        <SolanaSeal>Solana 기록과 대조</SolanaSeal>
      <ul className="divide-y divide-[var(--line)]">
        <Row ok={res.chainMatch} label="경로 해시 체인" detail="승차 정보 + 1분 단위 GPS 구간 → 온체인 chain 값" />
        <Row ok={res.countMatch} label="체크포인트 개수" detail={`파일 ${pkg.chunks.length}구간 / 체인 ${res.onchain?.checkpoints ?? "-"}구간`} />
        <Row ok={res.packageMatch} label="신고 패키지 봉인" detail={res.packageMatch === null ? "신고 전 운행" : "신고 시점에 고정한 패키지 해시"} />
        <Row ok={res.onchain ? res.onchain.charged === pkg.charged : false} label="청구 금액" detail={`파일 ${won(pkg.charged)} / 체인 ${res.onchain ? won(res.onchain.charged) : "-"}`} />
      </ul>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="panel p-4 text-sm leading-relaxed">
          <p className="font-bold">조사에 쓸 색인</p>
          <p className="mt-2">차량번호 <b className="num text-base">{pkg.start.plate}</b></p>
          {res.onchain && (
            <>
              <p>승차(체인 시각): {fmt(res.onchain.startTs)}</p>
              <p>하차(체인 시각): {fmt(res.onchain.endTs)}</p>
            </>
          )}
          <p className="mt-2 text-[13px] text-[var(--muted)]">택시운송정보관리시스템에서 이 시각·차량번호로 미터 기록을 조회해 대조하십시오.</p>
        </div>
        <div className="panel p-4 text-sm leading-relaxed">
          <p className="font-bold">요금 재계산 (부산시 고시 제2023-183호)</p>
          <p className="mt-2">실주행 {(res.recomputed.distanceM / 1000).toFixed(2)}km · {Math.round(res.recomputed.durationS / 60)}분</p>
          <p>정상 범위 <b className="num">{won(res.recomputed.min)} – {won(res.recomputed.max)}</b></p>
          <p>청구 {won(pkg.charged)} → <b className={res.recomputed.verdict === "overcharge" ? "text-[var(--danger-fg)]" : res.recomputed.verdict === "fair" ? "text-[var(--ok-fg)]" : ""}>{res.recomputed.verdict === "overcharge" ? "과다 청구" : res.recomputed.verdict === "check" ? "확인 필요" : "정상"}</b></p>
          {pkg.memo && <p className="mt-2 rounded-lg bg-[var(--chip)] p-2.5 text-[13px]">승객 진술: {pkg.memo}</p>}
        </div>
      </div>
      <RideMap track={pkg.chunks.flat()} dest={pkg.start.dropoff} height={300} />
    </section>
  );
}
