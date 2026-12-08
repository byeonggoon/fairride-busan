import { describe, expect, it } from "vitest";
import { nearBusan, toPlaces } from "../geo";

const f = (properties: Record<string, string | number>) => ({ geometry: { coordinates: [129.1, 35.2] as [number, number] }, properties });

describe("geo", () => {
  it("부산 밖 결과와 이름 없는 결과를 빼고 중복을 합친다", () => {
    const hit = f({ osm_type: "W", osm_id: 1, name: "BIFC", street: "Munhyeon-ro", city: "Busan" });
    const r = toPlaces([hit, hit, f({ osm_type: "W", osm_id: 2, name: "X", city: "Gimhae" }), f({ osm_type: "W", osm_id: 3, city: "Busan" })]);
    expect(r).toEqual([{ id: "osm-W1", en: "BIFC", ko: "Munhyeon-ro", lat: 35.2, lng: 129.1 }]);
  });
  it("서울은 부산 근처가 아니다", () => {
    expect(nearBusan({ lat: 37.56, lng: 126.97 })).toBe(false);
    expect(nearBusan({ lat: 35.1587, lng: 129.1604 })).toBe(true);
  });
});
