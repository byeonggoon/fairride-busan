// 번호판 OCR 결과 텍스트에서 한국 차량번호를 뽑아낸다.
// 택시(영업용)는 바·사·아·자만 쓴다. 예: "부산 32바 1234". 그 외 글자는 OCR 잡음으로 보고 버린다.
const REGIONS = ["서울", "부산", "대구", "인천", "광주", "대전", "울산", "세종", "경기", "강원", "충북", "충남", "전북", "전남", "경북", "경남", "제주"];

// OCR이 숫자를 영문자로 잘못 읽는 경우 보정
const DIGIT_FIX: Record<string, string> = { O: "0", o: "0", D: "0", Q: "0", I: "1", l: "1", "|": "1", "!": "1", Z: "2", S: "5", s: "5", B: "8", G: "6", b: "6", T: "7", g: "9" };

function fixDigits(s: string) {
  return s.replace(/[OoDQIl|!ZSsBGbTg]/g, (c) => DIGIT_FIX[c] ?? c);
}

export function parsePlates(raw: string): string[] {
  const text = fixDigits(raw.replace(/[\s.\-_·,:'"`~]+/g, ""));
  const re = new RegExp(`(${REGIONS.join("|")})?(\\d{2,3})([바사아자])(\\d{4})`, "g");
  const out: string[] = [];
  for (const m of text.matchAll(re)) {
    const [, region, a, h, b] = m;
    // 숫자 앞자리가 3자리인데 지역이 붙은 경우는 드묾 → 그대로 두되 표기만 통일
    const s = `${region ? region + " " : ""}${a}${h} ${b}`;
    if (!out.includes(s)) out.push(s);
  }
  return out;
}
