"use client";
// 브라우저 쪽 체인 클라이언트.
// 승객 키는 기기에서 만들어 localStorage에 둔다(승객은 지갑을 모른다).
// 수수료와 계정 렌트는 /api/relay 서버가 fee payer로 대신 낸다.
import { AnchorProvider, BN, Program, type Idl } from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey, Transaction } from "@solana/web3.js";
import idl from "@/idl/fairride.json";
import { countStamps, type StampRide } from "./proof";
import type { Fairride } from "@/idl/fairride";

export interface ChainConfig {
  rpc: string;
  relayer: string;
  programId: string;
  cluster: string;
}

let cfgPromise: Promise<ChainConfig> | null = null;
export function getConfig(): Promise<ChainConfig> {
  cfgPromise ??= fetch("/api/config").then((r) => r.json());
  return cfgPromise;
}

function storedKey(name: string): Keypair {
  try {
    const raw = localStorage.getItem(name);
    if (raw) return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw)));
  } catch {
    // 저장소를 못 쓰면 이번 세션 한정 키를 쓴다.
  }
  const k = Keypair.generate();
  try {
    localStorage.setItem(name, JSON.stringify(Array.from(k.secretKey)));
  } catch {}
  return k;
}

export const riderKey = () => storedKey("fairride.rider");
/** 데모용 기사 키. 실제로는 기사 폰에서 만든다. */
export const demoDriverKey = () => storedKey("fairride.demoDriver");

async function program(): Promise<{ program: Program<Fairride>; conn: Connection; cfg: ChainConfig }> {
  const cfg = await getConfig();
  const conn = new Connection(cfg.rpc, "confirmed");
  const readOnlyWallet = {
    publicKey: new PublicKey(cfg.relayer),
    signTransaction: async <T,>(t: T) => t,
    signAllTransactions: async <T,>(t: T[]) => t,
  };
  const provider = new AnchorProvider(conn, readOnlyWallet as never, { commitment: "confirmed" });
  const p = new Program<Fairride>({ ...(idl as Idl), address: cfg.programId } as never, provider);
  return { program: p, conn, cfg };
}

/** 승객(과 기사) 서명 후 relayer에게 보내 fee payer 서명·전송을 맡긴다. */
async function relay(tx: Transaction, signers: Keypair[]): Promise<string> {
  const { conn, cfg } = await program();
  tx.feePayer = new PublicKey(cfg.relayer);
  tx.recentBlockhash = (await conn.getLatestBlockhash("confirmed")).blockhash;
  tx.partialSign(...signers);
  const res = await fetch("/api/relay", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ tx: tx.serialize({ requireAllSignatures: false }).toString("base64") }),
  });
  const j = await res.json();
  if (!res.ok) throw new Error(j.error ?? "relay failed");
  return j.signature as string;
}

const arr = (u: Uint8Array) => Array.from(u);

export function ridePda(programId: string, rider: PublicKey, rideId: bigint): PublicKey {
  const id = Buffer.alloc(8);
  id.writeBigUInt64LE(rideId);
  return PublicKey.findProgramAddressSync([Buffer.from("ride"), rider.toBuffer(), id], new PublicKey(programId))[0];
}

export async function openRide(rideId: bigint, commit: Uint8Array, estMin: number, estMax: number) {
  const { program: p, cfg } = await program();
  const rider = riderKey();
  const tx = await p.methods
    .openRide(new BN(rideId.toString()), arr(commit), estMin, estMax)
    .accountsPartial({ rider: rider.publicKey, feePayer: new PublicKey(cfg.relayer) })
    .transaction();
  const sig = await relay(tx, [rider]);
  return { sig, ride: ridePda(cfg.programId, rider.publicKey, rideId).toBase58() };
}

export async function checkpoint(ride: string, root: Uint8Array) {
  const { program: p } = await program();
  const rider = riderKey();
  const tx = await p.methods
    .checkpoint(arr(root))
    .accountsPartial({ ride: new PublicKey(ride), rider: rider.publicKey })
    .transaction();
  return relay(tx, [rider]);
}

