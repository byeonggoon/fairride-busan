// 환불 요청용 영문 요약. 페어라이드는 돈을 다루지 않으므로 '요청'만 돕고 환불을 약속하지 않는다.
// 결제수단은 증거 패키지(해시 대상) 밖에 따로 저장한다.

export type PayMethod = "uber" | "app" | "card" | "cash";
export const PAY_METHODS: PayMethod[] = ["uber", "app", "card", "cash"];

export interface RefundFacts {
  plate: string;
  pickupAt: string; // 표시용 문자열(KST)
  dropoffAt: string;
  destination: string;
  charged: number;
  fairMin: number;
  fairMax: number;
  distanceKm?: number;
  minutes?: number;
  paidVia?: PayMethod;
  memo?: string;
  rideAccount: string;
  verifyUrl: string;
}

/** 정상 상한을 넘은 금액. 요청액을 보수적으로 잡으려고 상한 기준으로 뺀다. */
export function overchargeAmount(charged: number, fairMax: number): number {
  return Math.max(0, Math.round(charged - fairMax));
}

const krw = (n: number) => `KRW ${Math.round(n).toLocaleString("en-US")}`;

export const PAY_LABEL_EN: Record<PayMethod, string> = {
  uber: "Card via Uber app",
  app: "Card via another taxi app (K.ride, Kakao T, etc.)",
  card: "Card paid in the taxi",
  cash: "Cash",
};

/** 앱 고객센터·카드사 양식에 그대로 붙여 넣을 영문 텍스트. */
export function refundText(f: RefundFacts): string {
  const over = overchargeAmount(f.charged, f.fairMax);
  const lines = [
    "Taxi overcharge in Busan, Korea: refund request",
    "",
    `I was charged ${krw(f.charged)} for a taxi ride in Busan. The fair fare for the route actually driven, under Busan City's official taxi fare notice (No. 2023-183), is ${krw(f.fairMin)} to ${krw(f.fairMax)}.`,
    `I am requesting a refund of ${krw(over)}, the amount above the fair maximum.`,
    "",
    `Taxi plate: ${f.plate}`,
    `Pick-up: ${f.pickupAt}`,
    `Drop-off: ${f.dropoffAt}`,
    `Destination: ${f.destination}`,
  ];
  if (f.distanceKm !== undefined && f.minutes !== undefined) lines.push(`Distance and time: ${f.distanceKm.toFixed(2)} km, ${f.minutes} min`);
  if (f.paidVia) lines.push(`Paid by: ${PAY_LABEL_EN[f.paidVia]}`);
  if (f.memo) lines.push(`Passenger note: ${f.memo}`);
  lines.push(
    "",
    `The ride's start, GPS checkpoints and end were recorded on the Solana blockchain at the time of the ride and cannot be changed afterwards. Ride record: ${f.rideAccount}`,
    `Anyone can re-check the evidence file at ${f.verifyUrl}`,
  );
  return lines.join("\n");
}
