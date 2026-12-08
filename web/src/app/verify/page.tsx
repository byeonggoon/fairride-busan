"use client";
import { useState } from "react";
import type { EvidencePackage } from "@/lib/evidence";
import { verifyPackage, type VerifyResult } from "@/lib/verify";
import { Result } from "@/components/VerifyView";
import { BackLink } from "@/components/Brand";
import { Upload } from "@/components/Icons";

export default function VerifyPage() {
  const [pkg, setPkg] = useState<EvidencePackage | null>(null);
  const [res, setRes] = useState<VerifyResult | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function onFile(f: File) {
    setErr("");
    setRes(null);
    try {
      const p = JSON.parse(await f.text()) as EvidencePackage;
      setPkg(p);
      setBusy(true);
      setRes(await verifyPackage(p));
    } catch (e) {
      setErr(`파일을 읽지 못했습니다: ${String(e)}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main lang="ko" className="mx-auto max-w-2xl px-5 pb-16 pt-4">
      <BackLink />
      <h1 className="mt-3 text-2xl font-extrabold tracking-tight">증거 검증 <span className="font-normal text-[var(--muted)]">Verify evidence</span></h1>
      <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-[var(--muted)]">
        승객이 제출한 증거 파일(.json)을 올리면, 파일 내용으로 해시 체인을 다시 계산해 Solana에 고정된 값과 대조합니다.
        파일은 이 브라우저 안에서만 처리됩니다.
      </p>
      <label className="mt-5 flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-[var(--line)] bg-[var(--card)] p-7 text-center transition-colors hover:border-[var(--ring)] has-[:focus-visible]:border-[var(--ring)]">
        <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
        <Upload size={22} className="text-[var(--accent-fg)]" />
        <span className="mt-1 font-bold">증거 파일 선택</span>
        <span className="num text-sm text-[var(--muted)]">fairride-xxxx.json</span>
      </label>
      {busy && <p role="status" className="mt-3 text-sm text-[var(--muted)]">체인 기록 조회 중…</p>}
      {err && <p role="alert" className="alert mt-3">{err}</p>}
      {pkg && res && <Result pkg={pkg} res={res} />}
    </main>
  );
}

