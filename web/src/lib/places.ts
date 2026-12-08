import type { TrackPoint } from "./fare";

export interface Place {
  id: string;
  en: string;
  ko: string;
  lat: number;
  lng: number;
}

// 외국인 관광객이 택시를 많이 타는 곳. 좌표는 대표 지점(정확한 승차장 아님).
export const PLACES: Place[] = [
  { id: "haeundae", en: "Haeundae Beach", ko: "해운대해수욕장", lat: 35.1587, lng: 129.1604 },
  { id: "gwangalli", en: "Gwangalli Beach", ko: "광안리해수욕장", lat: 35.1532, lng: 129.1186 },
  { id: "seomyeon", en: "Seomyeon", ko: "서면", lat: 35.1578, lng: 129.0599 },
  { id: "busan-stn", en: "Busan Station", ko: "부산역", lat: 35.1151, lng: 129.0422 },
  { id: "cruise", en: "Busan Port Int'l Passenger Terminal", ko: "부산항 국제여객터미널", lat: 35.1186, lng: 129.0503 },
  { id: "gamcheon", en: "Gamcheon Culture Village", ko: "감천문화마을", lat: 35.0975, lng: 129.0106 },
  { id: "nampo", en: "Nampo-dong / Jagalchi", ko: "남포동·자갈치", lat: 35.0968, lng: 129.0305 },
  { id: "gimhae", en: "Gimhae Int'l Airport", ko: "김해국제공항", lat: 35.1731, lng: 128.9465 },
];

export const placeById = (id: string) => PLACES.find((p) => p.id === id)!;

// 해운대 → 광안리 데모 경로. 실제 도로를 따라 찍은 대략의 경유점(해운대로·수영로 방면).
const HAEUNDAE_TO_GWANGALLI: [number, number][] = [
  [35.1587, 129.1604],
  [35.1613, 129.1588],
  [35.1631, 129.1561],
  [35.1639, 129.1512],
  [35.1655, 129.1452],
  [35.1683, 129.1393],
  [35.1694, 129.1338],
  [35.1689, 129.1291],
  [35.1663, 129.1251],
  [35.1628, 129.1222],
  [35.1592, 129.1201],
  [35.1558, 129.1192],
  [35.1532, 129.1186],
];

/**
 * 경유점을 5초 간격 GPS 점으로 바꾼다. 신호 대기·정체를 흉내 내려고
 * 일부 구간은 시속 8km(저속), 나머지는 시속 35km로 달린다.
 */
export function demoTrack(startMs: number): TrackPoint[] {
  const pts: TrackPoint[] = [];
  const stepS = 5;
  let t = startMs;
  for (let i = 1; i < HAEUNDAE_TO_GWANGALLI.length; i++) {
    const [aLat, aLng] = HAEUNDAE_TO_GWANGALLI[i - 1];
    const [bLat, bLng] = HAEUNDAE_TO_GWANGALLI[i];
    const dLat = (bLat - aLat) * 111_000;
    const dLng = (bLng - aLng) * 91_100;
    const meters = Math.hypot(dLat, dLng);
    const kmh = i % 4 === 0 ? 8 : 35;
    const steps = Math.max(1, Math.round(meters / ((kmh / 3.6) * stepS)));
    for (let s = 0; s < steps; s++) {
      const f = s / steps;
      pts.push({ lat: aLat + (bLat - aLat) * f, lng: aLng + (bLng - aLng) * f, t });
      t += stepS * 1000;
    }
  }
  const [lLat, lLng] = HAEUNDAE_TO_GWANGALLI[HAEUNDAE_TO_GWANGALLI.length - 1];
  pts.push({ lat: lLat, lng: lLng, t });
  return pts;
}
