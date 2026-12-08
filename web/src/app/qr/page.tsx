"use client";
// 택시 안에 붙일 QR 스티커 만들기(시청·택시조합·기사용). 스캔하면 차량번호가 채워진 운행 화면이 열린다.
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { parsePlates } from "@/lib/plate";
import { Wordmark } from "@/components/Brand";

export default function QrPage() {
  const [input, setInput] = useState("부산 32바 1234");
  const [url, setUrl] = useState("");
  const [qr, setQr] = useState("");
  const plate = parsePlates(input)[0];

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("plate");
    if (q) setInput(q);
  }, []);

  useEffect(() => {
    if (!plate) {
      setUrl("");
      setQr("");
      return;
    }
    const u = `${window.location.origin}/ride?plate=${encodeURIComponent(plate)}`;
    setUrl(u);
    QRCode.toDataURL(u, { margin: 1, width: 480, errorCorrectionLevel: "M" }).then(setQr);
  }, [plate]);

  return (
    <main lang="ko" className="mx-auto max-w-md px-5 pb-16 pt-6">
      <div className="no-print space-y-3">
        <h1 className="text-2xl font-extrabold tracking-tight">택시 QR 스티커 만들기</h1>
        <p className="text-sm leading-relaxed text-[var(--muted)]">
          차 안에 붙이면 승객이 스캔만으로 차량번호가 채워진 페어라이드를 엽니다. 시청·택시조합·기사용 화면입니다.
        </p>
        <label htmlFor="qr-plate" className="block text-sm font-bold">차량번호</label>
        <input id="qr-plate" value={input} onChange={(e) => setInput(e.target.value)} autoComplete="off" spellCheck={false} className="field num text-lg" />
        {!plate && <p role="alert" className="text-sm text-[var(--danger-fg)]">택시 차량번호 형식이 아닙니다. 예: 부산 32바 1234</p>}
        <button onClick={() => window.print()} disabled={!plate} className="btn btn-dark w-full">인쇄 / PDF 저장</button>
      </div>

      {plate && qr && (
        <section lang="en" aria-label="QR sticker" className="mt-6 rounded-3xl border-2 border-[var(--line)] bg-white p-6 text-center text-[#12181B] print:mt-0 print:border-[#12181B]">
          <div className="flex justify-center"><Wordmark /></div>
          <p className="mt-3 text-2xl font-extrabold tracking-tight">Taxi fare check</p>
          <p className="mt-1 text-sm">택시 요금 확인 · 扫码核对车费 · 運賃チェック</p>
          <img src={qr} alt={`QR code that opens FairRide with plate ${plate}`} width={240} height={240} className="mx-auto mt-4 h-60 w-60" />
          <p className="num mt-3 text-xl font-bold" translate="no">{plate}</p>
          <p className="mt-2 text-sm">Scan when you get in. No app, no sign-up.</p>
          <p className="mt-1 text-xs text-[#4A5359]">Your GPS stays on your phone.</p>
        </section>
      )}
      {url && <p className="no-print mt-3 break-all text-center font-mono text-xs text-[var(--muted)]">{url}</p>}
    </main>
  );
}
