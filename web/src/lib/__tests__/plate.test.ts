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
});
