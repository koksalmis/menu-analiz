"use client";

import { useEffect, useRef, useState } from "react";
import type { Analysis, ItemAnalysis } from "@/lib/analysis";
import { describeInsight, fmtMoney, fmtPerGram, t, type ErrorKey, type Lang } from "@/lib/i18n";
import { MAX_IMAGES } from "@/lib/limits";
import { UPLOAD_BUDGET, resizeForUpload } from "@/lib/resize-image";
import { setLang, useLang } from "@/lib/use-lang";
import { QrScanner } from "./qr-scanner";

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; error: ErrorKey }
  | { status: "done"; analysis: Analysis };

type Photo = { file: File; url: string };
type Tab = "photos" | "qr";

export function MenuAnalyzer() {
  const lang = useLang();
  const d = t(lang);
  const [tab, setTab] = useState<Tab>("photos");
  const [state, setState] = useState<State>({ status: "idle" });
  const loading = state.status === "loading";

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  async function submit(request: () => Promise<Response>) {
    setState({ status: "loading" });
    try {
      const res = await request();
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const code = json?.error as ErrorKey | undefined;
        return setState({ status: "error", error: code && code in d.errors ? code : "upstream" });
      }
      setState({ status: "done", analysis: json.analysis });
    } catch {
      setState({ status: "error", error: "network" });
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{d.title}</h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{d.tagline}</p>
        </div>
        <LangSwitch lang={lang} />
      </header>

      <section className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-zinc-100 p-1 text-sm font-medium dark:bg-zinc-900">
          {(["photos", "qr"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              aria-pressed={tab === k}
              className={`rounded-lg py-2 ${tab === k ? "bg-white shadow-sm dark:bg-zinc-800" : "text-zinc-600 dark:text-zinc-400"}`}
            >
              {k === "photos" ? d.tabPhotos : d.tabQr}
            </button>
          ))}
        </div>

        {tab === "photos" ? (
          <PhotosInput
            lang={lang}
            disabled={loading}
            onError={(error) => setState({ status: "error", error })}
            onChange={() => !loading && setState({ status: "idle" })}
            onSubmit={(photos) =>
              submit(async () => {
                const budget = UPLOAD_BUDGET / photos.length;
                const body = new FormData();
                for (const [i, p] of photos.entries()) {
                  const blob = await resizeForUpload(p.file, budget).catch(() => p.file);
                  body.append("image", blob, `menu-${i + 1}.jpg`);
                }
                body.append("lang", lang);
                return fetch("/api/analyze", { method: "POST", body });
              })
            }
          />
        ) : (
          <QrInput
            lang={lang}
            disabled={loading}
            onSubmit={(url) =>
              submit(() =>
                fetch("/api/analyze-url", {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({ url, lang }),
                }),
              )
            }
          />
        )}

        {loading ? <p className="animate-pulse text-sm text-zinc-600 dark:text-zinc-400">{d.analyzing}</p> : null}
        {state.status === "error" ? (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
            {d.errors[state.error]}
          </p>
        ) : null}
      </section>

      {state.status === "done" ? <Results analysis={state.analysis} lang={lang} /> : null}
    </main>
  );
}

const primaryBtn =
  "flex-1 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-40";
const secondaryBtn =
  "flex-1 rounded-xl border border-zinc-300 px-4 py-3 text-sm font-medium hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-700 dark:hover:bg-zinc-900";

function PhotosInput({
  lang,
  disabled,
  onSubmit,
  onError,
  onChange,
}: {
  lang: Lang;
  disabled: boolean;
  onSubmit: (photos: Photo[]) => void;
  onError: (e: ErrorKey) => void;
  onChange: () => void;
}) {
  const d = t(lang);
  const inputRef = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);

  function add(files: File[]) {
    const room = MAX_IMAGES - photos.length;
    if (files.length > room) onError("too_many");
    else onChange();
    const added = files.slice(0, Math.max(0, room)).map((file) => ({ file, url: URL.createObjectURL(file) }));
    setPhotos((prev) => [...prev, ...added]);
  }

  function remove(i: number) {
    URL.revokeObjectURL(photos[i].url);
    setPhotos((prev) => prev.filter((_, j) => j !== i));
    onChange();
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          add(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
      {photos.length > 0 ? (
        <>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {photos.map((p, i) => (
              <div key={p.url} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element -- yerel blob önizlemesi */}
                <img src={p.url} alt="" className="aspect-[3/4] w-full rounded-lg bg-zinc-100 object-cover dark:bg-zinc-900" />
                <span className="absolute left-1 top-1 rounded bg-black/60 px-1.5 text-xs text-white">{i + 1}</span>
                <button
                  type="button"
                  onClick={() => remove(i)}
                  disabled={disabled}
                  aria-label={d.remove}
                  className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-sm text-white"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <p className="text-xs text-zinc-500">{d.photoCount(photos.length, MAX_IMAGES)}</p>
        </>
      ) : null}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={disabled || photos.length >= MAX_IMAGES}
          className={secondaryBtn}
        >
          {photos.length > 0 ? d.addMore : d.pick}
        </button>
        <button
          type="button"
          onClick={() => onSubmit(photos)}
          disabled={disabled || photos.length === 0}
          className={primaryBtn}
        >
          {d.analyze}
        </button>
      </div>
    </>
  );
}

function QrInput({ lang, disabled, onSubmit }: { lang: Lang; disabled: boolean; onSubmit: (url: string) => void }) {
  const d = t(lang);
  const [url, setUrl] = useState("");
  const [scanning, setScanning] = useState(false);
  const [cameraDenied, setCameraDenied] = useState(false);
  const [scanned, setScanned] = useState(false);

  return (
    <>
      {scanning ? (
        <QrScanner
          hint={d.scanning}
          onResult={(text) => {
            setScanning(false);
            setUrl(text);
            setScanned(true);
            onSubmit(text);
          }}
          onError={() => {
            setScanning(false);
            setCameraDenied(true);
          }}
        />
      ) : null}
      <button
        type="button"
        onClick={() => {
          setCameraDenied(false);
          setScanning((s) => !s);
        }}
        disabled={disabled}
        className={secondaryBtn}
      >
        {scanning ? d.stopScan : d.scanQr}
      </button>
      {cameraDenied ? <p className="text-xs text-amber-700 dark:text-amber-400">{d.cameraDenied}</p> : null}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (url.trim()) onSubmit(url.trim());
        }}
      >
        <input
          type="text"
          inputMode="url"
          autoComplete="off"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            setScanned(false);
          }}
          placeholder={d.urlPlaceholder}
          className="min-w-0 flex-[2] rounded-xl border border-zinc-300 bg-transparent px-3 py-3 text-sm dark:border-zinc-700"
        />
        <button type="submit" disabled={disabled || !url.trim()} className={primaryBtn}>
          {d.analyze}
        </button>
      </form>
      {scanned ? (
        <p className="truncate text-xs text-zinc-500">
          {d.found} {url}
        </p>
      ) : null}
    </>
  );
}

