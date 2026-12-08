import { describe, expect, it } from "vitest";
import { boundaryDistM, busanFare, inBusan } from "../busan";
import { fareFromTrack, haversineM, judge, type TrackPoint } from "../fare";
import { demoTrack } from "../places";

const DAY = Date.UTC(2026, 11, 2, 5, 0, 0); // KST 14:00
function line(a: { lat: number; lng: number }, b: { lat: number; lng: number }, mps = 12): TrackPoint[] {
  const n = Math.round(haversineM(a, b) / (mps * 5));
  return Array.from({ length: n + 1 }, (_, i) => ({ lat: a.lat + ((b.lat - a.lat) * i) / n, lng: a.lng + ((b.lng - a.lng) * i) / n, t: DAY + i * 5000 }));
}
const STN = { lat: 35.1151, lng: 129.0422 };

describe("부산 경계", () => {
  it("부산 안: 해변(바다 쪽 GPS 포함)·공항·기장·가덕도", () => {
    for (const p of [[35.1587, 129.1604], [35.157, 129.1605], [35.1731, 128.9465], [35.2445, 129.2222], [35.05, 128.83]]) {
      expect(inBusan({ lat: p[0], lng: p[1] })).toBe(true);
    }
  });
  it("부산 밖: 김해시청·양산·울산·서울", () => {
    for (const p of [[35.2285, 128.8894], [35.335, 129.0372], [35.5384, 129.3114], [37.56, 126.97]]) {
      expect(inBusan({ lat: p[0], lng: p[1] })).toBe(false);
    }
  });
  it("공항은 경계에서 충분히 떨어져 있다", () => {
    expect(boundaryDistM({ lat: 35.1731, lng: 128.9465 })).toBeGreaterThan(1000);
  });
});

describe("busanFare", () => {
  it("부산 안 운행은 예전 계산과 같다 (데모 경로)", () => {
    const t = demoTrack(DAY);
    expect(busanFare(t)).toEqual(fareFromTrack(t));
  });
  it("부산역 → 울산: 시계외 할증이 붙고, 정상 요금은 정상으로 판정", () => {
    const t = line(STN, { lat: 35.5384, lng: 129.3114 });
    const f = busanFare(t);
    expect(f.outsideM).toBeGreaterThan(10000);
    expect(f.max).toBeGreaterThan(fareFromTrack(t).max);
    expect(judge(f.max, f.max)).toBe("fair");
  });
  it("경계 바로 근처에서 내리면 할증 없음~있음 사이를 정상 범위로 본다", () => {
    // 김해시청 방향 직선에서 경계를 처음 넘는 점 바로 뒤에서 멈춘다
    const full = line(STN, { lat: 35.2285, lng: 128.8894 });
    const k = full.findIndex((p) => !inBusan(p));
    const t = full.slice(0, k + 1);
    const f = busanFare(t);
    const none = fareFromTrack(t);
    expect(f.min).toBe(none.min);
    expect(f.max).toBeGreaterThanOrEqual(none.max);
  });
});
