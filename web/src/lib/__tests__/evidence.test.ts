import { describe, it, expect } from "vitest";
import { commitHash, chunkRoot, extendChain, recomputeChain, newSalt, toHex, canonical, type RideStart } from "../evidence";

const start: RideStart = {
  plate: "부산 30바 0000",
  pickup: { lat: 35.1587, lng: 129.1604 },
  dropoff: { lat: 35.1532, lng: 129.1186, label: "광안리" },
  startedAt: 1764640000000,
  estMin: 7400,
  estMax: 10300,
};
const chunks = [
  [{ lat: 35.1587, lng: 129.1604, t: 1 }, { lat: 35.158, lng: 129.159, t: 2 }],
  [{ lat: 35.157, lng: 129.15, t: 3 }],
];

describe("증거 해시", () => {
  it("한 번에 다시 계산한 체인 = 단계별로 이은 체인", () => {
    const salt = newSalt();
    let chain = commitHash(salt, start);
    for (const c of chunks) chain = extendChain(chain, chunkRoot(salt, c));
    expect(toHex(recomputeChain(salt, start, chunks))).toBe(toHex(chain));
  });
  it("좌표 하나만 바꿔도 체인이 달라진다", () => {
    const salt = newSalt();
    const a = toHex(recomputeChain(salt, start, chunks));
    const tampered = [[{ ...chunks[0][0], lng: 129.1605 }, chunks[0][1]], chunks[1]];
    expect(toHex(recomputeChain(salt, start, tampered))).not.toBe(a);
  });
  it("솔트가 다르면 같은 좌표라도 해시가 다르다", () => {
    expect(toHex(chunkRoot(newSalt(), chunks[0]))).not.toBe(toHex(chunkRoot(newSalt(), chunks[0])));
  });
  it("canonical은 키 순서와 무관", () => {
    expect(canonical({ b: 1, a: [2, { d: 1, c: 2 }] })).toBe(canonical({ a: [2, { c: 2, d: 1 }], b: 1 }));
  });
});
