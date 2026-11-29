"use client";

/* eslint-disable @next/next/no-img-element -- logos and banners are user-uploaded data URLs */
import { useStore } from "@/lib/store";

/**
 * Document header from Settings → General Setup: the uploaded letterhead banner, or
 * logo · company details · second logo (as on the sample quotation).
 */
export function Letterhead() {
  const { state } = useStore();
  const c = state.settings.company;
  if (c.letterhead)
    return (
      <>
        <img src={c.letterhead} alt={c.name} className="mb-2 w-full" />
        <DocRule />
      </>
    );
  return (
    <>
      <div className="mb-2 grid grid-cols-[6rem_minmax(0,1fr)_6rem] items-center gap-3 pb-1 sm:grid-cols-[8rem_minmax(0,1fr)_8rem]">
        <div>
          {c.logo && (
            <img
              src={c.logo}
              alt=""
              className="max-h-16 max-w-full object-contain"
            />
          )}
        </div>
        <div className="text-center">
          <div className="text-base font-bold tracking-wide text-[var(--doc-ink)] uppercase sm:text-lg">
            {c.name}
          </div>
          <div className="text-[0.6875rem] font-semibold text-[var(--doc-ink)] uppercase">
            {c.address}
          </div>
          <div className="text-[0.6875rem] font-semibold text-[var(--doc-ink)]">
            Ph: {c.phone} · Email: {c.email}
          </div>
          <div className="text-[0.6875rem] font-semibold text-[var(--doc-ink)]">
            GSTIN: {c.gstin} / PAN NO: {c.pan}
          </div>
        </div>
        <div className="flex justify-end">
          {c.accreditationLogo && (
            <img
              src={c.accreditationLogo}
              alt=""
              className="max-h-16 max-w-full object-contain"
            />
          )}
        </div>
      </div>
      <DocRule />
    </>
  );
}

/** Thin multi-colour rule under the letterhead (item 14) */
export function DocRule() {
  return (
    <div
      className="mb-3 h-1 rounded-full bg-[linear-gradient(90deg,var(--doc-accent),var(--doc-primary)_55%,var(--doc-gold))]"
      aria-hidden
    />
  );
}

/** Coloured title band of a document: the title on the left, its number and date on the right */
export function DocBand({
  title,
  meta,
}: {
  title: string;
  meta: [string, React.ReactNode][];
}) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[linear-gradient(110deg,var(--doc-ink),var(--doc-primary))] px-4 py-2.5 text-white">
      <div className="text-base font-bold tracking-[0.18em] uppercase">
        {title}
      </div>
      <dl className="flex flex-wrap gap-2">
        {meta.map(([k, v]) => (
          <div
            key={k}
            className="rounded-md bg-white/15 px-2.5 py-1 ring-1 ring-white/25"
          >
            <dt className="text-[0.625rem] tracking-wide text-white/75 uppercase">
              {k}
            </dt>
            <dd className="font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** A tinted box with a coloured heading, for the parties and shipment details on a document */
export function DocBox({
  title,
  tone = "soft",
  children,
  className = "",
}: {
  title: string;
  tone?: "soft" | "mint" | "cream";
  children: React.ReactNode;
  className?: string;
}) {
  const bg =
    tone === "mint"
      ? "bg-[var(--doc-mint)]"
      : tone === "cream"
        ? "bg-[var(--doc-cream)]"
        : "bg-[var(--doc-soft)]";
  const bar =
    tone === "mint"
      ? "border-[var(--doc-accent)]"
      : tone === "cream"
        ? "border-[var(--doc-gold)]"
        : "border-[var(--doc-primary)]";
  return (
    <div
      className={`rounded-lg ${bg} border-l-4 ${bar} px-3 py-2 ${className}`}
    >
      <div className="mb-1 text-[0.625rem] font-bold tracking-[0.14em] text-[var(--doc-primary)] uppercase">
        {title}
      </div>
      {children}
    </div>
  );
}

/** Label : value rows inside a DocBox */
export function DocInfo({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-x-2 gap-y-0.5">
      {rows.map(([k, v]) => [
        <dt key={`${k}-k`} className="text-slate-600">
          {k}
        </dt>,
        <dd key={`${k}-v`} className="font-semibold">
          {v || "—"}
        </dd>,
      ])}
    </dl>
  );
}

/** The grand total, in a gradient box */
export function DocGrandTotal({
  label = "Grand Total",
  value,
}: {
  label?: string;
  value: React.ReactNode;
}) {
  return (
    <div className="inline-flex items-center gap-3 rounded-lg bg-[linear-gradient(110deg,var(--doc-accent),var(--doc-primary))] px-4 py-2 text-white">
      <span className="text-[0.6875rem] font-semibold tracking-[0.14em] uppercase">
        {label}
      </span>
      <span className="text-base font-bold tabular-nums">{value}</span>
    </div>
  );
}

/** Table classes shared by the documents: navy header, ruled cells */
export const docTh =
  "border border-[var(--doc-ink)] bg-[var(--doc-ink)] px-2 py-1.5 text-[0.6875rem] font-semibold tracking-wide text-white uppercase";
export const docTd = "border border-[var(--doc-line)] px-2 py-1.5";

export function FooterBanner() {
  const { state } = useStore();
  const footer = state.settings.company.footer;
  return footer ? <img src={footer} alt="" className="mt-3 w-full" /> : null;
}
