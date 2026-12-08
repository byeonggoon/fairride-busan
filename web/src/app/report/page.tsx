"use client";
import Link from "next/link";
import QRCode from "qrcode";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { getRide, downloadJson, won, type SavedRide } from "@/lib/store";
import { verifyPackage, type VerifyResult } from "@/lib/verify";
import { explorerAddr, getConfig, type ChainConfig } from "@/lib/chain";
import { BusanMark, SolanaSeal } from "@/components/Brand";
import { proofGrade, PROOF_KO } from "@/lib/proof";

export default function ReportPage() {
  return (
    <Suspense>
      <Report />
    </Suspense>
  );
}

function Report() {
  const ride = useSearchParams().get("ride") ?? "";
  const [saved, setSaved] = useState<SavedRide | null>(null);
  const [res, setRes] = useState<VerifyResult | null>(null);
  const [cfg, setCfg] = useState<ChainConfig | null>(null);
  const [qr, setQr] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const s = getRide(ride);
    setLoaded(true);
    if (!s) return;
    setSaved(s);
    verifyPackage(s.pkg).then(setRes).catch(() => {});
    getConfig().then((c) => {
      setCfg(c);
      QRCode.toDataURL(explorerAddr(ride, c.cluster, c.rpc), { margin: 1, width: 160 }).then(setQr);
    });
  }, [ride]);

  if (!loaded) return null;
  if (!saved) {
    return (
      <main lang="ko" className="mx-auto max-w-2xl p-6">
        <p>이 기기에 저장된 운행 기록이 없습니다. 운행을 마친 같은 기기에서 열어 주세요.</p>
        <Link href="/ride" className="btn btn-primary mt-4">운행 화면으로</Link>
      </main>
    );
  }
  const p = saved.pkg;
  const fmt = (s: number) => new Date(s * 1000).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
  const fmtMs = (s: number) => new Date(s).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });

  return (
    <main lang="ko" className="mx-auto max-w-2xl bg-[var(--card)] p-6 text-[15px] leading-relaxed print:max-w-none">
      <div className="no-print mb-6 flex flex-wrap gap-2">
        <button onClick={() => window.print()} className="btn btn-dark text-sm">인쇄 / PDF 저장</button>
        <button onClick={() => downloadJson(`fairride-${ride.slice(0, 8)}.json`, p)} className="btn btn-ghost text-sm">증거 파일(.json)</button>
      </div>
      <div className="flex items-center gap-2.5">
        <BusanMark size={22} />
        <h1 className="text-2xl font-extrabold tracking-tight">택시 부당요금 신고 증거 자료</h1>
      </div>
      {p.mode === "demo" && <p className="my-2 rounded-lg bg-amber-100 p-2.5 text-[13px] text-amber-900">데모 재생 기록입니다. GPS 시각은 녹화 경로 기준(실주행 시간), 체인 시각은 실제 기록 시각이라 서로 다릅니다.</p>}
      <p className="text-sm text-[var(--muted)]">외국인 관광객 제출용 · FairRide Busan 자동 생성 · 처분 판단은 담당 기관이 합니다</p>

      <table className="mt-5 w-full border-collapse text-sm">
        <tbody>
          <Tr k="차량번호 (승객 기록)" v={p.start.plate} />
          <Tr k="승차 시각 (체인 고정)" v={res?.onchain ? fmt(res.onchain.startTs) : fmtMs(p.start.startedAt)} />
          <Tr k="하차 시각 (체인 고정)" v={res?.onchain ? fmt(res.onchain.endTs) : "-"} />
          <Tr k="목적지" v={p.start.dropoff.label} />
          <Tr k="청구 금액" v={won(p.charged)} />
          <Tr k="금액 증빙" v={PROOF_KO[proofGrade(p.receiptHash, saved.paidVia)]} />
          <Tr k="정상 요금 범위 (실주행 재계산)" v={res ? `${won(res.recomputed.min)} – ${won(res.recomputed.max)}` : `${won(p.fairMin)} – ${won(p.fairMax)}`} />
          <Tr k="실주행 거리·시간" v={res ? `${(res.recomputed.distanceM / 1000).toFixed(2)}km · ${Math.round(res.recomputed.durationS / 60)}분` : "-"} />
          <Tr k="판정" v={res ? (res.recomputed.verdict === "overcharge" ? "과다 청구 의심 (정상 상한의 150% 초과)" : res.recomputed.verdict === "check" ? "확인 필요" : "정상") : "-"} />
          {p.memo && <Tr k="승객 진술" v={p.memo} />}
        </tbody>
      </table>

      <h2 className="mt-6 font-bold">조사 요청</h2>
      <p className="text-sm">
        위 <b>승차 시각과 차량번호</b>로 택시운송정보관리시스템의 해당 운행 기록(경로·미터 요금·결제 내역)을 조회해 주십시오.
        부산시는 영수증이 없어도 이 정보로 확인 후 행정처분이 가능하다고 밝힌 바 있습니다(2025 시의회 행정사무감사 답변).
      </p>

      <h2 className="mt-6 flex items-center gap-2 font-bold">위·변조 검증 <SolanaSeal>Solana</SolanaSeal></h2>
      <div className="flex gap-4">
        {qr && <img src={qr} alt="Solana 운행 기록 QR" width={128} height={128} className="h-32 w-32" />}
        <div className="text-xs">
          <p>운행 기록 계정: <span className="break-all font-mono">{ride}</span></p>
          <p>체크포인트 {res?.onchain?.checkpoints ?? p.chunks.length}건 · 상태 {res?.onchain?.status ?? "-"}</p>
          <p className="mt-1">검증 결과: <b>{res ? (res.ok ? "증거 파일과 체인 기록 일치" : "불일치") : "확인 중"}</b></p>
          <p className="mt-1 text-[var(--muted)]">
            증거 파일(.json)을 {typeof window !== "undefined" ? window.location.origin : ""}/verify 에 올리면 누구나 같은 검증을 다시 할 수 있습니다.
            체인에는 좌표·차량번호가 아닌 솔트 해시만 기록되어 있습니다. {cfg?.cluster === "localnet" ? "(로컬 데모 체인)" : ""}
          </p>
        </div>
      </div>
    </main>
  );
}

function Tr({ k, v }: { k: string; v: string }) {
  return (
    <tr className="border-b border-[var(--line)]">
      <th className="w-48 py-2.5 pr-3 text-left align-top font-normal text-[var(--muted)]">{k}</th>
      <td className="num py-2.5 font-semibold">{v}</td>
    </tr>
  );
}
