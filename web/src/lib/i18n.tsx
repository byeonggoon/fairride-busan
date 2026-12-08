"use client";
// 관광객 화면(홈·운행)용 한/영 전환. 담당자 화면(검증·시청·리포트)은 한국어 고정.
import { createContext, useContext, useEffect, useState } from "react";
import type { Place } from "./places";
import type { PayMethod } from "./refund";

export type Lang = "en" | "ko";

const en = {
  langName: "English",
  // 홈
  heroTitle: "Busan City can act on a taxi overcharge — if it knows the time and the plate.",
  heroBody: "FairRide locks both the moment you get in, checks the fare against Busan's official rates, and seals the proof on Solana so no one can change it.",
  ctaRide: "I'm in a taxi",
  qrHint: "Type the plate or snap a photo. Coming soon: scan a FairRide QR in the taxi to fill it in.",
  verify: "Verify evidence",
  verifySub: "증거 검증",
  city: "City officer",
  citySub: "시청 담당자",
  howTitle: "How it works",
  step1: ["Lock the plate and time", "Type or snap the plate. About 10 seconds."],
  step2: ["Ride as usual", "Your GPS stays on your phone. A fingerprint of the route is sealed every minute."],
  step3: ["Check the fare", "Enter what you paid. Overcharged? Get a Korean report for the city."],
  whyTitle: "Why it matters",
  facts: [
    ["#1", "Taxis are the top complaint from foreign visitors in Busan (70 of 239 in 2025).", "Korea Tourism Data Lab"],
    ["1,007", "taxi overcharge complaints in Busan in 11 months (Oct 2024 – Aug 2025), all passengers.", "Busan City Council audit 2025"],
    ["3.1%", "of foreign-visitor overcharge complaints in Seoul ended in a penalty (204 of 6,481).", "Seoul City"],
  ],
  sealed: "Sealed on Solana",
  // 운행 준비
  setupTitle: ["Got in a taxi?", "Lock the ride in 10 seconds."],
  plateLabel: "Taxi plate number",
  plateSub: "차량번호",
  photoBtn: "Plate photo or taxi-app screenshot",
  photoReading: "Reading the plate on your phone…",
  photoFail: "Couldn't read it. Try a closer photo, a screenshot showing the plate number, or type it in.",
  photoPick: "Which one is it?",
  photoNote: "Booked with a taxi app? Upload the screenshot that shows the car's plate. Read on your phone, never uploaded.",
  qrFilled: "Filled from the taxi's QR code. Check it matches the car.",
  from: "From",
  to: "To",
  searchPh: "Search hotel, sight, address in Busan",
  useHere: "Use my current location",
  finding: "Finding you…",
  searching: "Searching…",
  noMatch: "No match in Busan. Try the English or Korean name.",
  searchDown: "Search isn't available now. Pick a listed place.",
  searchNote: "Only search words are sent (Photon, OpenStreetMap). Never your GPS.",
  geo: {
    "no-geo": "This browser has no location access.",
    outside: "You don't seem to be in Busan. Pick a place instead.",
    inaccurate: "Location isn't accurate enough. Try again or pick a place.",
    denied: "Location permission is off. Pick a place instead.",
    failed: "Couldn't get your location. Try again or pick a place.",
  } as Record<string, string>,
  fareTitle: "Fair fare for this trip",
  fareNote: (km: string) => `About ${km} km on Busan's official rates, night surcharge included.`,
  modeGroup: "Ride mode",
  demo: "Demo replay",
  live: "Live GPS",
  demoNote: "Replays a ride from Haeundae to Gwangalli.",
  liveNote: "Records your ride with this phone's GPS.",
  start: "Lock & start ride",
  startNote: "GPS stays on your phone. No wallet, no sign-up.",
  serverDown: "Server not ready:",
  errPlate: "Enter the taxi plate number first.",
  errSame: "From and To are the same place.",
  busyOpen: "Locking ride on Solana…",
  // 운행 중·도착
  distance: "Distance",
  fairSoFar: "Fair so far",
  sealedStat: "Sealed",
  min: (n: number) => `${n} min`,
  arrived: "I've arrived",
  chargedLabel: "How much did the driver charge?",
  chargedSub: "청구 금액",
  memoLabel: "Anything else?",
  optional: "Optional",
  memoPh: "Meter off, asked for USD, paid cash…",
  check: "Check my fare",
  errAmount: "Enter the amount the driver charged.",
  busyClose: "Checking the fare and locking the result…",
  // 결과
  vFair: "Fair fare",
  vCheck: "Worth checking",
  vOver: "Overcharged",
  fairRange: "Fair range",
  youPaid: "You paid",
  rangeLine: "Fair range for your actual route:",
  timesOver: (x: string) => `That's ${x}× the upper bound.`,
  file: "Create complaint evidence",
  busyFile: "Sealing your evidence…",
  filedSeal: "Evidence sealed on Solana",
  filedBody: "Busan City can find the driver's own meter record with the time and plate you locked. Submit the Korean report to the Tourist Complaint Center (call 1330) or attach it to your complaint.",
  report: "Korean report",
  evidenceFile: "Evidence file",
  refundTitle: "Get your money back",
  refundIntro: "The city complaint can penalise the driver, but it does not refund you. A refund has to be asked from whoever took your payment. How did you pay?",
  payLabel: { uber: "Uber", app: "Other app", card: "Card", cash: "Cash" } as Record<PayMethod, string>,
  payHow: {
    uber: "Open Uber, go to Help, choose this trip and report a fare problem. Uber asks for the meter amount you saw and proof: paste the English summary and attach the Korean report.",
    app: "K.ride and Kakao T say fare disputes are between you and the driver, and they do not change fares themselves. Ask your card issuer to dispute the charge, and file the city complaint too.",
    card: "Contact your card issuer and dispute the charge as an overcharge. Rules and time limits differ by issuer, so do it soon. Paste the English summary as your explanation.",
    cash: "Cash can't be reversed through a card or an app. File the city complaint (call 1330) with the Korean report. Whether you get money back depends on the driver and the city.",
  } as Record<PayMethod, string>,
  refundNote: "FairRide does not handle money and cannot promise a refund.",
  refundDoc: "English refund request",
  cosign: "Driver scans to co-sign (demo)",
  busyCosign: "Driver co-signing…",
  cosigned: (n: number) => `Fair ride recorded. This driver now has ${n} verified fair ride(s). No name or licence number is published.`,
  chargedHonest: "Enter exactly what you paid. It is sealed on Solana, and the city checks it against the taxi's own meter and payment records.",
  stampHint: "Every completed ride earns a stamp, fair fare or not.",
  receiptLabel: "Photo of the meter or receipt",
  receiptWhy: "Makes a complaint stronger if the fare is wrong.",
  receiptBtn: "Take photo",
  receiptDone: "Photo fingerprint ready. The photo stays on your phone.",
  agree: "I entered the amount I actually paid. False reports may carry legal liability, and a report the city rejects as false loses its stamp.",
  stampTitle: "Ride stamps",
  stampNotEarned: "This ride did not add a stamp (rides under 3 minutes and more than 2 a day don't count).",
  stampBody: (n: number, k: number) => `${n} stamp(s) on Solana. Collect ${k} for a Busan partner perk (planned with Busan City). One per real ride, up to 2 a day. Stamps can't be bought or sold.`,
  stampLoading: "Counting your stamps on Solana…",
  stampNftNote: "NFT model preview. It can't be sold or transferred, and holds no plate number or GPS. Minting is planned.",
  proofs: "On-chain proofs",
  opensExplorer: "opens explorer",
  sigLabel: {
    "Ride locked": "Ride locked",
    "Ride closed": "Ride closed",
    "Complaint evidence sealed": "Complaint evidence sealed",
    "Driver co-signed": "Driver co-signed",
    Checkpoint: "Checkpoint",
  } as Record<string, string>,
};

