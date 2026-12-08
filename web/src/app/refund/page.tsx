"use client";
// 영문 환불 요청서: 앱 고객센터·카드사에 붙여 넣거나 PDF로 첨부한다. 환불을 약속하지 않는다.
import Link from "next/link";
import QRCode from "qrcode";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { getRide, won, type SavedRide } from "@/lib/store";
import { verifyPackage, type VerifyResult } from "@/lib/verify";
import { explorerAddr, getConfig } from "@/lib/chain";
import { overchargeAmount, refundText, PAY_LABEL_EN, type RefundFacts } from "@/lib/refund";
import { SolanaSeal, Wordmark } from "@/components/Brand";

export default function RefundPage() {
  return (
    <Suspense>
      <Refund />
    </Suspense>
  );
}

const kst = (ms: number) =>
  `${new Date(ms).toLocaleString("en-GB", { timeZone: "Asia/Seoul", year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })} KST`;

function Refund() {
  const ride = useSearchParams().get("ride") ?? "";
  const [saved, setSaved] = useState<SavedRide | null>(null);
  const [res, setRes] = useState<VerifyResult | null>(null);
  const [qr, setQr] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const s = getRide(ride);
    setLoaded(true);
    if (!s) return;
    setSaved(s);
    verifyPackage(s.pkg).then(setRes).catch(() => {});
    getConfig().then((c) => QRCode.toDataURL(explorerAddr(ride, c.cluster, c.rpc), { margin: 1, width: 160 }).then(setQr));
  }, [ride]);

  if (!loaded) return null;
  if (!saved) {
    return (
      <main lang="en" className="mx-auto max-w-2xl p-6">
        <p>No ride is saved on this device. Open this page on the phone you used for the ride.</p>
        <Link href="/ride" className="btn btn-primary mt-4">Go to ride</Link>
      </main>
    );
  }

  const p = saved.pkg;
  const fairMin = res?.recomputed.min ?? p.fairMin;
  const fairMax = res?.recomputed.max ?? p.fairMax;
  const facts: RefundFacts = {
    plate: p.start.plate,
    pickupAt: res?.onchain ? kst(res.onchain.startTs * 1000) : kst(p.start.startedAt),
    dropoffAt: res?.onchain ? kst(res.onchain.endTs * 1000) : "-",
    destination: p.start.dropoff.label,
    charged: p.charged,
    fairMin,
    fairMax,
    distanceKm: res ? res.recomputed.distanceM / 1000 : undefined,
    minutes: res ? Math.round(res.recomputed.durationS / 60) : undefined,
    paidVia: saved.paidVia,
    memo: p.memo,
    rideAccount: ride,
    verifyUrl: `${window.location.origin}/verify`,
  };
  const text = refundText(facts);
  const over = overchargeAmount(p.charged, fairMax);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  return (
    <main lang="en" className="mx-auto max-w-2xl bg-[var(--card)] p-6 text-[15px] leading-relaxed print:max-w-none">
      <div className="no-print mb-6 flex flex-wrap gap-2">
        <button onClick={copy} className="btn btn-primary text-sm">{copied ? "Copied" : "Copy text"}</button>
        <button onClick={() => window.print()} className="btn btn-dark text-sm">Print / save PDF</button>
        <Link href={`/report?ride=${ride}`} className="btn btn-ghost text-sm">Korean report</Link>
      </div>
      <Wordmark />
      <h1 className="mt-3 text-2xl font-extrabold tracking-tight">Taxi overcharge: refund request</h1>
      {p.mode === "demo" && <p className="my-2 rounded-lg bg-amber-100 p-2.5 text-[13px] text-amber-900">Demo replay. GPS times follow the recorded route; on-chain times are when it was replayed.</p>}
      <p className="text-sm text-[var(--muted)]">For the Uber help form, your card issuer, or your travel insurer. FairRide does not handle money and cannot promise a refund.</p>

      <div className="mt-5 rounded-2xl bg-[var(--danger)] p-5 text-white">
        <p className="text-sm font-bold">Amount above the fair maximum</p>
        <p className="num mt-1 text-4xl font-extrabold tracking-tight">{won(over)}</p>
        <p className="mt-1 text-sm">Charged {won(p.charged)} · fair range {won(fairMin)} – {won(fairMax)} (Busan City fare notice No. 2023-183)</p>
      </div>

      <table className="mt-5 w-full border-collapse text-sm">
        <tbody>
          <Tr k="Taxi plate" v={facts.plate} />
          <Tr k="Pick-up (on-chain)" v={facts.pickupAt} />
          <Tr k="Drop-off (on-chain)" v={facts.dropoffAt} />
          <Tr k="Destination" v={facts.destination} />
          <Tr k="Distance and time" v={facts.distanceKm !== undefined ? `${facts.distanceKm.toFixed(2)} km · ${facts.minutes} min` : "-"} />
          <Tr k="Paid by" v={saved.paidVia ? PAY_LABEL_EN[saved.paidVia] : "-"} />
          {p.memo && <Tr k="Passenger note" v={p.memo} />}
        </tbody>
      </table>

      <h2 className="mt-6 font-bold">Text to paste</h2>
      <pre className="mt-2 whitespace-pre-wrap rounded-xl border border-[var(--line)] bg-[var(--bg)] p-4 font-sans text-sm">{text}</pre>

      <h2 className="mt-6 flex items-center gap-2 font-bold">Tamper check <SolanaSeal>Solana</SolanaSeal></h2>
      <div className="flex gap-4">
        {qr && <img src={qr} alt="QR code for the ride record on Solana" width={128} height={128} className="h-32 w-32" />}
        <div className="text-xs">
          <p>Ride record: <span className="break-all font-mono">{ride}</span></p>
          <p className="mt-1">Check result: <b>{res ? (res.ok ? "evidence file matches the on-chain record" : "does not match") : "checking…"}</b></p>
          <p className="mt-1 text-[var(--muted)]">Only salted hashes are on-chain, never GPS points or the plate number.</p>
        </div>
      </div>
    </main>
  );
}

function Tr({ k, v }: { k: string; v: string }) {
  return (
    <tr className="border-b border-[var(--line)]">
      <th className="w-44 py-2.5 pr-3 text-left align-top font-normal text-[var(--muted)]">{k}</th>
      <td className="num py-2.5 font-semibold">{v}</td>
    </tr>
  );
}
