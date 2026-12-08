import { describe, it, expect } from "vitest";
import { countStamps, proofGrade, stampProgress } from "../proof";

describe("금액 증빙 등급", () => {
  it("사진 해시가 있으면 결제수단과 무관하게 사진 등급", () => {
    expect(proofGrade("ab".repeat(32), "cash")).toBe("photo");
  });
  it("사진 없이 카드·앱·우버 결제면 결제 기록 대조 등급", () => {
    expect(proofGrade(undefined, "card")).toBe("payment");
    expect(proofGrade(undefined, "uber")).toBe("payment");
  });
  it("현금이거나 결제수단을 모르면 승객 진술만", () => {
    expect(proofGrade(undefined, "cash")).toBe("statement");
    expect(proofGrade(undefined, undefined)).toBe("statement");
  });
});

describe("정상 운행 스탬프", () => {
  it("5개마다 혜택 1번, 나머지는 칸에 채움", () => {
    expect(stampProgress(0)).toEqual({ filled: 0, rewards: 0 });
    expect(stampProgress(4)).toEqual({ filled: 4, rewards: 0 });
    expect(stampProgress(5)).toEqual({ filled: 0, rewards: 1 });
    expect(stampProgress(7)).toEqual({ filled: 2, rewards: 1 });
  });
});

describe("스탬프 세기 규칙", () => {
  const day = (d: number, h = 3) => Date.UTC(2026, 11, d, h) / 1000; // KST 정오 무렵
  it("정상·과다 청구·신고·처분 운행 모두 1개씩", () => {
    expect(countStamps([
      { status: "closed", checkpoints: 16, startTs: day(5) },
      { status: "disputed", checkpoints: 16, startTs: day(6) },
      { status: "upheld", checkpoints: 16, startTs: day(7) },
    ])).toBe(3);
  });
  it("진행 중, 3분 미만, 시청이 허위로 기각한 운행은 제외", () => {
    expect(countStamps([
      { status: "open", checkpoints: 16, startTs: day(5) },
      { status: "closed", checkpoints: 2, startTs: day(6) },
      { status: "dismissed", checkpoints: 16, startTs: day(7) },
    ])).toBe(0);
  });
  it("같은 날(KST)은 2개까지", () => {
    const r = { status: "closed", checkpoints: 16 };
    expect(countStamps([{ ...r, startTs: day(8, 1) }, { ...r, startTs: day(8, 2) }, { ...r, startTs: day(8, 3) }])).toBe(2);
  });
  it("KST 자정을 넘기면 다른 날", () => {
    const r = { status: "closed", checkpoints: 16 };
    // 12/8 14:30 UTC = 12/8 23:30 KST, 12/8 15:30 UTC = 12/9 00:30 KST
    expect(countStamps([{ ...r, startTs: day(8, 1) }, { ...r, startTs: day(8, 2) }, { ...r, startTs: Date.UTC(2026, 11, 8, 15, 30) / 1000 }])).toBe(3);
  });
});