export type Dict = typeof en;

const ko: Dict = {
  langName: "한국어",
  heroTitle: "탄 시각과 차량번호만 알면, 부산시는 택시 바가지를 처분할 수 있습니다.",
  heroBody: "페어라이드는 택시에 타는 순간 이 두 가지를 고정하고, 부산시 공식 요금과 비교해, 누구도 고칠 수 없게 솔라나에 증거를 봉인합니다.",
  ctaRide: "지금 택시 탔어요",
  qrHint: "차량번호를 입력하거나 번호판을 찍으세요. 차 안 페어라이드 QR 스캔은 추후 지원 예정입니다.",
  verify: "증거 검증",
  verifySub: "Verify evidence",
  city: "시청 담당자",
  citySub: "City officer",
  howTitle: "이렇게 작동해요",
  step1: ["차량번호와 시각 고정", "번호판을 입력하거나 찍으세요. 10초면 됩니다."],
  step2: ["평소처럼 타기", "GPS는 폰에만 남습니다. 1분마다 경로의 지문만 봉인됩니다."],
  step3: ["요금 확인", "낸 금액을 입력하세요. 바가지면 시청에 낼 한국어 신고서가 나옵니다."],
  whyTitle: "왜 필요한가요",
  facts: [
    ["1위", "부산 외국인 관광객 불편 신고 중 택시가 가장 많습니다(2025년 239건 중 70건).", "한국관광 데이터랩"],
    ["1,007건", "부산 택시 부당요금 신고, 11개월간(2024.10–2025.8) 전체 승객 기준.", "부산시의회 행정사무감사 2025"],
    ["3.1%", "서울 외국인 부당요금 신고 중 처분까지 간 비율(6,481건 중 204건).", "서울시"],
  ],
  sealed: "솔라나에 봉인",
  setupTitle: ["택시 타셨나요?", "10초 만에 운행을 고정하세요."],
  plateLabel: "차량번호",
  plateSub: "Taxi plate",
  photoBtn: "번호판 사진 또는 택시 앱 캡처",
  photoReading: "폰에서 번호판을 읽는 중…",
  photoFail: "읽지 못했습니다. 더 가까이 찍거나, 차량번호가 보이는 캡처를 올리거나, 직접 입력하세요.",
  photoPick: "어느 번호인가요?",
  photoNote: "택시 앱으로 불렀다면 차량번호가 보이는 화면을 캡처해 올리세요. 사진은 폰 안에서만 읽고 올리지 않습니다.",
  qrFilled: "택시 QR에서 차량번호를 채웠습니다. 차와 같은지 확인하세요.",
  from: "출발",
  to: "도착",
  searchPh: "부산의 호텔, 명소, 주소 검색",
  useHere: "현재 위치 사용",
  finding: "위치 찾는 중…",
  searching: "검색 중…",
  noMatch: "부산에서 찾지 못했습니다. 한글이나 영어 이름으로 다시 검색하세요.",
  searchDown: "지금은 검색할 수 없습니다. 목록에서 고르세요.",
  searchNote: "검색어만 보냅니다(Photon, OpenStreetMap). GPS는 보내지 않습니다.",
  geo: {
    "no-geo": "이 브라우저는 위치를 쓸 수 없습니다.",
    outside: "부산이 아닌 것 같습니다. 목록에서 장소를 고르세요.",
    inaccurate: "위치가 정확하지 않습니다. 다시 시도하거나 장소를 고르세요.",
    denied: "위치 권한이 꺼져 있습니다. 목록에서 장소를 고르세요.",
    failed: "위치를 가져오지 못했습니다. 다시 시도하거나 장소를 고르세요.",
  },
  fareTitle: "이 구간 정상 요금",
  fareNote: (km: string) => `약 ${km}km, 부산시 공식 요금 기준(심야 할증 포함).`,
  modeGroup: "운행 방식",
  demo: "데모 재생",
  live: "실제 GPS",
  demoNote: "해운대에서 광안리까지 녹화된 운행을 재생합니다.",
  liveNote: "이 폰의 GPS로 실제 운행을 기록합니다.",
  start: "고정하고 출발",
  startNote: "GPS는 폰에만 남습니다. 지갑도, 가입도 필요 없습니다.",
  serverDown: "서버 준비 안 됨:",
  errPlate: "차량번호를 먼저 입력하세요.",
  errSame: "출발지와 도착지가 같습니다.",
  busyOpen: "솔라나에 운행 고정 중…",
  distance: "거리",
  fairSoFar: "지금까지 정상 요금",
  sealedStat: "봉인",
  min: (n: number) => `${n}분`,
  arrived: "도착했어요",
  chargedLabel: "기사님이 얼마를 받았나요?",
  chargedSub: "Charged",
  memoLabel: "더 남길 말",
  optional: "선택",
  memoPh: "미터기 안 켬, 달러 요구, 현금 결제…",
  check: "요금 확인",
  errAmount: "청구된 금액을 입력하세요.",
  busyClose: "요금 확인하고 결과 고정 중…",
  vFair: "정상 요금",
  vCheck: "확인 필요",
  vOver: "과다 청구",
  fairRange: "정상 범위",
  youPaid: "낸 금액",
  rangeLine: "실제 경로 기준 정상 범위:",
  timesOver: (x: string) => `상한의 ${x}배입니다.`,
  file: "신고 증거 만들기",
  busyFile: "증거 봉인 중…",
  filedSeal: "솔라나에 증거 봉인됨",
  filedBody: "고정한 시각과 차량번호로 부산시가 기사의 미터 기록을 찾을 수 있습니다. 한국어 신고서를 관광불편신고센터(1330)에 내거나 신고에 첨부하세요.",
  report: "한국어 신고서",
  evidenceFile: "증거 파일",
  refundTitle: "돈 돌려받기",
  refundIntro: "시청 신고는 기사를 처분할 뿐, 환불 절차가 아닙니다. 환불은 결제를 받은 곳에 따로 요청해야 합니다. 어떻게 결제했나요?",
  payLabel: { uber: "Uber", app: "다른 앱", card: "카드", cash: "현금" },
  payHow: {
    uber: "Uber 앱 도움말에서 이 여정을 고르고 요금 문제를 신고하세요. Uber는 하차 때 본 미터 금액과 증빙을 요구하니, 영문 요약을 붙여 넣고 한국어 신고서를 첨부하세요.",
    app: "K.ride·카카오 T는 요금 분쟁은 기사와 직접 하라고 하며, 요금을 직접 조정하지 않습니다. 카드사에 결제 이의를 제기하고, 시청 신고도 함께 하세요.",
    card: "카드사에 과다 청구로 결제 이의를 제기하세요. 규정과 기한은 카드사마다 다르니 빨리 하세요. 영문 요약을 설명으로 붙여 넣으면 됩니다.",
    cash: "현금은 카드나 앱으로 되돌릴 수 없습니다. 한국어 신고서로 시청에 신고하세요(1330). 돈을 돌려받을지는 기사와 시청 처리에 달려 있습니다.",
  },
  refundNote: "페어라이드는 돈을 다루지 않아 환불을 약속할 수 없습니다.",
  refundDoc: "영문 환불 요청서",
  cosign: "기사 QR 서명 (데모)",
  busyCosign: "기사 서명 중…",
  cosigned: (n: number) => `정상 운행으로 기록했습니다. 이 기사의 확인된 정상 운행은 ${n}건입니다. 이름이나 자격번호는 공개하지 않습니다.`,
  chargedHonest: "실제 낸 금액 그대로 넣으세요. 금액은 솔라나에 고정되고, 시청이 택시 미터·결제 기록과 대조합니다.",
  stampHint: "정상 요금이든 아니든, 운행을 마치면 스탬프를 받습니다.",
  receiptLabel: "미터기·영수증 사진",
  receiptWhy: "요금이 잘못됐을 때 신고 증거가 강해집니다.",
  receiptBtn: "사진 찍기",
  receiptDone: "사진 지문(해시)을 준비했습니다. 사진은 폰에만 남습니다.",
  agree: "실제로 낸 금액을 입력했습니다. 허위 신고는 법적 책임을 질 수 있고, 시청이 허위로 판정하면 그 운행의 스탬프도 사라집니다.",
  stampTitle: "운행 스탬프",
  stampNotEarned: "이번 운행은 스탬프에 더해지지 않았습니다(3분 미만 운행, 하루 2개 초과는 세지 않음).",
  stampBody: (n: number, k: number) => `솔라나에 스탬프 ${n}개. ${k}개를 모으면 부산 제휴처 혜택(부산시와 협의 예정). 실제 운행마다 1개, 하루 2개까지. 사고팔 수 없습니다.`,
  stampLoading: "솔라나에서 스탬프를 세는 중…",
  stampNftNote: "NFT 모델 미리보기입니다. 사고팔거나 넘길 수 없고, 차량번호·GPS는 담지 않습니다. 발행은 예정입니다.",
  proofs: "온체인 증명",
  opensExplorer: "탐색기에서 열기",
  sigLabel: {
    "Ride locked": "운행 고정",
    "Ride closed": "운행 종료",
    "Complaint evidence sealed": "신고 증거 봉인",
    "Driver co-signed": "기사 서명",
    Checkpoint: "체크포인트",
  },
};

