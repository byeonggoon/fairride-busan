"use client";
import { judge } from "./fare";
import { busanFare } from "./busan";
import { packageHash, recomputeChain, toHex, type EvidencePackage } from "./evidence";
import { fetchRide } from "./chain";

export interface VerifyResult {
  ok: boolean;
  chainMatch: boolean;
  countMatch: boolean;
  packageMatch: boolean | null; // 신고 전이면 null
  onchain: {
    status: string;
    verdict: string;
    checkpoints: number;
    startTs: number;
    endTs: number;
    charged: number;
    fairMax: number;
  } | null;
  recomputed: { min: number; max: number; distanceM: number; durationS: number; verdict: string };
}

/** 증거 패키지를 받아 체인 기록과 대조하고, 요금 범위를 처음부터 다시 계산한다. */
export async function verifyPackage(pkg: EvidencePackage): Promise<VerifyResult> {
  const ride = await fetchRide(pkg.ride);
  const chain = toHex(recomputeChain(pkg.salt, pkg.start, pkg.chunks));
  const track = pkg.chunks.flat();
  const f = busanFare(track);
  const recomputed = {
    min: f.min,
    max: f.max,
    distanceM: f.distanceM,
    durationS: f.durationS,
    verdict: judge(pkg.charged, f.max),
  };
  if (!ride) {
    return { ok: false, chainMatch: false, countMatch: false, packageMatch: null, onchain: null, recomputed };
  }
  const chainMatch = toHex(Uint8Array.from(ride.chain)) === chain;
  const countMatch = ride.checkpoints === pkg.chunks.length;
  const zero = ride.packageHash.every((b: number) => b === 0);
  const packageMatch = zero ? null : toHex(Uint8Array.from(ride.packageHash)) === toHex(packageHash(pkg));
  return {
    ok: chainMatch && countMatch && packageMatch !== false && ride.charged === pkg.charged,
    chainMatch,
    countMatch,
    packageMatch,
    onchain: {
      status: Object.keys(ride.status)[0],
      verdict: Object.keys(ride.verdict)[0],
      checkpoints: ride.checkpoints,
      startTs: Number(ride.startTs),
      endTs: Number(ride.endTs),
      charged: ride.charged,
      fairMax: ride.fairMax,
    },
    recomputed,
  };
}
