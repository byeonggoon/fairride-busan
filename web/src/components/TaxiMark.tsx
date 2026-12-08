// 로고 속 택시와 같은 모양(노란 차체·검은 외곽선·하늘색 창·체커 무늬)에 판정 표시를 더한 그림.
// fair: 초록 체크, check: 노란 물음표, overcharge: 지붕 경고등이 빨갛게 켜지고 느낌표.
// 색만으로 뜻을 전하지 않도록 기호(✓ ? !)와 대체 텍스트를 함께 쓴다.
export type TaxiState = "fair" | "check" | "overcharge";

const INK = "#141414";

export function TaxiMark({ state, size = 72, label, badge = true }: { state: TaxiState; size?: number; label: string; badge?: boolean }) {
  const roof = state === "overcharge" ? "#EF2B2B" : "#FFE9A8";
  return (
    <svg role={label ? "img" : undefined} aria-label={label || undefined} aria-hidden={label ? undefined : true} width={size} height={size * 0.82} viewBox="0 0 128 105" className="block overflow-visible">
      {/* 경고등 빛줄기 (과다 청구일 때만, 깜빡임) */}
      {state === "overcharge" && (
        <g className="taxi-alert" stroke="#EF2B2B" strokeWidth="4" strokeLinecap="round">
          <line x1="64" y1="3" x2="64" y2="-4" />
          <line x1="48" y1="9" x2="42" y2="3" />
          <line x1="80" y1="9" x2="86" y2="3" />
          <line x1="43" y1="19" x2="35" y2="17" />
          <line x1="85" y1="19" x2="93" y2="17" />
        </g>
      )}
      {/* 지붕 표시등 */}
      <rect x="54" y="10" width="20" height="13" rx="4" fill={roof} stroke={INK} strokeWidth="3.5" />
      {/* 위쪽 차체(지붕선·창) */}
      <path d="M30 50 L42 27 Q44 24 48 24 L80 24 Q84 24 86 27 L98 50 Z" fill="#F7B500" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M38 48 L47 31 L61 31 L61 48 Z" fill="#8CCBF0" />
      <path d="M67 48 L67 31 L81 31 L90 48 Z" fill="#8CCBF0" />
      {/* 아래 차체 */}
      <rect x="8" y="48" width="112" height="32" rx="12" fill="#FBC21D" stroke={INK} strokeWidth="4" />
      <rect x="8" y="68" width="112" height="12" rx="6" fill="#E9A800" opacity="0.55" />
      <rect x="44" y="56" width="9" height="4" rx="2" fill={INK} />
      <rect x="75" y="56" width="9" height="4" rx="2" fill={INK} />
      {/* 체커 무늬 */}
      <g fill={INK}>
        <rect x="56" y="62" width="4" height="4" /><rect x="64" y="62" width="4" height="4" />
        <rect x="60" y="66" width="4" height="4" /><rect x="68" y="66" width="4" height="4" />
      </g>
      {/* 바퀴 */}
      <circle cx="34" cy="82" r="13" fill="#2B2B2B" stroke={INK} strokeWidth="3" />
      <circle cx="34" cy="82" r="5.5" fill="#B8C0C8" />
      <circle cx="94" cy="82" r="13" fill="#2B2B2B" stroke={INK} strokeWidth="3" />
      <circle cx="94" cy="82" r="5.5" fill="#B8C0C8" />
      {/* 판정 배지 */}
      {badge && state === "fair" && (
        <g>
          <circle cx="108" cy="30" r="17" fill="#16A34A" stroke="#fff" strokeWidth="4" />
          <path d="M99.5 30.5 L105.5 36.5 L117 24.5" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
      {badge && state === "check" && (
        <g>
          <circle cx="108" cy="30" r="17" fill="#F59E0B" stroke="#fff" strokeWidth="4" />
          <text x="108" y="38" textAnchor="middle" fontSize="24" fontWeight="900" fill={INK} fontFamily="Arial, sans-serif">?</text>
        </g>
      )}
      {badge && state === "overcharge" && (
        <g>
          <circle cx="108" cy="30" r="17" fill="#DC2626" stroke="#fff" strokeWidth="4" />
          <rect x="105.5" y="19" width="5" height="14" rx="2.5" fill="#fff" />
          <circle cx="108" cy="39" r="3" fill="#fff" />
        </g>
      )}
    </svg>
  );
}
