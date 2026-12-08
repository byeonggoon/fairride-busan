import { NextResponse } from "next/server";
import { Connection, PublicKey, Transaction } from "@solana/web3.js";
import { env, keys } from "@/lib/server/keys";

// 수수료 대납. fairride 프로그램 명령만, 한 트랜잭션에 최대 4개까지 서명해 준다.
// relayer 키는 fee payer와 계정 렌트 지불(fee_payer 계정)로만 쓰여야 한다.
export async function POST(req: Request) {
  try {
    const { tx: b64 } = (await req.json()) as { tx: string };
    const tx = Transaction.from(Buffer.from(b64, "base64"));
    const { relayer } = keys();
    const programId = new PublicKey(env.programId);

    if (!tx.feePayer?.equals(relayer.publicKey)) throw new Error("fee payer mismatch");
    if (tx.instructions.length === 0 || tx.instructions.length > 4) throw new Error("bad instruction count");
    for (const ix of tx.instructions) {
      if (!ix.programId.equals(programId)) throw new Error("only fairride instructions are relayed");
    }

    tx.partialSign(relayer);
    if (!tx.verifySignatures()) throw new Error("missing signatures");

    const conn = new Connection(env.rpc, "confirmed");
    const sig = await conn.sendRawTransaction(tx.serialize(), { skipPreflight: false });
    await conn.confirmTransaction(sig, "confirmed");
    return NextResponse.json({ signature: sig });
  } catch (e) {
    const msg = (e as Error).message ?? String(e);
    return NextResponse.json({ error: msg.slice(0, 500) }, { status: 400 });
  }
}
