import { NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import { keys, serverProgram, ensureConfig } from "@/lib/server/keys";

// 데모용 시청 판정. 실제로는 담당자 본인 지갑으로 서명한다.
export async function POST(req: Request) {
  try {
    const { ride, upheld } = (await req.json()) as { ride: string; upheld: boolean };
    await ensureConfig();
    const { authority, relayer } = keys();
    const { program } = serverProgram(relayer);
    const sig = await program.methods
      .resolveDispute(Boolean(upheld))
      .accountsPartial({ ride: new PublicKey(ride), authority: authority.publicKey })
      .signers([authority])
      .rpc();
    return NextResponse.json({ signature: sig });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message.slice(0, 500) }, { status: 400 });
  }
}
