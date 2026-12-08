"use client";
import { useCallback, useEffect, useState } from "react";
import { fetchDisputed } from "@/lib/chain";
import type { EvidencePackage } from "@/lib/evidence";
import { verifyPackage, type VerifyResult } from "@/lib/verify";
import { getRide, won } from "@/lib/store";
import { Result } from "@/components/VerifyView";
import { BackLink, BusanMark } from "@/components/Brand";
import { Upload } from "@/components/Icons";

type Item = Awaited<ReturnType<typeof fetchDisputed>>[number];
const STATUS: Record<string, string> = { disputed: "접수", upheld: "처분(인정)", dismissed: "불문" };

export default function CityPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [sel, setSel] = useState<string>("");
  const [pkg, setPkg] = useState<EvidencePackage | null>(null);
  const [res, setRes] = useState<VerifyResult | null>(null);
  const [msg, setMsg] = useState("");

  const load = useCallback(() => fetchDisputed().then((x) => setItems(x.sort((a, b) => Number(b.account.endTs) - Number(a.account.endTs)))).catch((e) => setMsg(String(e))), []);
  useEffect(() => {
    load();
  }, [load]);

  async function open(addr: string) {
    setSel(addr);
    setRes(null);
    setMsg("");
    // 데모: 같은 브라우저에 승객 기록이 있으면 바로 연다. 실제로는 승객이 제출한 파일을 올린다.
    const local = getRide(addr)?.pkg ?? null;
    setPkg(local);
    if (local) setRes(await verifyPackage(local));
  }
  async function upload(f: File) {
    const p = JSON.parse(await f.text()) as EvidencePackage;
    setPkg(p);
    setRes(await verifyPackage(p));
  }
  async function resolve(upheld: boolean) {
    setMsg("판정 기록 중…");
    const r = await fetch("/api/resolve", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ride: sel, upheld }) });
    const j = await r.json();
    setMsg(r.ok ? "판정이 체인에 기록되었습니다." : j.error);
    load();
  }

  const fmt = (s: number) => new Date(s * 1000).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
  const current = items.find((i) => i.publicKey.toBase58() === sel);

  return (
    <main lang="ko" className="mx-auto max-w-5xl px-5 pb-16 pt-4">
      <BackLink />
      <div className="mt-3 flex items-center gap-2.5">
        <BusanMark size={24} />
        <h1 className="text-2xl font-extrabold tracking-tight">택시 부당요금 신고 <span className="font-normal text-[var(--muted)]">담당자 화면</span></h1>
      </div>
      <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-[var(--muted)]">승객이 봉인한 신고 목록입니다. 증거 파일을 대조한 뒤 택시운송정보관리시스템 기록과 비교해 판정하십시오.</p>
      <div className="mt-6 grid gap-5 md:grid-cols-[320px_1fr]">
        <ul className="space-y-2" aria-label="신고 목록">
          {items.length === 0 && <li className="panel p-4 text-sm text-[var(--muted)]">접수된 신고가 없습니다. 승객이 신고를 봉인하면 여기에 나타납니다.</li>}
          {items.map((i) => {
            const a = i.account;
            const addr = i.publicKey.toBase58();
            const st = Object.keys(a.status)[0];
            return (
              <li key={addr}>
                <button onClick={() => open(addr)} aria-current={sel === addr ? "true" : undefined}
                  className={`w-full cursor-pointer rounded-2xl p-3.5 text-left text-sm transition-[background-color,box-shadow] duration-150 ${sel === addr ? "bg-[var(--card)] shadow-[inset_0_0_0_2px_var(--busan-blue)]" : "bg-[var(--card)] shadow-[inset_0_0_0_1px_var(--line)] hover:bg-[var(--chip)]"}`}>
                  <div className="flex items-center justify-between gap-2">
                    <b className="num text-base">{won(a.charged)}</b>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${st === "upheld" ? "bg-[var(--danger-soft)] text-[var(--danger-fg)]" : st === "dismissed" ? "bg-[var(--chip)] text-[var(--muted)]" : "bg-[var(--chip)] text-[var(--accent-fg)]"}`}>{STATUS[st] ?? st}</span>
                  </div>
                  <p className="num mt-1 text-[13px] text-[var(--muted)]">정상 상한 {won(a.fairMax)}의 <b className="text-[var(--danger-fg)]">{(a.charged / Math.max(1, a.fairMax)).toFixed(1)}배</b></p>
                  <p className="num text-[13px] text-[var(--muted)]">{fmt(Number(a.startTs))}</p>
                </button>
              </li>
            );
          })}
        </ul>
        <div>
          {!sel && <p className="panel p-6 text-sm text-[var(--muted)]">목록에서 신고를 고르면 증거 대조 결과가 여기에 나옵니다.</p>}
          {sel && !pkg && (
            <label className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-[var(--line)] bg-[var(--card)] p-7 text-center text-sm transition-colors hover:border-[var(--ring)] has-[:focus-visible]:border-[var(--ring)]">
              <input type="file" accept=".json" className="sr-only" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
              <Upload size={22} className="text-[var(--accent-fg)]" />
              <span className="mt-1 font-bold">승객이 제출한 증거 파일(.json)을 올리세요</span>
            </label>
          )}
          {pkg && res && <Result pkg={pkg} res={res} />}
          {current && Object.keys(current.account.status)[0] === "disputed" && pkg && res?.ok && (
            <div className="mt-4 flex gap-2">
              <button onClick={() => resolve(true)} className="btn btn-danger flex-1">처분 (부당요금 인정)</button>
              <button onClick={() => resolve(false)} className="btn btn-ghost flex-1">불문</button>
            </div>
          )}
          {msg && <p role="status" className="mt-3 text-sm">{msg}</p>}
        </div>
      </div>
    </main>
  );
}
