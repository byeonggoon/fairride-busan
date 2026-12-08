"use client";
import { useRef, useState } from "react";
import { parsePlates } from "@/lib/plate";
import { Camera } from "@/components/Icons";
import { useLang } from "@/lib/i18n";

// 번호판 사진 → 폰 안에서 OCR (사진은 서버로 보내지 않음)
type Mode = "line" | "block" | "sparse";
type Shot = { canvas: HTMLCanvasElement; mode: Mode };
async function prepare(file: File): Promise<Shot[]> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
  const gray = document.createElement("canvas");
  gray.width = w; gray.height = h;
  const g = gray.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(bmp, 0, 0, w, h);
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  let min = 255, max = 0;
  for (let i = 0; i < d.length; i += 4) {
    const v = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    d[i] = d[i + 1] = d[i + 2] = v;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const k = 255 / Math.max(1, max - min);
  for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = (d[i] - min) * k;
  g.putImageData(img, 0, 0);
  const out: Shot[] = [];
  const plate = yellowPlate(bmp, w, h);
  if (plate) {
    const bin = binarize(plate);
    // 1단 번호판은 한 줄, 옛 2단 번호판(위: 부산 32 / 아래: 바 1234)은 여러 줄로 읽는다
    out.push({ canvas: plate, mode: "line" }, { canvas: bin, mode: "line" }, { canvas: plate, mode: "block" }, { canvas: bin, mode: "block" });
  }
  out.push({ canvas: gray, mode: "sparse" });
  // 번호판이 작게 찍힌 경우: 가운데를 잘라 2배로 키운 버전
  for (const [fx, fy] of [[0.5, 0.5], [0.7, 0.6]]) {
    const cw = w * fx, ch = h * fy;
    const c = document.createElement("canvas");
    c.width = Math.round(cw * 2); c.height = Math.round(ch * 2);
    const cx = c.getContext("2d")!;
    cx.imageSmoothingQuality = "high";
    cx.drawImage(gray, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, c.width, c.height);
    out.push({ canvas: c, mode: "sparse" }, { canvas: binarize(c), mode: "sparse" });
  }
  return out;
}

// 택시(영업용) 번호판은 노란 바탕: 노란 영역을 찾아 기울기를 바로잡고 잘라 확대
function yellowPlate(bmp: ImageBitmap, w: number, h: number): HTMLCanvasElement | null {
  const src = document.createElement("canvas");
  src.width = w; src.height = h;
  const sx = src.getContext("2d", { willReadFrequently: true })!;
  sx.drawImage(bmp, 0, 0, w, h);
  const d = sx.getImageData(0, 0, w, h).data;
  const xs: number[] = [], ys: number[] = [];
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
    const i = (y * w + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2];
    if (r > 130 && g > 100 && r - b > 70 && g - b > 50 && Math.abs(r - g) < 90) { xs.push(x); ys.push(y); }
  }
  if (xs.length < (w * h) / 4 / 500) return null;
  const n = xs.length;
  let cx = 0, cy = 0;
  for (let i = 0; i < n; i++) { cx += xs[i]; cy += ys[i]; }
  cx /= n; cy /= n;
  let m20 = 0, m02 = 0, m11 = 0;
  for (let i = 0; i < n; i++) { const dx = xs[i] - cx, dy = ys[i] - cy; m20 += dx * dx; m02 += dy * dy; m11 += dx * dy; }
  const th = 0.5 * Math.atan2(2 * m11, m20 - m02), cos = Math.cos(th), sin = Math.sin(th);
  const us: number[] = [], vs: number[] = [];
  for (let i = 0; i < n; i++) { const dx = xs[i] - cx, dy = ys[i] - cy; us.push(cos * dx + sin * dy); vs.push(-sin * dx + cos * dy); }
  us.sort((a, b) => a - b); vs.sort((a, b) => a - b);
  const pct = (a: number[], q: number) => a[Math.min(a.length - 1, Math.max(0, Math.floor(a.length * q)))];
  let u0 = pct(us, 0.01), u1 = pct(us, 0.99), v0 = pct(vs, 0.01), v1 = pct(vs, 0.99);
  const pu = -(u1 - u0) * 0.02, pv = -(v1 - v0) * 0.08; // 테두리선을 잘라냄
  u0 -= pu; u1 += pu; v0 -= pv; v1 += pv;
  if (v1 - v0 < 8 || u1 - u0 < (v1 - v0) * 1.5) return null; // 번호판 모양(가로로 긴)이 아님
  const k = 160 / (v1 - v0);
  const out = document.createElement("canvas");
  out.width = Math.round((u1 - u0) * k); out.height = Math.round((v1 - v0) * k);
  const o = out.getContext("2d", { willReadFrequently: true })!;
  o.imageSmoothingQuality = "high";
  o.setTransform(k * cos, -k * sin, k * sin, k * cos, -k * (cos * cx + sin * cy) - k * u0, -k * (-sin * cx + cos * cy) - k * v0);
  o.drawImage(src, 0, 0);
  o.setTransform(1, 0, 0, 1, 0, 0);
  const img = o.getImageData(0, 0, out.width, out.height), p = img.data;
  for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
  o.putImageData(img, 0, 0);
  return out;
}

