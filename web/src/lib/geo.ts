import type { Place } from "./places";

// 부산과 바로 옆 생활권을 감싸는 사각형
const BOX = { w: 128.74, s: 34.88, e: 129.32, n: 35.4 };
export const nearBusan = (p: { lat: number; lng: number }) =>
  p.lng >= BOX.w && p.lng <= BOX.e && p.lat >= BOX.s && p.lat <= BOX.n;

interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: Record<string, string | number | undefined>;
}

/** Photon 응답 → 부산 안의 장소만. 시계외 할증을 계산하지 않으므로 부산 밖은 뺀다. */
export function toPlaces(features: PhotonFeature[]): Place[] {
  const out: Place[] = [];
  for (const f of features) {
    const p = f.properties;
    if (![p.city, p.state, p.county].some((v) => /Busan|부산/.test(String(v ?? "")))) continue;
    const name = String(p.name ?? [p.housenumber, p.street].filter(Boolean).join(" "));
    if (!name) continue;
    const area = [p.street, p.district].filter((v) => v && v !== name).join(", ");
    const [lng, lat] = f.geometry.coordinates;
    const id = `osm-${p.osm_type}${p.osm_id}`;
    if (!out.some((x) => x.id === id)) out.push({ id, en: name, ko: area, lat, lng });
  }
  return out;
}

/** 검색어만 보낸다. ko면 현지 이름(한글)으로 받는다. 내 위치(GPS)는 보내지 않고 부산 시내 고정점 기준으로 찾는다. */
export async function searchBusan(q: string, signal: AbortSignal, lang: "en" | "ko" = "en"): Promise<Place[]> {
  const u = new URLSearchParams({
    q, limit: "8", lang: lang === "ko" ? "default" : "en", lat: "35.16", lon: "129.07", bbox: `${BOX.w},${BOX.s},${BOX.e},${BOX.n}`,
  });
  const r = await fetch(`https://photon.komoot.io/api/?${u}`, { signal, referrerPolicy: "no-referrer" });
  if (!r.ok) throw new Error(`search ${r.status}`);
  return toPlaces((await r.json()).features ?? []);
}

// 오류 메시지는 화면 언어로 바꾸도록 코드(no-geo/outside/inaccurate/denied/failed)로 던진다.
export function currentPlace(): Promise<Place> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("no-geo"));
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => {
        const p = { id: "here", en: "My current location", ko: "현재 위치", lat: c.latitude, lng: c.longitude };
        if (!nearBusan(p)) reject(new Error("outside"));
        else if (c.accuracy > 200) reject(new Error("inaccurate"));
        else resolve(p);
      },
      (e) => reject(new Error(e.code === 1 ? "denied" : "failed")),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  });
}
