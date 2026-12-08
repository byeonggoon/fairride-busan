"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { estimateFare, haversineM, judge, type TrackPoint, type Verdict } from "@/lib/fare";
import { busanFare } from "@/lib/busan";
import { chunkRoot, commitHash, newSalt, packageHash, type EvidencePackage, type RideStart } from "@/lib/evidence";
import { placeById, demoTrack, type Place } from "@/lib/places";
import PlacePicker from "@/components/PlacePicker";
import { SolanaSeal, Wordmark } from "@/components/Brand";
import { LangToggle, sigText, useLang, type Dict } from "@/lib/i18n";
import { ChevronDown, External, Lock } from "@/components/Icons";
import { closeRide, checkpoint, demoDriverCosign, explorerTx, fetchStamps, fileDispute, getConfig, openRide, riderKey, type ChainConfig } from "@/lib/chain";
import { fileSha256, stampProgress, STAMPS_PER_REWARD } from "@/lib/proof";
import { downloadJson, saveRide, setPaidVia, won } from "@/lib/store";
import { PAY_METHODS, type PayMethod } from "@/lib/refund";
import { parsePlates } from "@/lib/plate";
import { VerdictCard } from "@/components/VerdictCard";
import { StampNFT, type StampInfo } from "@/components/StampNFT";

const PlatePhoto = dynamic(() => import("@/components/PlatePhoto"), { ssr: false });
const RideMap = dynamic(() => import("@/components/RideMap"), { ssr: false });

type Phase = "setup" | "riding" | "arrive" | "result";
const CHUNK = 12; // 5초 × 12 = 1분마다 체크포인트
const ROAD_FACTOR = 1.3; // 직선거리 → 도로거리 대략 보정

