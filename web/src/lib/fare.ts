// 부산 택시 정상 요금 계산기
// 근거: 부산광역시 고시 제2023-183호(2023-06-01 시행) 본문과 붙임 「시계외 할증 적용기준」.
// 고시가 정하지 않은 미터 세부 동작(기본거리 안의 시간요금, 심야 기본요금 할증)은
// 한 값으로 단정하지 않고 범위의 하한·상한으로 나눠 담는다.

export type TaxiClass = "mid" | "deluxe"; // 중형 / 모범·대형

export interface TrackPoint {
  lat: number;
  lng: number;
  t: number; // epoch ms
}

export interface FareRange {
  min: number;
  max: number;
  distanceM: number;
  durationS: number;
  slowS: number;
  outsideM: number;
}

const RATES = {
  mid: { base: 4800, baseM: 2000, unit: 100, unitM: 132, unitS: 33, surcharge: true },
  deluxe: { base: 7500, baseM: 3000, unit: 200, unitM: 140, unitS: 33, surcharge: false },
} as const;

const SLOW_KMH = 15;
const OUTSIDE_RATE = 0.3;

/** 심야 할증률: 23~24시 20%, 00~02시 30%, 02~04시 20%. KST 기준. */
export function nightRate(epochMs: number): number {
  const h = new Date(epochMs + 9 * 3600_000).getUTCHours();
  if (h === 23) return 0.2;
  if (h === 0 || h === 1) return 0.3;
  if (h === 2 || h === 3) return 0.2;
  return 0;
}

/** 복합할증은 덧셈 후 10%p 감산, 최대 50%. 모범·대형은 할증 없음. */
export function surchargeRate(cls: TaxiClass, night: number, outside: boolean): number {
  if (!RATES[cls].surcharge) return 0;
  const out = outside ? OUTSIDE_RATE : 0;
  if (night > 0 && out > 0) return Math.min(night + out - 0.1, 0.5);
  return night + out;
}

export function haversineM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export interface FareOptions {
  cls?: TaxiClass;
  /** 점이 부산 밖이면 true. 시계외 할증은 최종 하차지가 부산 밖일 때만, 마지막 경계 이탈 이후 구간에만 붙는다. 실제 경계는 busan.ts의 busanFare를 쓸 것. */
  isOutside?: (p: { lat: number; lng: number }) => boolean;
}

/**
 * 실제 주행 기록으로 정상 요금 범위를 계산한다.
 * 하한: 기본거리 안의 시간요금 없음, 심야여도 기본요금 할증 없음.
 * 상한: 저속 시간요금을 출발부터 모두 셈, 기본요금에도 심야 할증.
 */
export function fareFromTrack(track: TrackPoint[], opts: FareOptions = {}): FareRange {
  const cls = opts.cls ?? "mid";
  const r = RATES[cls];
  const isOutside = opts.isOutside ?? (() => false);
  if (track.length < 2) {
    return { min: r.base, max: r.base, distanceM: 0, durationS: 0, slowS: 0, outsideM: 0 };
  }
  const dropOutside = isOutside(track[track.length - 1]);
  const startNight = nightRate(track[0].t);
  // 할증은 마지막으로 부산을 벗어난 뒤에만(고시 붙임 사례 3: 잠깐 나갔다 돌아온 구간은 제외).
  // 마지막 "안" 점 다음 구간부터 밖으로 센다. 한 번도 안이 아니었으면 처음부터 밖.
  let lastInside = -1;
  if (dropOutside) {
    for (let i = track.length - 1; i >= 0; i--) {
      if (!isOutside(track[i])) {
        lastInside = i;
        break;
      }
    }
  }

  let dist = 0;
  let slowS = 0;
  let outsideM = 0;
  // 기본거리를 넘긴 뒤의 거리·시간 단위(할증 반영 금액)
  let distFare = 0;
  let timeFareAfterBase = 0;
  let timeFareAll = 0;
  let distAcc = 0; // 기본거리 이후 누적 거리(단위 미만 나머지 포함)
  let timeAccAfter = 0;
  let timeAccAll = 0;

  for (let i = 1; i < track.length; i++) {
    const a = track[i - 1];
    const b = track[i];
    const d = haversineM(a, b);
    const s = Math.max(0, (b.t - a.t) / 1000);
    const kmh = s > 0 ? (d / s) * 3.6 : Infinity;
    const outsideSeg = dropOutside && i > lastInside;
    if (outsideSeg) outsideM += d;
    const rate = 1 + surchargeRate(cls, nightRate(b.t), outsideSeg);

    const before = dist;
    dist += d;
    const slow = kmh < SLOW_KMH;
    if (slow) slowS += s;

    // 거리 단위: 기본거리를 넘은 부분만
    const over = Math.max(0, dist - Math.max(before, r.baseM));
    if (cls === "deluxe" && slow) {
      // 모범·대형은 상호병산: 저속이면 시간만 센다
    } else {
      distAcc += over;
      const units = Math.floor(distAcc / r.unitM);
      distAcc -= units * r.unitM;
      distFare += units * r.unit * rate;
    }

    if (slow) {
      timeAccAll += s;
      const uAll = Math.floor(timeAccAll / r.unitS);
      timeAccAll -= uAll * r.unitS;
      timeFareAll += uAll * r.unit * rate;
      if (dist > r.baseM) {
        timeAccAfter += s;
        const uAfter = Math.floor(timeAccAfter / r.unitS);
        timeAccAfter -= uAfter * r.unitS;
        timeFareAfterBase += uAfter * r.unit * rate;
      }
    }
  }

  const baseLow = r.base;
  const baseHigh = r.base * (1 + surchargeRate(cls, startNight, false));
  const round100 = (x: number) => Math.round(x / 100) * 100;
  return {
    min: round100(baseLow + distFare + timeFareAfterBase),
    max: round100(baseHigh + distFare + timeFareAll),
    distanceM: Math.round(dist),
    durationS: Math.round((track[track.length - 1].t - track[0].t) / 1000),
    slowS: Math.round(slowS),
    outsideM: Math.round(outsideM),
  };
}

/**
 * 탑승 전 예상 요금: 경로 거리·예상 시간만 있을 때.
 * 하한은 정체 없음, 상한은 예상 시간의 40%를 저속 주행으로 본다.
 */
export function estimateFare(
  distanceM: number,
  durationS: number,
  startMs: number,
  cls: TaxiClass = "mid",
): { min: number; max: number } {
  const r = RATES[cls];
  const rate = 1 + surchargeRate(cls, nightRate(startMs), false);
  const over = Math.max(0, distanceM - r.baseM);
  const distFare = Math.floor(over / r.unitM) * r.unit * rate;
  const slowUnits = Math.floor((durationS * 0.4) / r.unitS);
  const round100 = (x: number) => Math.round(x / 100) * 100;
  return {
    min: round100(r.base + distFare),
    max: round100(r.base * rate + distFare + slowUnits * r.unit * rate),
  };
}

export type Verdict = "fair" | "check" | "overcharge";

/** 온체인 판정과 같은 규칙: 상한의 110% 이하 정상, 150% 이하 확인 필요, 초과는 과다 청구. */
export function judge(charged: number, fairMax: number): Verdict {
  if (charged * 100 <= fairMax * 110) return "fair";
  if (charged * 100 <= fairMax * 150) return "check";
  return "overcharge";
}