// Otsu 이진화: 노란 바탕·검은 글자를 흑백으로 분리
function binarize(src: HTMLCanvasElement) {
  const c = document.createElement("canvas");
  c.width = src.width; c.height = src.height;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.drawImage(src, 0, 0);
  const img = x.getImageData(0, 0, c.width, c.height), d = img.data;
  const hist = new Array(256).fill(0);
  for (let i = 0; i < d.length; i += 4) hist[d[i] | 0]++;
  const total = d.length / 4;
  let sum = 0; for (let t = 0; t < 256; t++) sum += t * hist[t];
  let sB = 0, wB = 0, best = 0, th = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t]; if (!wB) continue;
    const wF = total - wB; if (!wF) break;
    sB += t * hist[t];
    const v = wB * wF * (sB / wB - (sum - sB) / wF) ** 2;
    if (v > best) { best = v; th = t; }
  }
  for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = d[i] > th ? 255 : 0;
  x.putImageData(img, 0, 0);
  return c;
}

export default function PlatePhoto({ onPlate }: { onPlate: (p: string) => void }) {
  const { t } = useLang();
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<"" | "reading" | "fail">("");
  const [choices, setChoices] = useState<string[]>([]);

  async function onFile(f: File | undefined) {
    if (!f) return;
    setState("reading");
    setChoices([]);
    try {
      const { createWorker, PSM } = await import("tesseract.js");
      const worker = await createWorker("kor");
      const found: string[] = [];
      const psm = { line: PSM.SINGLE_LINE, block: PSM.SINGLE_BLOCK, sparse: PSM.SPARSE_TEXT };
      for (const { canvas, mode } of await prepare(f)) {
        await worker.setParameters({ tessedit_pageseg_mode: psm[mode] });
        const { data } = await worker.recognize(canvas);
        for (const p of parsePlates(data.text)) if (!found.includes(p)) found.push(p);
        if (found.length) break;
      }
      await worker.terminate();
      if (!found.length) return setState("fail");
      setState("");
      if (found.length === 1) onPlate(found[0]);
      else setChoices(found);
    } catch {
      setState("fail");
    } finally {
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="mt-3">
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={state === "reading"}
        className="btn btn-ghost w-full text-[15px] text-[var(--accent-fg)]"
      >
        <Camera size={18} />
        {state === "reading" ? t.photoReading : t.photoBtn}
      </button>
      {state === "fail" && <p role="alert" className="mt-1.5 text-sm text-[var(--danger-fg)]">{t.photoFail}</p>}
      {choices.length > 1 && (
        <div className="mt-2 flex flex-wrap gap-2">
          <span className="w-full text-sm text-[var(--muted)]">{t.photoPick}</span>
          {choices.map((c) => (
            <button key={c} type="button" onClick={() => { onPlate(c); setChoices([]); }} className="btn num min-h-10 rounded-full bg-[var(--chip)] px-3.5 text-sm">{c}</button>
          ))}
        </div>
      )}
      <p className="mt-1.5 text-sm text-[var(--muted)]">{t.photoNote}</p>
    </div>
  );
}