export default function RidePage() {
  const { lang, t } = useLang();
  const [cfg, setCfg] = useState<ChainConfig | null>(null);
  const [cfgErr, setCfgErr] = useState("");
  const [phase, setPhase] = useState<Phase>("setup");
  const [plate, setPlate] = useState("");
  const [pickup, setPickup] = useState<Place>(placeById("haeundae"));
  const [dest, setDest] = useState<Place>(placeById("gwangalli"));
  const [mode, setMode] = useState<"demo" | "live">("demo");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");

  const [track, setTrack] = useState<TrackPoint[]>([]);
  const [sigs, setSigs] = useState<{ label: string; sig: string }[]>([]);
  const [rideAddr, setRideAddr] = useState("");
  const [charged, setCharged] = useState("");
  const [memo, setMemo] = useState("");
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [fair, setFair] = useState<{ min: number; max: number } | null>(null);
  const [cosign, setCosign] = useState<{ fairRides: number } | null>(null);
  const [filed, setFiled] = useState(false);
  const [receiptHash, setReceiptHash] = useState("");
  const [agree, setAgree] = useState(false);
  const [stamps, setStamps] = useState<number | null>(null);
  const [stampsBefore, setStampsBefore] = useState<number | null>(null);

  // 주행 중 상태는 ref로 들고 간다(타이머·GPS 콜백에서 최신값 필요).
  const saltRef = useRef("");
  const startRef = useRef<RideStart | null>(null);
  const rideIdRef = useRef<bigint>(BigInt(0));
  const bufRef = useRef<TrackPoint[]>([]);
  const chunksRef = useRef<TrackPoint[][]>([]);
  const queueRef = useRef<Promise<unknown>>(Promise.resolve());
  const stopRef = useRef<() => void>(() => {});

  useEffect(() => {
    getConfig()
      .then((c) => ("error" in c ? setCfgErr(String((c as { error: string }).error)) : setCfg(c)))
      .catch((e) => setCfgErr(String(e)));
  }, []);

  // 택시 안 QR 스티커(/ride?plate=…)로 열면 차량번호를 채운다. 번호 형식이 아니면 무시.
  const [fromQr, setFromQr] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("plate");
    const p = q ? parsePlates(q)[0] : undefined;
    if (p) {
      setPlate(p);
      setFromQr(true);
    }
  }, []);

  const est = useMemo(() => {
    const d = haversineM(pickup, dest) * ROAD_FACTOR;
    const dur = d / (22 / 3.6);
    return { d, dur, ...estimateFare(d, dur, Date.now()) };
  }, [pickup, dest]);

  const live = useMemo(() => (track.length > 1 ? busanFare(track) : null), [track]);
  const tx = (s: string) => (cfg ? explorerTx(s, cfg.cluster, cfg.rpc) : "#");

  // 데모 재생 경로는 해운대→광안리 하나뿐이라, 다른 곳을 고르면 실제 GPS로 바꾼다.
  function pickPlace(which: "from" | "to", p: Place) {
    if (which === "from") setPickup(p);
    else setDest(p);
    if (p.id !== (which === "from" ? "haeundae" : "gwangalli")) setMode("live");
  }

  function pickMode(m: "demo" | "live") {
    setMode(m);
    if (m === "demo") {
      setPickup(placeById("haeundae"));
      setDest(placeById("gwangalli"));
    }
  }

  function addSig(label: string, sig: string) {
    setSigs((xs) => [...xs, { label, sig }]);
  }

  function pushPoint(p: TrackPoint) {
    setTrack((t) => [...t, p]);
    bufRef.current.push(p);
    if (bufRef.current.length >= CHUNK) {
      const chunk = bufRef.current;
      bufRef.current = [];
      chunksRef.current.push(chunk);
      const n = chunksRef.current.length;
      // 체인 순서가 바뀌면 검증이 깨지므로 반드시 순서대로 보낸다.
      queueRef.current = queueRef.current.then(() =>
        checkpoint(rideAddrRef.current, chunkRoot(saltRef.current, chunk))
          .then((s) => addSig(`Checkpoint ${n}`, s))
          .catch((e) => setErr(String(e))),
      );
    }
  }
  const rideAddrRef = useRef("");

  async function start() {
    setErr("");
    if (!plate.trim()) return setErr(t.errPlate);
    if (haversineM(pickup, dest) < 50) return setErr(t.errSame);
    setBusy(t.busyOpen);
    try {
      fetchStamps(riderKey().publicKey).then(setStampsBefore).catch(() => setStampsBefore(null));
      const salt = newSalt();
      const t0 = Date.now();
      const s: RideStart = {
        plate: plate.trim(),
        pickup: { lat: pickup.lat, lng: pickup.lng },
        dropoff: { lat: dest.lat, lng: dest.lng, label: dest.en },
        startedAt: t0,
        estMin: est.min,
        estMax: est.max,
      };
      saltRef.current = salt;
      startRef.current = s;
      rideIdRef.current = BigInt(t0);
      const r = await openRide(rideIdRef.current, commitHash(salt, s), est.min, est.max);
      rideAddrRef.current = r.ride;
      setRideAddr(r.ride);
      addSig("Ride locked", r.sig);
      setPhase("riding");
      if (mode === "demo") runDemo(t0);
      else runLive();
    } catch (e) {
      setErr(String(e));
    } finally {
      setBusy("");
    }
  }

  function runDemo(t0: number) {
    const pts = demoTrack(t0);
    let i = 0;
    const id = setInterval(() => {
      if (i >= pts.length) {
        clearInterval(id);
        setPhase("arrive");
        return;
      }
      pushPoint(pts[i++]);
    }, 220);
    stopRef.current = () => clearInterval(id);
  }

  function runLive() {
    let lastT = 0;
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        if (pos.timestamp - lastT < 5000 || pos.coords.accuracy > 60) return;
        lastT = pos.timestamp;
        pushPoint({ lat: pos.coords.latitude, lng: pos.coords.longitude, t: pos.timestamp });
      },
      (e) => setErr(`GPS: ${e.message}`),
      { enableHighAccuracy: true },
    );
    stopRef.current = () => navigator.geolocation.clearWatch(id);
  }

  function arrive() {
    stopRef.current();
    setPhase("arrive");
  }

  async function finish() {
    setErr("");
    const amount = Number(charged.replace(/[^0-9]/g, ""));
    if (!amount) return setErr(t.errAmount);
    setBusy(t.busyClose);
    try {
      await queueRef.current;
      const last = bufRef.current;
      bufRef.current = [];
      chunksRef.current.push(last);
      const f = busanFare(track);
      setFair({ min: f.min, max: f.max });
      const s = await closeRide(rideAddrRef.current, chunkRoot(saltRef.current, last), amount, f.min, f.max);
      addSig("Ride closed", s);
      const v = judge(amount, f.max);
      setVerdict(v);
      const pkg = buildPkg(amount, f.min, f.max);
      saveRide({ pkg, verdict: v, sigs: [...sigs, { label: "Ride closed", sig: s }] });
      setPhase("result");
      fetchStamps(riderKey().publicKey, {
        ride: rideAddrRef.current,
        status: "closed",
        checkpoints: chunksRef.current.length,
        startTs: Math.floor(Number(rideIdRef.current) / 1000),
      }).then(setStamps).catch(() => setStamps(0));
    } catch (e) {
      setErr(String(e));
    } finally {
      setBusy("");
    }
  }

  function buildPkg(amount: number, fairMin: number, fairMax: number): EvidencePackage {
    return {
      version: 1,
      salt: saltRef.current,
      start: startRef.current!,
      chunks: chunksRef.current,
      charged: amount,
      fairMin,
      fairMax,
      ride: rideAddrRef.current,
      rider: riderKey().publicKey.toBase58(),
      rideId: rideIdRef.current.toString(),
      memo: memo.trim() || undefined,
      receiptHash: receiptHash || undefined,
      mode,
    };
  }

  async function file() {
    setErr("");
    setBusy(t.busyFile);
    try {
      const pkg = buildPkg(Number(charged.replace(/[^0-9]/g, "")), fair!.min, fair!.max);
      const s = await fileDispute(pkg.ride, packageHash(pkg));
      addSig("Complaint evidence sealed", s);
      saveRide({ pkg, verdict: verdict!, disputed: true, sigs: [...sigs, { label: "Evidence sealed", sig: s }] });
      setFiled(true);
    } catch (e) {
      setErr(String(e));
    } finally {
      setBusy("");
    }
  }

  async function driverSign() {
    setErr("");
    setBusy(t.busyCosign);
    try {
      const r = await demoDriverCosign(rideAddrRef.current);
      addSig("Driver co-signed", r.sig);
      setCosign({ fairRides: r.fairRides });
    } catch (e) {
      setErr(String(e));
    } finally {
      setBusy("");
    }
  }

  const chargedNum = Number(charged.replace(/[^0-9]/g, ""));
  const proofCount = sigs.filter((s) => s.label.startsWith("Checkpoint")).length;

  return (
    <main className={`mx-auto max-w-md px-5 pb-16 pt-4 ${lang === "ko" ? "break-keep" : ""}`}>
      <header className="mb-6 flex items-center justify-between gap-2">
        <Wordmark />
        <div className="flex items-center gap-2">
          <SolanaSeal>{cfg?.cluster ?? "…"}</SolanaSeal>
          <LangToggle />
        </div>
      </header>
      {cfgErr && <p role="alert" className="alert mb-4">{t.serverDown} {cfgErr}</p>}

      {phase === "setup" && (
        <section className="space-y-5">
          <h1 className="text-[1.75rem] font-extrabold leading-tight tracking-tight text-balance">{t.setupTitle[0]}<br />{t.setupTitle[1]}</h1>
          <div>
            <label htmlFor="plate" className="text-sm font-bold">
              {t.plateLabel} <span className="font-normal text-[var(--muted)]">{t.plateSub}</span>
            </label>
            <input
              id="plate"
              value={plate}
              onChange={(e) => { setPlate(e.target.value); setFromQr(false); }}
              placeholder="부산 32바 1234"
              name="plate"
              autoComplete="off"
              spellCheck={false}
              translate="no"
              className="field num mt-1.5 text-lg"
            />
            {fromQr && <p role="status" className="mt-1.5 text-sm text-[var(--ok-fg)]">{t.qrFilled}</p>}
            <PlatePhoto onPlate={(p) => { setPlate(p); setFromQr(false); }} />
          </div>
          <div className="space-y-3">
            <PlacePicker label={t.from} value={pickup} onPick={(p) => pickPlace("from", p)} allowHere />
            <PlacePicker label={t.to} value={dest} onPick={(p) => pickPlace("to", p)} />
          </div>
          <div className="panel p-4">
            <p className="text-sm text-[var(--muted)]">{t.fareTitle}</p>
            <p className="num mt-1 text-3xl font-extrabold tracking-tight">{won(est.min)} – {won(est.max)}</p>
            <p className="mt-2 text-sm text-[var(--muted)]">
              {t.fareNote((est.d / 1000).toFixed(1))}
            </p>
          </div>
          <div>
            <div role="group" aria-label={t.modeGroup} className="grid grid-cols-2 gap-1 rounded-[14px] bg-[var(--chip)] p-1 text-sm">
              {(["demo", "live"] as const).map((m) => (
                <button key={m} type="button" aria-pressed={mode === m} onClick={() => pickMode(m)}
                  className={`btn min-h-11 rounded-[11px] font-bold ${mode === m ? "bg-[var(--card)] shadow-sm" : "text-[var(--muted)]"}`}>
                  {m === "demo" ? t.demo : t.live}
                </button>
              ))}
            </div>
            <p className="mt-2 text-sm text-[var(--muted)]">
              {mode === "demo" ? t.demoNote : t.liveNote}
            </p>
          </div>
          {err && <p role="alert" className="alert">{err}</p>}
          <div>
            <button disabled={!!busy || !cfg} onClick={start} className="btn btn-primary btn-lg w-full">
              <Lock size={18} />
              {busy || t.start}
            </button>
            <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">
              {t.startNote}
            </p>
          </div>
        </section>
      )}

      {phase !== "setup" && (
        <section className="space-y-4">
          <RideMap track={track} dest={dest} />
          {phase === "riding" && (
            <>
              <div className="grid grid-cols-3 gap-2">
                <Stat label={t.distance} value={`${((live?.distanceM ?? 0) / 1000).toFixed(2)} km`} />
                <Stat label={t.fairSoFar} value={live ? won(live.max) : won(est.min)} />
                <Stat label={t.sealedStat} value={t.min(proofCount)} seal />
              </div>
              <button onClick={arrive} className="btn btn-dark btn-lg w-full">{t.arrived}</button>
            </>
          )}

          {phase === "arrive" && (
            <div className="reveal space-y-4">
              <div>
                <label htmlFor="charged" className="text-sm font-bold">
                  {t.chargedLabel} <span className="font-normal text-[var(--muted)]">{t.chargedSub}</span>
                </label>
                <div className="relative mt-1.5">
                  <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xl font-bold text-[var(--muted)]">₩</span>
                  <input id="charged" name="charged" autoComplete="off" inputMode="numeric" value={charged} onChange={(e) => setCharged(e.target.value)} placeholder="80000" aria-describedby="charged-note" className="field num pl-9 text-2xl font-bold" />
                </div>
                <p id="charged-note" className="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">{t.chargedHonest} {t.stampHint}</p>
              </div>
              <div className="panel flex items-center justify-between gap-3 p-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold">{t.receiptLabel} <span className="font-normal text-[var(--muted)]">{t.optional}</span></p>
                  <p role="status" className={`text-sm ${receiptHash ? "text-[var(--ok-fg)]" : "text-[var(--muted)]"}`}>{receiptHash ? t.receiptDone : t.receiptWhy}</p>
                </div>
                <label className="btn btn-ghost shrink-0 cursor-pointer text-sm">
                  {t.receiptBtn}
                  <input type="file" accept="image/*" capture="environment" className="sr-only"
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) fileSha256(f).then(setReceiptHash).catch((x) => setErr(String(x))); }} />
                </label>
              </div>
              <div>
                <label htmlFor="memo" className="text-sm font-bold">{t.memoLabel} <span className="font-normal text-[var(--muted)]">{t.optional}</span></label>
                <textarea id="memo" name="memo" value={memo} onChange={(e) => setMemo(e.target.value)} placeholder={t.memoPh} className="field mt-1.5 text-base" rows={2} />
              </div>
              {err && <p role="alert" className="alert">{err}</p>}
              <button disabled={!!busy} onClick={finish} className="btn btn-primary btn-lg w-full">{busy || t.check}</button>
            </div>
          )}

          {phase === "result" && verdict && fair && (
            <div className="reveal space-y-3">
              <VerdictCard verdict={verdict} charged={chargedNum} fair={fair} t={t} />
              {verdict !== "fair" && !filed && (
                <>
                  <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-[var(--chip)] p-3 text-sm leading-relaxed">
                    <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1 size-4 shrink-0 accent-[var(--danger)]" />
                    <span>{t.agree}</span>
                  </label>
                  <button disabled={!!busy || !agree} onClick={file} className="btn btn-danger btn-lg w-full">{busy || t.file}</button>
                </>
              )}
              {filed && (
                <div className="reveal panel space-y-3 p-4">
                  <SolanaSeal>{t.filedSeal}</SolanaSeal>
                  <p className="text-sm leading-relaxed text-[var(--muted)]">{t.filedBody}</p>
                  <div className="grid grid-cols-2 gap-2">
                    <Link href={`/report?ride=${rideAddr}`} className="btn btn-dark text-sm">{t.report}</Link>
                    <button onClick={() => downloadJson(`fairride-${rideAddr.slice(0, 8)}.json`, buildPkg(chargedNum, fair.min, fair.max))} className="btn btn-ghost text-sm">{t.evidenceFile}</button>
                  </div>
                </div>
              )}
              {filed && <RefundHelp ride={rideAddr} t={t} />}
              {verdict === "fair" && !cosign && (
                <button disabled={!!busy} onClick={driverSign} className="btn btn-dark btn-lg w-full">{busy || t.cosign}</button>
              )}
              {cosign && (
                <p className="reveal rounded-2xl bg-[var(--ok-soft)] p-4 text-sm text-[var(--ok-fg)]">{t.cosigned(cosign.fairRides)}</p>
              )}
              <StampCard n={stamps} earned={stamps !== null && (stampsBefore === null || stamps > stampsBefore)} t={t} info={{
                route: `${lang === "ko" ? pickup.ko : pickup.en} → ${lang === "ko" ? dest.ko : dest.en}`,
                date: new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" }).replaceAll("-", "."),
                km: (live?.distanceM ?? 0) / 1000,
              }} />
            </div>
          )}

          {err && phase !== "arrive" && <p role="alert" className="alert">{err}</p>}
          <details className="panel text-sm">
            <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-2 rounded-2xl px-4 font-bold">
              <span className="inline-flex items-center gap-2"><span aria-hidden className="sol-gradient size-2.5 rounded-full" />{t.proofs} <span className="num font-normal text-[var(--muted)]">{sigs.length}</span></span>
              <ChevronDown className="chev text-[var(--muted)]" />
            </summary>
            <ul className="divide-y divide-[var(--line)] px-4 pb-2">
              {sigs.map((s, i) => (
                <li key={i} className="flex items-center justify-between gap-3 py-2">
                  <span>{sigText(t, s.label)}</span>
                  <a className="inline-flex min-h-8 items-center gap-1 font-mono text-xs text-[var(--accent-fg)] underline underline-offset-2" href={tx(s.sig)} target="_blank" rel="noreferrer" aria-label={`${sigText(t, s.label)} ${s.sig.slice(0, 10)} (${t.opensExplorer})`}>
                    {s.sig.slice(0, 10)}…<External size={12} />
                  </a>
                </li>
              ))}
            </ul>
          </details>
        </section>
      )}
    </main>
  );
}

