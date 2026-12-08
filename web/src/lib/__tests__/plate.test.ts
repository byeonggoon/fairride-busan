import { describe, expect, it } from "vitest";
import { parsePlates } from "../plate";

describe("parsePlates", () => {
  it("영업용 번호판 (지역 포함)", () => {
    expect(parsePlates("부산 32 바 1234")).toEqual(["부산 32바 1234"]);
  });
  it("택시가 아닌 글자는 잡음으로 버림", () => {
    expect(parsePlates("123넌2223")).toEqual([]);
  });
  it("OCR 오인식 보정과 잡음", () => {
    expect(parsePlates("TAXI\n부산 3Z바 l234 ~")).toEqual(["부산 32바 1234"]);
  });
  it("번호가 없으면 빈 배열", () => {
    expect(parsePlates("개인택시 TAXI")).toEqual([]);
  });
  it("옛 2단 번호판은 줄이 갈려도 읽음", () => {
    expect(parsePlates("부산 32\n바 1234")).toEqual(["부산 32바 1234"]);
  });
});

describe("택시 앱 캡처 화면", () => {
  const screen = [
    "12:30 5G",
    "Your taxi is arriving in 3 min",
    "Kim Driver ★4.9",
    "White Sonata",
    "32바 1234",
    "Pickup: Haeundae Beach 1",
    "Fare estimate ₩8,000 - ₩9,500",
  ].join("\n");
  it("시각·요금·다른 글자 사이에서 차량번호만 뽑음", () => {
    expect(parsePlates(screen)).toEqual(["32바 1234"]);
  });
  it("지역명이 붙은 표기", () => {
    expect(parsePlates("Car: 부산32바1234 (Sonata)")).toEqual(["부산 32바 1234"]);
  });
  it("다른 숫자에 붙은 번호는 오인하지 않음", () => {
    expect(parsePlates("Order 1232바12345")).toEqual([]);
  });
});
