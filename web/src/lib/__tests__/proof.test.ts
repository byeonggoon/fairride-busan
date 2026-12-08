import { describe, it, expect } from "vitest";
import { proofGrade, stampProgress } from "../proof";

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
