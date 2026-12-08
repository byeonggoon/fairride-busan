"use client";
import { useEffect, useState } from "react";
import { PLACES, type Place } from "@/lib/places";
import { currentPlace, searchBusan } from "@/lib/geo";
import { ChevronDown, Crosshair, Pin } from "@/components/Icons";
import { placeName, useLang } from "@/lib/i18n";

export default function PlacePicker({ label, value, onPick, allowHere }: {
  label: string; value: Place; onPick: (p: Place) => void; allowHere?: boolean;
}) {
  const { lang, t } = useLang();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Place[]>([]);
  const [status, setStatus] = useState<"" | "searching" | "none" | "error">("");
  const [locating, setLocating] = useState(false);
  const [err, setErr] = useState("");
  const term = q.trim();

  useEffect(() => {
    if (term.length < 2) return;
    const ac = new AbortController();
    const id = setTimeout(() => {
      setStatus("searching");
      searchBusan(term, ac.signal, lang)
        .then((r) => { if (!ac.signal.aborted) { setHits(r); setStatus(r.length ? "" : "none"); } })
        .catch(() => { if (!ac.signal.aborted) setStatus("error"); });
    }, 450);
    return () => { clearTimeout(id); ac.abort(); };
  }, [term, lang]);

  function change(v: string) { setQ(v); setHits([]); setStatus(""); }
  function pick(p: Place) { onPick(p); setOpen(false); change(""); setErr(""); }

  async function here() {
    setErr(""); setLocating(true);
    try { pick(await currentPlace()); }
    catch (e) { const c = (e as Error).message; setErr(t.geo[c] ?? t.geo.failed); }
    finally { setLocating(false); }
  }

  const low = term.toLowerCase();
  const presets = PLACES.filter((p) => !low || p.en.toLowerCase().includes(low) || p.ko.includes(term));
  const row = "flex min-h-11 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[15px] transition-colors hover:bg-[var(--chip)] focus-visible:bg-[var(--chip)]";
  const item = (p: Place) => (
    <button key={p.id} type="button" className={row} onClick={() => pick(p)}>
      <span>{placeName(lang, p).main}{placeName(lang, p).sub && <span className="ml-1.5 text-sm text-[var(--muted)]">{placeName(lang, p).sub}</span>}</span>
    </button>
  );

  return (
    <div>
      <span className="text-sm font-bold">{label}</span>
      <button type="button" aria-label={`${label}: ${placeName(lang, value).main}`} aria-expanded={open} onClick={() => setOpen(!open)}
        className="field mt-1.5 flex cursor-pointer items-center justify-between gap-2 text-left">
        <span className="flex min-w-0 items-center gap-2">
          {value.id === "here" ? <Crosshair size={16} className="shrink-0 text-[var(--accent-fg)]" /> : <Pin size={16} className="shrink-0 text-[var(--muted)]" />}
          <span className="truncate">{placeName(lang, value).main}</span>
        </span>
        <ChevronDown size={18} className={`chev shrink-0 text-[var(--muted)] ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="pop panel mt-1.5 p-2 shadow-lg shadow-black/5">
          <input type="search" name={`${label.toLowerCase()}-search`} autoComplete="off" value={q} onChange={(e) => change(e.target.value)} aria-label={`${label}: ${t.searchPh}`} placeholder={t.searchPh}
            className="field" />
          <div className="mt-1 max-h-64 overflow-y-auto" aria-live="polite">
            {allowHere && !term && (
              <button type="button" disabled={locating} onClick={here} className={`${row} font-bold text-[var(--accent-fg)]`}>
                <Crosshair size={16} />{locating ? t.finding : t.useHere}
              </button>
            )}
            {err && <p className="px-3 py-1 text-sm text-[var(--danger-fg)]">{err}</p>}
            {presets.map(item)}
            {hits.map(item)}
            {status === "searching" && <p className="px-3 py-2 text-sm text-[var(--muted)]">{t.searching}</p>}
            {status === "none" && !presets.length && <p className="px-3 py-2 text-sm text-[var(--muted)]">{t.noMatch}</p>}
            {status === "error" && <p className="px-3 py-2 text-sm text-[var(--danger-fg)]">{t.searchDown}</p>}
          </div>
          <p className="px-1 pt-2 text-xs leading-relaxed text-[var(--muted)]">{t.searchNote}</p>
        </div>
      )}
    </div>
  );
}
