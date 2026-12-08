"use client";
// 증거 패키지는 승객 기기에만 저장한다(위치정보 원본을 서버로 보내지 않음).
import type { EvidencePackage } from "./evidence";
import type { PayMethod } from "./refund";

export interface SavedRide {
  pkg: EvidencePackage;
  verdict?: "fair" | "check" | "overcharge";
  sigs: { label: string; sig: string }[];
  disputed?: boolean;
  paidVia?: PayMethod; // 증거 패키지 해시에 넣지 않는 부가 정보
}

export function setPaidVia(ride: string, paidVia: PayMethod) {
  const r = getRide(ride);
  if (r) saveRide({ ...r, paidVia });
}

const KEY = "fairride.rides";

export function loadRides(): Record<string, SavedRide> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}

export function saveRide(r: SavedRide) {
  try {
    const all = loadRides();
    all[r.pkg.ride] = r;
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {}
}

export function getRide(ride: string): SavedRide | undefined {
  return loadRides()[ride];
}

export function downloadJson(name: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

export const won = (n: number) => `₩${Math.round(n).toLocaleString("ko-KR")}`;
