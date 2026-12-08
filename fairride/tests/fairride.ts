import * as anchor from "@coral-xyz/anchor";
import { Program, BN } from "@coral-xyz/anchor";
import { Keypair, PublicKey } from "@solana/web3.js";
import { expect } from "chai";
import { Fairride } from "../target/types/fairride";
import {
  commitHash,
  chunkRoot,
  recomputeChain,
  newSalt,
  toHex,
  type RideStart,
} from "../../web/src/lib/evidence";

describe("fairride", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = anchor.workspace.fairride as Program<Fairride>;
  const feePayer = provider.wallet.publicKey;

  const rider = Keypair.generate(); // SOL 없음: 수수료는 relayer가 낸다
  const driver = Keypair.generate();
  const authority = Keypair.generate();
  const [configPda] = PublicKey.findProgramAddressSync([Buffer.from("config")], program.programId);

  const ridePda = (id: number) =>
    PublicKey.findProgramAddressSync(
      [Buffer.from("ride"), rider.publicKey.toBuffer(), new BN(id).toArrayLike(Buffer, "le", 8)],
      program.programId,
    )[0];

  const start: RideStart = {
    plate: "부산 30바 0000",
    pickup: { lat: 35.1587, lng: 129.1604 },
    dropoff: { lat: 35.1532, lng: 129.1186, label: "광안리" },
    startedAt: 1764640000000,
    estMin: 7400,
    estMax: 10300,
  };
  const chunks = [
    [
      { lat: 35.1587, lng: 129.1604, t: 1764640000000 },
      { lat: 35.158, lng: 129.159, t: 1764640005000 },
    ],
    [{ lat: 35.157, lng: 129.15, t: 1764640010000 }],
    [{ lat: 35.1532, lng: 129.1186, t: 1764640900000 }],
  ];
  const arr = (u: Uint8Array) => Array.from(u);

  async function openAndRun(id: number, salt: string, charged: number, fairMin: number, fairMax: number) {
    await program.methods
      .openRide(new BN(id), arr(commitHash(salt, start)), start.estMin, start.estMax)
      .accounts({ rider: rider.publicKey, feePayer })
      .signers([rider])
      .rpc();
    for (const c of chunks.slice(0, -1)) {
      await program.methods
        .checkpoint(arr(chunkRoot(salt, c)))
        .accounts({ ride: ridePda(id), rider: rider.publicKey })
        .signers([rider])
        .rpc();
    }
    await program.methods
      .closeRide(arr(chunkRoot(salt, chunks[chunks.length - 1])), charged, fairMin, fairMax)
      .accounts({ ride: ridePda(id), rider: rider.publicKey })
      .signers([rider])
      .rpc();
    return program.account.ride.fetch(ridePda(id));
  }

  it("설정: 판정 권한자 등록", async () => {
    await program.methods.initConfig(authority.publicKey).accounts({ admin: feePayer }).rpc();
    const c = await program.account.config.fetch(configPda);
    expect(c.authority.toBase58()).to.eq(authority.publicKey.toBase58());
  });

  it("바가지 운행: 온체인 체인 = 증거 패키지로 다시 계산한 체인, 과다 청구 판정", async () => {
    const salt = newSalt();
    const ride = await openAndRun(1, salt, 80000, 8000, 10300);
    expect(toHex(Uint8Array.from(ride.chain))).to.eq(toHex(recomputeChain(salt, start, chunks)));
    expect(ride.checkpoints).to.eq(3);
    expect(Object.keys(ride.verdict)[0]).to.eq("overcharge");
    expect(Object.keys(ride.status)[0]).to.eq("closed");
  });

  it("남이 체크포인트를 넣을 수 없다", async () => {
    const intruder = Keypair.generate();
    let failed = false;
    try {
      await program.methods
        .checkpoint(arr(new Uint8Array(32)))
        .accounts({ ride: ridePda(1), rider: intruder.publicKey })
        .signers([intruder])
        .rpc();
    } catch {
      failed = true;
    }
    expect(failed).to.eq(true);
  });

  it("신고 후 권한자만 판정할 수 있다", async () => {
    await program.methods
      .fileDispute(arr(new Uint8Array(32).fill(7)))
      .accounts({ ride: ridePda(1), rider: rider.publicKey })
      .signers([rider])
      .rpc();
    const fake = Keypair.generate();
    let failed = false;
    try {
      await program.methods
        .resolveDispute(true)
        .accounts({ ride: ridePda(1), authority: fake.publicKey })
        .signers([fake])
        .rpc();
    } catch {
      failed = true;
    }
    expect(failed).to.eq(true);
    await program.methods
      .resolveDispute(true)
      .accounts({ ride: ridePda(1), authority: authority.publicKey })
      .signers([authority])
      .rpc();
    const r = await program.account.ride.fetch(ridePda(1));
    expect(Object.keys(r.status)[0]).to.eq("upheld");
  });

  it("정상 운행에 기사가 옵트인 공동 서명하면 페어 운행 +1, 두 번은 불가", async () => {
    const ride = await openAndRun(2, newSalt(), 9000, 8000, 10300);
    expect(Object.keys(ride.verdict)[0]).to.eq("fair");
    await program.methods
      .registerDriver()
      .accounts({ driver: driver.publicKey, feePayer })
      .signers([driver])
      .rpc();
    await program.methods
      .driverCosign()
      .accounts({ ride: ridePda(2), driver: driver.publicKey, rider: rider.publicKey })
      .signers([driver, rider])
      .rpc();
    const [dp] = PublicKey.findProgramAddressSync(
      [Buffer.from("driver"), driver.publicKey.toBuffer()],
      program.programId,
    );
    expect((await program.account.driverProfile.fetch(dp)).fairRides).to.eq(1);
    let failed = false;
    try {
      await program.methods
        .driverCosign()
        .accounts({ ride: ridePda(2), driver: driver.publicKey, rider: rider.publicKey })
        .signers([driver, rider])
        .rpc();
    } catch {
      failed = true;
    }
    expect(failed).to.eq(true);
  });

  it("과다 청구 운행에는 공동 서명할 수 없다", async () => {
    let failed = false;
    try {
      await program.methods
        .driverCosign()
        .accounts({ ride: ridePda(1), driver: driver.publicKey, rider: rider.publicKey })
        .signers([driver, rider])
        .rpc();
    } catch {
      failed = true;
    }
    expect(failed).to.eq(true);
  });
});
