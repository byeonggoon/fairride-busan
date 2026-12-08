// 허위 금액 대응과 정상 운행 보상.
// - 청구 금액은 승객 주장이다. 체인은 시각·경로만 증명하고, 금액은 시청이 택시 운행·결제 기록과 대조한다.
// - 그래서 신고서에 금액을 뒷받침하는 증빙이 무엇인지 등급으로 적어, 시청이 먼저 볼 신고를 고르게 한다.
// - 정상 운행 스탬프 = 기사가 공동 서명한 정상 운행 수(체인에서 셈, 사고팔 수 없음).
import type { PayMethod } from "./refund";

export type ProofGrade = "photo" | "payment" | "statement";

/** 사진(미터기·영수증 해시 봉인) > 카드·앱 결제(결제 기록 대조 가능) > 승객 진술만. */
export function proofGrade(receiptHash: string | undefined, paidVia: PayMethod | undefined): ProofGrade {
  if (receiptHash) return "photo";
  if (paidVia && paidVia !== "cash") return "payment";
  return "statement";
}

export const PROOF_KO: Record<ProofGrade, string> = {
  photo: "미터기·영수증 사진 있음 (사진 해시를 신고 증거와 함께 봉인, 원본은 승객 폰)",
  payment: "카드·앱 결제 (결제 기록과 대조 가능)",
  statement: "승객 진술만 (사진·결제 기록 없음, 택시 운행 기록으로 확인 필요)",
};

/** 스탬프 몇 개마다 혜택으로 바꾸는지(혜택은 부산시·제휴처와 협의 예정). */
export const STAMPS_PER_REWARD = 5;

export function stampProgress(n: number): { filled: number; rewards: number } {
  const rewards = Math.floor(n / STAMPS_PER_REWARD);
  return { filled: n - rewards * STAMPS_PER_REWARD, rewards };
}

/** 사진 바이트의 sha256(hex). 사진은 서버로 보내지 않는다. */
export async function fileSha256(f: Blob): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", await f.arrayBuffer());
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
}
