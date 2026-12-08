import { describe, it, expect } from "vitest";
import { overchargeAmount, refundText, type RefundFacts } from "../refund";

const base: RefundFacts = {
  plate: "부산 32바 1234",
  pickupAt: "2026-12-02 14:21 KST",
  dropoffAt: "2026-12-02 14:38 KST",
  destination: "Gwangalli Beach",
  charged: 80000,
  fairMin: 8200,
  fairMax: 9000,
  distanceKm: 5.29,
  minutes: 17,
  rideAccount: "TJvvvmA2ATy3A7xxsLDjuSPZzZofpnmeHgNatVnku6v",
  verifyUrl: "https://fairride-busan.vercel.app/verify",
};

describe("환불 요청 요약", () => {
  it("요청액은 정상 상한을 넘은 금액", () => {
    expect(overchargeAmount(80000, 9000)).toBe(71000);
  });

  it("상한 이하면 0원 (음수 없음)", () => {
    expect(overchargeAmount(8000, 9000)).toBe(0);
  });

  it("영문 텍스트에 금액·차량번호·체인 기록이 들어감", () => {
    const s = refundText({ ...base, paidVia: "uber", memo: "Meter showed 80,000" });
    expect(s).toContain("KRW 80,000");
    expect(s).toContain("KRW 8,200 to KRW 9,000");
    expect(s).toContain("refund of KRW 71,000");
    expect(s).toContain("Taxi plate: 부산 32바 1234");
    expect(s).toContain("Paid by: Card via Uber app");
    expect(s).toContain("Passenger note: Meter showed 80,000");
    expect(s).toContain(base.rideAccount);
    expect(s).toContain("5.29 km, 17 min");
  });

  it("선택 항목이 없으면 그 줄을 넣지 않음", () => {
    const s = refundText({ ...base, distanceKm: undefined, minutes: undefined });
    expect(s).not.toContain("Paid by");
    expect(s).not.toContain("Passenger note");
    expect(s).not.toContain("Distance and time");
  });

  it("환불을 약속하는 표현이 없음", () => {
    const s = refundText(base).toLowerCase();
    expect(s).not.toMatch(/guarantee|will be refunded|you will get/);
  });
});