// 시청 신고는 처분용이라 환불이 따로 필요하다. 결제수단별로 환불을 요청할 곳을 알려 준다.
function RefundHelp({ ride, t }: { ride: string; t: Dict }) {
  const [paid, setPaid] = useState<PayMethod | null>(null);
  function pick(m: PayMethod) {
    setPaid(m);
    setPaidVia(ride, m);
  }
  return (
    <div className="reveal panel space-y-3 p-4">
      <h2 className="font-bold">{t.refundTitle}</h2>
      <p className="text-sm leading-relaxed text-[var(--muted)]">{t.refundIntro}</p>
      <div role="radiogroup" aria-label={t.refundTitle} className="grid grid-cols-4 gap-1.5">
        {PAY_METHODS.map((m) => (
          <button key={m} role="radio" aria-checked={paid === m} onClick={() => pick(m)}
            className={`btn min-h-11 rounded-[11px] px-1 text-sm font-bold ${paid === m ? "btn-dark" : "btn-ghost"}`}>
            {t.payLabel[m]}
          </button>
        ))}
      </div>
      {paid && (
        <div className="reveal space-y-3">
          <p className="text-sm leading-relaxed">{t.payHow[paid]}</p>
          <Link href={`/refund?ride=${ride}`} className="btn btn-primary w-full text-sm">{t.refundDoc}</Link>
        </div>
      )}
      <p className="text-xs text-[var(--muted)]">{t.refundNote}</p>
    </div>
  );
}