export async function closeRide(ride: string, finalRoot: Uint8Array, charged: number, fairMin: number, fairMax: number) {
  const { program: p } = await program();
  const rider = riderKey();
  const tx = await p.methods
    .closeRide(arr(finalRoot), charged, fairMin, fairMax)
    .accountsPartial({ ride: new PublicKey(ride), rider: rider.publicKey })
    .transaction();
  return relay(tx, [rider]);
}

export async function fileDispute(ride: string, pkgHash: Uint8Array) {
  const { program: p } = await program();
  const rider = riderKey();
  const tx = await p.methods
    .fileDispute(arr(pkgHash))
    .accountsPartial({ ride: new PublicKey(ride), rider: rider.publicKey })
    .transaction();
  return relay(tx, [rider]);
}

/** 데모: 한 화면에서 기사 옵트인 + 공동 서명까지. */
export async function demoDriverCosign(ride: string) {
  const { program: p, conn, cfg } = await program();
  const rider = riderKey();
  const driver = demoDriverKey();
  const [dp] = PublicKey.findProgramAddressSync(
    [Buffer.from("driver"), driver.publicKey.toBuffer()],
    new PublicKey(cfg.programId),
  );
  if (!(await conn.getAccountInfo(dp))) {
    const reg = await p.methods
      .registerDriver()
      .accountsPartial({ driver: driver.publicKey, feePayer: new PublicKey(cfg.relayer) })
      .transaction();
    await relay(reg, [driver]);
  }
  const tx = await p.methods
    .driverCosign()
    .accountsPartial({ ride: new PublicKey(ride), driver: driver.publicKey, rider: rider.publicKey })
    .transaction();
  const sig = await relay(tx, [driver, rider]);
  const prof = await p.account.driverProfile.fetch(dp);
  return { sig, fairRides: prof.fairRides, driver: driver.publicKey.toBase58() };
}

export type RideAccount = Awaited<ReturnType<Program<Fairride>["account"]["ride"]["fetch"]>>;

export async function fetchRide(ride: string): Promise<RideAccount | null> {
  const { program: p } = await program();
  return p.account.ride.fetchNullable(new PublicKey(ride));
}

/** 정상 운행 스탬프: 이 승객의 완료 운행을 체인에서 읽어 countStamps 규칙으로 센다(Ride.rider는 판별자 8바이트 뒤). */
/** latest: 방금 닫은 운행. 공개 RPC의 계정 목록 조회는 몇 초 늦을 수 있어, 확정된 값으로 덮어쓴다. */
export async function fetchStamps(rider: PublicKey, latest?: { ride: string } & StampRide): Promise<number> {
  const { program: p } = await program();
  const mine = await p.account.ride.all([{ memcmp: { offset: 8, bytes: rider.toBase58() } }]);
  const rides = new Map<string, StampRide>(
    mine.map((r) => [r.publicKey.toBase58(), { status: Object.keys(r.account.status)[0], checkpoints: r.account.checkpoints, startTs: Number(r.account.startTs) }]),
  );
  if (latest) rides.set(latest.ride, { status: latest.status, checkpoints: latest.checkpoints, startTs: latest.startTs });
  return countStamps([...rides.values()]);
}

export async function fetchDisputed() {
  const { program: p } = await program();
  const all = await p.account.ride.all();
  return all.filter((r) => Object.keys(r.account.status)[0] !== "open" && Object.keys(r.account.status)[0] !== "closed");
}

export function explorerTx(sig: string, cluster: string, rpc: string) {
  if (cluster === "localnet") return `https://explorer.solana.com/tx/${sig}?cluster=custom&customUrl=${encodeURIComponent(rpc)}`;
  return `https://explorer.solana.com/tx/${sig}?cluster=${cluster}`;
}
export function explorerAddr(addr: string, cluster: string, rpc: string) {
  if (cluster === "localnet") return `https://explorer.solana.com/address/${addr}?cluster=custom&customUrl=${encodeURIComponent(rpc)}`;
  return `https://explorer.solana.com/address/${addr}?cluster=${cluster}`;
}
