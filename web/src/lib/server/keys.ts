import "server-only";
import fs from "node:fs";
import path from "node:path";
import { AnchorProvider, Program, type Idl } from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey, SystemProgram, Transaction, VersionedTransaction } from "@solana/web3.js";
import idl from "@/idl/fairride.json";
import type { Fairride } from "@/idl/fairride";

function loadKey(envJson: string, envPath: string): Keypair {
  const json = process.env[envJson];
  if (json) return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(json)));
  const p = process.env[envPath];
  if (!p) throw new Error(`${envJson} 또는 ${envPath} 환경변수가 필요합니다`);
  const raw = fs.readFileSync(path.resolve(process.cwd(), p), "utf8");
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw)));
}

export const env = {
  rpc: process.env.FAIRRIDE_RPC ?? "http://127.0.0.1:8899",
  cluster: process.env.FAIRRIDE_CLUSTER ?? "localnet",
  programId: process.env.FAIRRIDE_PROGRAM_ID ?? (idl as { address: string }).address,
};

let cache: { relayer: Keypair; authority: Keypair } | null = null;
export function keys() {
  cache ??= {
    relayer: loadKey("RELAYER_SECRET", "RELAYER_KEYPAIR_PATH"),
    authority: loadKey("AUTHORITY_SECRET", "AUTHORITY_KEYPAIR_PATH"),
  };
  return cache;
}

export function serverProgram(signer: Keypair) {
  const conn = new Connection(env.rpc, "confirmed");
  // anchor의 Wallet 클래스는 Next 번들(브라우저 엔트리)에 없어서 직접 만든다.
  const sign = <T extends Transaction | VersionedTransaction>(tx: T): T => {
    if (tx instanceof VersionedTransaction) tx.sign([signer]);
    else tx.partialSign(signer);
    return tx;
  };
  const wallet = {
    publicKey: signer.publicKey,
    payer: signer,
    signTransaction: async <T extends Transaction | VersionedTransaction>(tx: T) => sign(tx),
    signAllTransactions: async <T extends Transaction | VersionedTransaction>(txs: T[]) => txs.map(sign),
  };
  const provider = new AnchorProvider(conn, wallet, { commitment: "confirmed" });
  const program = new Program<Fairride>({ ...(idl as Idl), address: env.programId } as never, provider);
  return { conn, program };
}

let configReady = false;
/** 판정 권한자 설정 계정이 없으면 만든다(relayer가 admin). */
export async function ensureConfig() {
  if (configReady) return;
  const { relayer, authority } = keys();
  const { conn, program } = serverProgram(relayer);
  const [config] = PublicKey.findProgramAddressSync([Buffer.from("config")], new PublicKey(env.programId));
  if (!(await conn.getAccountInfo(config))) {
    await program.methods
      .initConfig(authority.publicKey)
      .accountsPartial({ admin: relayer.publicKey })
      .rpc();
  }
  configReady = true;
}

export const SYSTEM_PROGRAM = SystemProgram.programId;
