import { describe, it, expect } from "vitest";
import { fareFromTrack, estimateFare, nightRate, surchargeRate, judge, type TrackPoint } from "../fare";

// 동쪽으로 일정 속도로 달리는 가짜 궤적. 위도 35.16 근처에서 경도 1도 ≈ 91.1km.
function straight(meters: number, mps: number, startMs: number, stepS = 5): TrackPoint[] {
  const pts: TrackPoint[] = [];
  const degPerM = 1 / 91100;
  const steps = Math.round(meters / (mps * stepS));
  for (let i = 0; i <= steps; i++) {
    pts.push({ lat: 35.16, lng: 129.1 + i * mps * stepS * degPerM, t: startMs + i * stepS * 1000 });
  }
  return pts;
}
const DAY = Date.UTC(2026, 11, 2, 5, 0, 0); // KST 14:00
const NIGHT = Date.UTC(2026, 11, 1, 15, 30, 0); // KST 00:30

describe("부산 요금 규칙", () => {
  it("심야 시간대", () => {
    expect(nightRate(DAY)).toBe(0);
    expect(nightRate(NIGHT)).toBe(0.3);
    expect(nightRate(Date.UTC(2026, 11, 1, 14, 30))).toBe(0.2); // KST 23:30
    expect(nightRate(Date.UTC(2026, 11, 1, 18, 30))).toBe(0.2); // KST 03:30
    expect(nightRate(Date.UTC(2026, 11, 1, 19, 30))).toBe(0); // KST 04:30
  });
  it("복합할증은 덧셈 후 10%p 감산, 모범은 할증 없음", () => {
    expect(surchargeRate("mid", 0.3, true)).toBeCloseTo(0.5);
    expect(surchargeRate("mid", 0.2, true)).toBeCloseTo(0.4);
    expect(surchargeRate("mid", 0, true)).toBeCloseTo(0.3);
    expect(surchargeRate("deluxe", 0.3, true)).toBe(0);
  });
});

describe("fareFromTrack", () => {
  it("낮 5km 정속(36km/h): 4,800 + 22단위 = 7,000원", () => {
    const f = fareFromTrack(straight(5000, 10, DAY));
    expect(f.distanceM).toBeGreaterThan(4950);
    expect(f.min).toBe(7000);
    expect(f.max).toBe(7000);
    expect(f.slowS).toBe(0);
  });
  it("심야 00:30이면 거리요금 30% 할증, 상한은 기본요금도 할증", () => {
    const f = fareFromTrack(straight(5000, 10, NIGHT));
    expect(f.min).toBe(7700);
    expect(f.max).toBe(9100);
  });
  it("저속 구간은 시간요금이 붙어 범위가 벌어진다", () => {
    const f = fareFromTrack(straight(5000, 3, DAY)); // 10.8km/h
    expect(f.slowS).toBeGreaterThan(1600);
    expect(f.max).toBeGreaterThan(f.min);
    expect(f.min).toBeGreaterThan(7000);
  });
  it("하차지가 부산 밖이면 경계 이후 구간만 30%", () => {
    const track = straight(6000, 10, DAY);
    const boundaryLng = 129.1 + 4000 / 91100;
    const f = fareFromTrack(track, { isOutside: (p) => p.lng > boundaryLng });
    const inside = fareFromTrack(track);
    expect(f.outsideM).toBeGreaterThan(1900);
    expect(f.min).toBeGreaterThan(inside.min);
    expect(f.min - inside.min).toBeLessThanOrEqual(500); // 약 2km: 15단위 × 100원 × 30% = 450원, 100원 반올림
  });
  it("부산 안에서 내리면 시 밖을 거쳐도 시계외 없음", () => {
    const track = straight(6000, 10, DAY);
    const f = fareFromTrack(track, { isOutside: (p) => p.lng > 129.12 && p.lng < 129.14 });
    expect(f.outsideM).toBe(0);
  });
});

describe("estimateFare / judge", () => {
  it("해운대→광안리 약 5.5km·15분 낮 예상 범위", () => {
    const e = estimateFare(5500, 900, DAY);
    expect(e.min).toBe(7400);
    expect(e.max).toBeGreaterThan(e.min);
    expect(e.max).toBeLessThan(12000);
  });
  it("판정 구간", () => {
    expect(judge(11000, 10000)).toBe("fair");
    expect(judge(14000, 10000)).toBe("check");
    expect(judge(80000, 10000)).toBe("overcharge");
  });
});

describe("시계외 구간 (고시 붙임 사례)", () => {
  // 20km 동쪽 직진. km(p)로 위치를 정한다.
  const track = straight(20000, 10, DAY);
  const km = (p: { lng: number }) => (p.lng - 129.1) * 91.1;
  it("사례 3: 잠깐 나갔다 돌아온 뒤 밖에서 하차하면 마지막 이탈 이후만", () => {
    const back = fareFromTrack(track, { isOutside: (p) => (km(p) > 5 && km(p) < 6) || km(p) > 16 });
    const only = fareFromTrack(track, { isOutside: (p) => km(p) > 16 });
    expect(back.min).toBe(only.min);
    expect(back.outsideM).toBeLessThan(4200);
  });
  it("사례 2·5: 밖을 지나도 부산 안에서 내리면 할증 없음", () => {
    const f = fareFromTrack(track, { isOutside: (p) => km(p) > 5 && km(p) < 15 });
    expect(f.min).toBe(fareFromTrack(track).min);
  });
  it("심야+시계외는 50%를 넘지 않는다", () => {
    const night = fareFromTrack(straight(20000, 10, NIGHT), { isOutside: () => true });
    const day = fareFromTrack(straight(20000, 10, DAY));
    expect(night.min).toBeLessThanOrEqual(Math.round(((day.min - 4800) * 1.5 + 4800) / 100) * 100 + 100);
  });
});
