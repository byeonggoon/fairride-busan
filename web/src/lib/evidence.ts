// 증거 해시 규칙. 온체인 프로그램과 반드시 같아야 한다.
// - 체인 시작값 = commit_hash
// - 체크포인트마다 chain = sha256(chain || root)
// - root = 그 구간 GPS 점들의 솔트 leaf로 만든 Merkle root
// 원본(좌표·번호판)은 체인에 올리지 않는다. 솔트가 없으면 해시에서 좌표를 되돌릴 수 없다.
import { sha256 } from "@noble/hashes/sha2";
import { bytesToHex, hexToBytes, randomBytes, utf8ToBytes, concatBytes } from "@noble/hashes/utils";
import type { TrackPoint } from "./fare";

export const toHex = bytesToHex;
export const fromHex = hexToBytes;

export function newSalt(): string {
  return bytesToHex(randomBytes(32));
}

function h(...parts: Uint8Array[]): Uint8Array {
  return sha256(concatBytes(...parts));
}

export interface RideStart {
  plate: string; // 차량번호 (예: 부산 32바 1234)
  pickup: { lat: number; lng: number };
  dropoff: { lat: number; lng: number; label: string };
  startedAt: number;
  estMin: number;
  estMax: number;
}

export function commitHash(salt: string, start: RideStart): Uint8Array {
  return h(hexToBytes(salt), utf8ToBytes(canonical(start)));
}

export function leaf(salt: string, p: TrackPoint): Uint8Array {
  // 좌표는 소수 6자리(약 10cm)로 고정해 기기마다 직렬화가 달라지지 않게 한다.
  return h(hexToBytes(salt), utf8ToBytes(`${p.lat.toFixed(6)},${p.lng.toFixed(6)},${p.t}`));
}

export function merkleRoot(leaves: Uint8Array[]): Uint8Array {
  if (leaves.length === 0) return new Uint8Array(32);
  let level = leaves;
  while (level.length > 1) {
    const next: Uint8Array[] = [];
    for (let i = 0; i < level.length; i += 2) {
      next.push(h(level[i], level[i + 1] ?? level[i]));
    }
    level = next;
  }
  return level[0];
}

export function chunkRoot(salt: string, pts: TrackPoint[]): Uint8Array {
  return merkleRoot(pts.map((p) => leaf(salt, p)));
}

export function extendChain(chain: Uint8Array, root: Uint8Array): Uint8Array {
  return h(chain, root);
}

/** 증거 패키지에서 체인을 다시 계산한다. 검증 페이지와 시청 화면이 쓴다. */
export function recomputeChain(salt: string, start: RideStart, chunks: TrackPoint[][]): Uint8Array {
  let chain = commitHash(salt, start);
  for (const c of chunks) chain = extendChain(chain, chunkRoot(salt, c));
  return chain;
}

export interface EvidencePackage {
  version: 1;
  salt: string;
  start: RideStart;
  chunks: TrackPoint[][];
  charged: number;
  fairMin: number;
  fairMax: number;
  ride: string; // 온체인 Ride 계정 주소
  rider: string;
  rideId: string;
  memo?: string; // 승객 진술(사전 요구액, 현금 지불 등)
  receiptHash?: string; // 미터기·영수증 사진 sha256(hex). 원본 사진은 폰에만 둔다
  mode?: "demo" | "live"; // demo: 녹화 경로를 빠르게 재생(GPS 시각은 녹화 기준)
}

export function packageHash(pkg: EvidencePackage): Uint8Array {
  return h(hexToBytes(pkg.salt), utf8ToBytes(canonical(pkg)));
}

/** 키를 정렬한 JSON. 같은 내용이면 항상 같은 바이트. */
export function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(v);
}
