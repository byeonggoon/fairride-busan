// 정상 운행 스탬프 NFT 모델(미리보기). 우표처럼 가장자리가 뚫린 원형 도장 + 가운데 택시 로고.
// 번호마다 부산 상징 4색을 돌려 쓴다. 차량번호·좌표는 그리지 않는다(메타데이터에도 넣지 않음).
const COLORS = ["#004098", "#0086CD", "#601986", "#E4007F"];

export interface StampInfo {
  no: number; // 이 승객의 몇 번째 정상 운행
  route: string; // 예: "Haeundae → Gwangalli"
  date: string; // 예: "2026.12.08"
  km?: number;
}

export function StampNFT({ info, size = 160, logo = "/logo.png" }: { info: StampInfo; size?: number; logo?: string }) {
  const c = COLORS[(info.no - 1) % COLORS.length];
  const top = `top-${info.no}`;
  const bot = `bot-${info.no}`;
  const fit = info.route.length > 18 ? { textLength: 150, lengthAdjust: "spacingAndGlyphs" as const } : {};
  return (
    <svg viewBox="0 0 240 240" width={size} height={size} role="img" aria-label={`Fair ride stamp No.${info.no}, ${info.route}, ${info.date}`} className="block shrink-0">
      <defs>
        {/* 윗호(왼→오, 시계방향)와 아랫호(왼→오, 반시계방향): 둘 다 바로 읽힌다 */}
        <path id={top} d="M 34 120 A 86 86 0 0 1 206 120" />
        <path id={bot} d="M 26 120 A 94 94 0 0 0 214 120" />
      </defs>
      {/* 우표 테두리: 색 원 위에 바탕색 점선으로 구멍을 낸다 */}
      <circle cx="120" cy="120" r="116" fill={c} />
      <circle cx="120" cy="120" r="116" fill="none" stroke="#FFFFFF" strokeWidth="9" strokeDasharray="0.1 12.1" strokeLinecap="round" />
      <circle cx="120" cy="120" r="102" fill="#FFFDF8" />
      <circle cx="120" cy="120" r="102" fill="none" stroke={c} strokeWidth="3" />
      <text fill={c} fontFamily="'JetBrains Mono', ui-monospace, monospace" fontSize="13" fontWeight="700" letterSpacing="2" textAnchor="middle">
        <textPath href={`#${top}`} startOffset="50%">FAIRRIDE BUSAN · FAIR RIDE</textPath>
      </text>
      <text fill={c} fontFamily="'JetBrains Mono', ui-monospace, monospace" fontSize="10" fontWeight="700" letterSpacing="3" textAnchor="middle">
        <textPath href={`#${bot}`} startOffset="50%">· SOLANA ·</textPath>
      </text>
      <image href={logo} x="88" y="66" width="64" height="64" />
      <text x="120" y="152" textAnchor="middle" fill="#0D1B2E" fontFamily="'Noto Sans KR', system-ui, sans-serif" fontSize="12.5" fontWeight="700" {...fit}>{info.route}</text>
      <text x="120" y="169" textAnchor="middle" fill="#55657A" fontFamily="'JetBrains Mono', ui-monospace, monospace" fontSize="11">{info.date}{info.km ? ` · ${info.km.toFixed(1)}km` : ""}</text>
      <rect x="86" y="178" width="68" height="20" rx="10" fill={c} />
      <text x="120" y="192" textAnchor="middle" fill="#FFFFFF" fontFamily="'JetBrains Mono', ui-monospace, monospace" fontSize="11.5" fontWeight="700">No.{String(info.no).padStart(4, "0")}</text>
    </svg>
  );
}
