# FairRide Busan (페어라이드 부산)

Tamper-proof taxi evidence for foreign tourists in Busan, anchored on Solana.

**Live demo (Solana devnet):** https://fairride-busan.vercel.app
Busan Blockchain Hackathon 2026 · Track 02 Solana Venture

## What it does

부산시는 "영수증이 없어도 탑승 시간과 차량번호만 있으면 운행기록을 찾아 처분할 수 있다"고 밝혔습니다. 한국어 번호판을 못 읽고 곧 출국하는 외국인 관광객은 바로 그 두 가지를 모릅니다.

1. **Lock** — 택시에 타면 차량번호와 목적지를 넣습니다. 차량번호는 직접 입력하거나, 번호판 사진·택시 앱 배차 화면 캡처를 올리면 폰 안에서 읽습니다. 택시 안 QR 스티커 스캔(`/qr`에서 생성, `/ride?plate=`로 자동 입력)은 추후 택시 배포와 함께 지원할 예정입니다. 부산시 요금 고시로 정상 요금 범위를 계산하고, 그 순간을 Solana에 고정합니다.
2. **Ride** — GPS 원본은 폰에만 남고, 1분마다 구간 머클 루트(솔트 해시)만 체인에 이어 붙입니다.
3. **Verdict** — 내릴 때 청구 금액을 넣으면 과다 청구 여부를 판정하고, 시청이 운행기록을 찾을 수 있는 한국어 신고서와 검증 QR을 만듭니다.
4. **Refund help** — 시청 신고는 기사 처분용이라 환불이 따로 필요합니다. 결제수단(Uber·다른 앱·카드·현금)을 고르면 환불을 요청할 곳을 안내하고, 앱 고객센터나 카드사에 붙여 넣을 영문 환불 요청서(`/refund`)를 만듭니다. 환불을 보장하지는 않습니다.
5. **City** — 시청 담당자는 증거 파일을 다시 해시해 체인과 맞춰 보고, 권한 키로 판정을 기록합니다.

관광객은 가입·지갑·코인이 필요 없습니다. 키는 브라우저가 만들고 수수료는 서버(relayer)가 대납합니다. 운행 1건 비용은 약 0.001 SOL입니다.

| Setup | Verdict | Korean report |
|---|---|---|
| ![setup](pitch/setup-c.png) | ![verdict](pitch/verdict-c.png) | ![report](pitch/report-c.png) |

## Repository

```
fairride/   Anchor program (Rust) + integration tests
  programs/fairride/src/lib.rs   open_ride / checkpoint / close_ride / register_driver /
                                 driver_cosign / file_dispute / resolve_dispute
web/        Next.js app (passenger PWA, verify page, city dashboard, API relay)
  src/lib/fare.ts       Busan taxi fare rules (부산시 고시 제2023-183호: night / out-of-city / combined surcharges)
  src/lib/busan.ts      Busan boundary (OSM, ODbL) and out-of-city surcharge logic
  src/lib/evidence.ts   hash rules, identical to on-chain: chain = sha256(chain ‖ root)
  src/lib/plate.ts      on-device license plate OCR (tesseract.js)
  src/lib/chain.ts      browser client (passenger key in localStorage, fees via /api/relay)
  src/app/api/          relay / resolve / config server routes
FAIRRIDE.md  product spec, statistics and sources
research/    domain, fare-rule and legal research behind the design
pitch/       pitch script and screenshots
```

Program ID (devnet): `f9cyZ7MFRDGhS3cTag161Y8DJYV1YU4dQb8bGPms7f5`

## Run locally

Requirements: Rust + Solana CLI, Anchor 0.31.0 (via `avm`), Node 20+.

```bash
# program
cd fairride && npm install
anchor build
anchor test            # 6 integration tests on a local validator

# local validator with the program loaded
solana-test-validator --reset --bpf-program f9cyZ7MFRDGhS3cTag161Y8DJYV1YU4dQb8bGPms7f5 fairride/target/deploy/fairride.so

# web
cd web && npm install
npx vitest run         # 41 fare / hash / plate / refund / proof unit tests
npm run dev -- -p 3809 # /ride, /verify, /city, /report, /refund, /qr
```

The web app needs a relayer keypair (pays fees) and a city-authority keypair (records verdicts). Generate your own with `solana-keygen new` — no keys are included in this repository. `web/.env.local`:

```bash
FAIRRIDE_RPC=http://127.0.0.1:8899        # or https://api.devnet.solana.com
FAIRRIDE_CLUSTER=localnet                 # or devnet
RELAYER_KEYPAIR_PATH=.keys/relayer.json   # or RELAYER_SECRET='[...]'
AUTHORITY_KEYPAIR_PATH=.keys/authority.json  # or AUTHORITY_SECRET='[...]'
```

## Privacy and legal design

- Raw GPS and salts never leave the passenger's phone; only salted hashes go on-chain.
- Drivers are never rated publicly by plate number. Driver profiles are opt-in wallets only.
- No money moves through the app, so no payment or FX licensing is involved.

Details: [research/fairride-legal.md](research/fairride-legal.md)
