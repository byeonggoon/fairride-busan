import { NextResponse } from "next/server";
import { env, keys, ensureConfig } from "@/lib/server/keys";

export async function GET() {
  try {
    await ensureConfig();
    return NextResponse.json({
      rpc: env.rpc,
      cluster: env.cluster,
      programId: env.programId,
      relayer: keys().relayer.publicKey.toBase58(),
      authority: keys().authority.publicKey.toBase58(),
    });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