function LangSwitch({ lang }: { lang: Lang }) {
  return (
    <div className="flex shrink-0 rounded-lg border border-zinc-300 p-0.5 text-xs font-medium dark:border-zinc-700">
      {(["tr", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          className={`rounded-md px-2 py-1 uppercase ${lang === l ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900" : "text-zinc-600 dark:text-zinc-400"}`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

function Results({ analysis, lang }: { analysis: Analysis; lang: Lang }) {
  const d = t(lang);
  const { currency } = analysis;

  return (
    <div className="flex flex-col gap-6">
      {analysis.restaurantName ? <h2 className="text-xl font-semibold">{analysis.restaurantName}</h2> : null}

      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">{d.insights}</h3>
        {analysis.insights.length === 0 ? (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{d.noInsights}</p>
        ) : (
          analysis.insights.map((ins, i) => {
            const { title, detail } = describeInsight(ins, currency, lang);
            return (
              <div
                key={i}
                className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900 dark:bg-emerald-950/40"
              >
                <p className="font-medium">{title}</p>
                <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">{detail}</p>
              </div>
            );
          })
        )}
      </section>

      {analysis.commentary.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">{d.commentary}</h3>
          {analysis.commentary.map((c, i) => (
            <div key={i} className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
              <p className="font-medium">{c.title}</p>
              <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">{c.detail}</p>
            </div>
          ))}
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">{d.items}</h3>
        {analysis.items.map((item, i) => (
          <ItemCard key={i} item={item} currency={currency} lang={lang} />
        ))}
        <p className="text-xs text-zinc-500">{d.marginalHint}</p>
      </section>

      {analysis.readingNotes ? (
        <p className="text-xs text-zinc-500">
          <span className="font-medium">{d.readingNotes}:</span> {analysis.readingNotes}
        </p>
      ) : null}
    </div>
  );
}

function ItemCard({ item, currency, lang }: { item: ItemAnalysis; currency: string; lang: Lang }) {
  const d = t(lang);
  const hasGrams = item.variants.some((v) => v.perGram !== null);

  return (
    <div className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
      <div className="flex items-baseline justify-between gap-2">
        <p className="font-medium">{item.name}</p>
        {item.category ? <span className="text-xs text-zinc-500">{item.category}</span> : null}
      </div>
      {item.description ? <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{item.description}</p> : null}
      {item.ingredients.length > 0 ? (
        <p className="mt-1 text-xs text-zinc-500">
          {d.ingredients}: {item.ingredients.join(", ")}
        </p>
      ) : null}

      <table className="mt-2 w-full text-sm tabular-nums">
        <thead>
          <tr className="text-left text-xs text-zinc-500">
            <th className="py-1 font-normal">{d.portion}</th>
            <th className="py-1 text-right font-normal">{d.price}</th>
            {hasGrams ? <th className="py-1 text-right font-normal">{d.perGram}</th> : null}
            {hasGrams ? <th className="py-1 text-right font-normal">{d.marginal}</th> : null}
          </tr>
        </thead>
        <tbody>
          {item.variants.map((v, i) => {
            const best = v.label === item.bestPerGramLabel;
            return (
              <tr key={i} className={`border-t border-zinc-100 dark:border-zinc-900 ${best ? "font-semibold text-emerald-700 dark:text-emerald-400" : ""}`}>
                <td className="py-1">
                  {v.label}
                  {v.highlight ? <span className="ml-1 text-xs font-normal text-amber-600">★ {v.highlight}</span> : null}
                  {best ? <span className="ml-1 text-xs font-normal">({d.best})</span> : null}
                </td>
                <td className="py-1 text-right">{fmtMoney(v.price, currency, lang)}</td>
                {hasGrams ? (
                  <td className="py-1 text-right">{v.perGram !== null ? fmtPerGram(v.perGram, currency, lang) : "–"}</td>
                ) : null}
                {hasGrams ? (
                  <td className="py-1 text-right">
                    {v.marginalPerGram !== null ? fmtPerGram(v.marginalPerGram, currency, lang) : "–"}
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
      {!hasGrams && item.variants.length > 0 ? <p className="mt-1 text-xs text-zinc-500">{d.noGrams}</p> : null}
    </div>
  );
}