// 정상 운행 스탬프: 기사가 공동 서명한 정상 운행 수를 체인에서 세어 보여 준다.
function StampCard({ n, earned, t, info }: { n: number | null; earned: boolean; t: Dict; info: Omit<StampInfo, "no"> }) {
  const { filled } = stampProgress(n ?? 0);
  return (
    <div className="reveal panel space-y-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold">{t.stampTitle}</h2>
        <SolanaSeal>Solana</SolanaSeal>
      </div>
      {n !== null && n > 0 && earned && (
        <figure className="flex items-center gap-4">
          <StampNFT info={{ no: n, ...info }} size={132} />
          <figcaption className="text-xs leading-relaxed text-[var(--muted)]">{t.stampNftNote}</figcaption>
        </figure>
      )}
      <div className="flex gap-2" aria-hidden>
        {Array.from({ length: STAMPS_PER_REWARD }, (_, i) => (
          <span key={i} className={`grid size-11 place-items-center rounded-full border-2 text-lg font-extrabold ${i < filled ? "border-transparent bg-[var(--ok-fg)] text-white" : "border-dashed border-[var(--line)] text-[var(--muted)]"}`}>
            {i < filled ? "✓" : i + 1}
          </span>
        ))}
      </div>
      <p role="status" className="text-sm leading-relaxed text-[var(--muted)]">{n === null ? t.stampLoading : `${earned ? "" : t.stampNotEarned + " "}${t.stampBody(n, STAMPS_PER_REWARD)}`}</p>
    </div>
  );
}

function Stat({ label, value, seal }: { label: string; value: string; seal?: boolean }) {
  return (
    <div className="panel p-3">
      <p className="flex items-center gap-1 text-xs text-[var(--muted)]">
        {seal && <span aria-hidden className="sol-gradient size-2 rounded-full" />}
        {label}
      </p>
      <p className="num mt-0.5 font-bold">{value}</p>
    </div>
  );
}