const DICT: Record<Lang, Dict> = { en, ko };
const KEY = "fairride.lang";

const Ctx = createContext<{ lang: Lang; t: Dict; setLang: (l: Lang) => void }>({ lang: "en", t: en, setLang: () => {} });

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  useEffect(() => {
    const saved = localStorage.getItem(KEY);
    const l: Lang = saved === "ko" || saved === "en" ? saved : navigator.languages?.some((x) => x.startsWith("ko")) ? "ko" : "en";
    setLangState(l);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  function setLang(l: Lang) {
    setLangState(l);
    try { localStorage.setItem(KEY, l); } catch {}
  }
  return <Ctx.Provider value={{ lang, t: DICT[lang], setLang }}>{children}</Ctx.Provider>;
}

export const useLang = () => useContext(Ctx);

/** 서명 라벨("Checkpoint 3" 등)을 현재 언어로 */
export function sigText(t: Dict, label: string) {
  const m = label.match(/^Checkpoint (\d+)$/);
  return m ? `${t.sigLabel.Checkpoint} ${m[1]}` : t.sigLabel[label] ?? label;
}

/** 장소 이름: 한국어면 고정 장소는 한글 이름을 앞에 */
export function placeName(lang: Lang, p: Place): { main: string; sub: string } {
  const preset = !p.id.startsWith("osm-");
  if (lang === "ko" && preset && p.ko) return { main: p.ko, sub: p.id === "here" ? "" : p.en };
  return { main: p.en, sub: p.id === "here" ? "" : p.ko };
}

export function LangToggle() {
  const { lang, setLang } = useLang();
  return (
    <div role="group" aria-label="Language / 언어" className="no-print inline-flex rounded-full bg-[var(--chip)] p-0.5 text-sm font-bold">
      {(["en", "ko"] as const).map((l) => (
        <button key={l} type="button" lang={l} aria-pressed={lang === l} onClick={() => setLang(l)}
          className={`btn min-h-10 rounded-full px-3.5 text-sm ${lang === l ? "bg-[var(--card)] text-[var(--ink)] shadow-sm" : "text-[var(--muted)]"}`}>
          {l === "en" ? "EN" : "한"}
        </button>
      ))}
    </div>
  );
}
