"use client";

import { useState } from "react";
import { History } from "lucide-react";
import { useStore } from "@/lib/store";
import type { DimRow, QuoteLine, State, VersionEntry } from "@/lib/types";
import { cn, fmtDate, fmtDateTime, fmtDims } from "@/lib/utils";
import { Badge, Button, Modal } from "./ui";

/** Readable names for the fields kept in a version; anything else is shown with its key spelled out */
const LABELS: Record<string, string> = {
  ref: "Reference",
  branch: "Branch",
  financialYear: "Financial Year",
  enquiryDate: "Enquiry Date",
  status: "Status",
  customerId: "Customer",
  cargoMode: "Cargo Mode",
  shipmentMode: "Shipment Mode",
  incoterm: "INCO Terms",
  jobType: "Job Type",
  pol: "POL",
  pod: "POD",
  route: "Route",
  connections: "Connections",
  commodity: "Commodity",
  productType: "Product Type",
  packageType: "Package Type",
  unitType: "Unit Type",
  packages: "Number of Packages",
  grossWeight: "Gross Weight (kg)",
  chargeableWeight: "Chargeable Weight (kg)",
  length: "Length (cm)",
  width: "Width (cm)",
  height: "Height (cm)",
  dimensions: "Dimensions",
  requestedDate: "Requested Date",
  clearancePlace: "Clearance Place",
  transitTime: "Transit Time",
  airlineIds: "Preferred Airlines",
  salesPerson: "Sales Person",
  pricingPerson: "Pricing Person",
  remarks: "Remarks",
  shipmentDate: "Shipment Date",
  booking: "Booking",
  quotationId: "Quotation",
  jobId: "Job",
  airlineId: "Airline",
  currency: "Currency",
  roe: "ROE",
  cargoDimension: "Cargo Dimension",
  kindlyAttention: "Kindly Attention",
  lines: "Charges",
  terms: "Notes / Terms",
  date: "Booking Date",
  shipperId: "Shipper",
  shipperName: "Shipper Name",
  bookingRef: "Booking Reference",
  awbNo: "AWB No",
  flightDate: "Flight Date",
  flightNo: "Flight No",
  stock: "Stock",
  weight: "Weight (kg)",
  boxes: "Box",
  offload: "Offload",
  chaId: "CHA",
  chaName: "CHA Name",
  chaEmail: "CHA Email",
  rate: "Rate",
  invoiceNo: "INV No",
  iataCode: "IATA Code",
  onBehalfOf: "On behalf of",
  enquiryId: "Enquiry",
  reservationId: "Reservation",
};

const spell = (k: string) => k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());

/** A field's value as text, with ids turned into names */
function show(k: string, v: unknown, s: State): string {
  if (v === undefined || v === null || v === "") return "—";
  const name = (list: { id: string; name: string }[]) => list.find((x) => x.id === v)?.name ?? String(v);
  switch (k) {
    case "customerId":
    case "shipperId":
    case "chaId":
      return name(s.customers);
    case "airlineId":
      return name(s.airlines);
    case "airlineIds":
      return (v as string[]).map((id) => s.airlines.find((a) => a.id === id)?.name ?? id).join(", ") || "—";
    case "quotationId":
      return s.quotations.find((q) => q.id === v)?.ref ?? String(v);
    case "jobId":
      return s.jobs.find((j) => j.id === v)?.ref ?? String(v);
    case "enquiryId":
      return s.enquiries.find((e) => e.id === v)?.ref ?? String(v);
    case "dimensions":
      return fmtDims({ packages: 0, length: 0, width: 0, height: 0, dimensions: v as DimRow[] }) || "—";
    case "lines":
      return (v as QuoteLine[]).map((l) => `${l.particulars || "(no name)"}: ${l.rate + l.markup} × ${l.qty}${l.hidden ? " (hidden)" : ""}`).join("; ");
    case "booking": {
      const b = v as { ref: string; flightNo: string; flightDate: string };
      return `${b.ref} · ${b.flightNo} · ${fmtDate(b.flightDate)}`;
    }
  }
  if (Array.isArray(v)) return v.map((x) => (typeof x === "object" ? JSON.stringify(x) : String(x))).join(", ") || "—";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

/** "Versions (3)" on an enquiry, quotation or job; opens the history to view and compare (item 7) */
export function VersionsButton({ entity, id }: { entity: VersionEntry["entity"]; id: string }) {
  const { state } = useStore();
  const [open, setOpen] = useState(false);
  const count = state.versions.filter((v) => v.entity === entity && v.entityId === id).length;
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)} disabled={!count} title={count ? `${count} saved versions` : "No changes saved yet"}>
        <History size={14} aria-hidden /> Versions{count ? ` (${count})` : ""}
      </Button>
      {open && <VersionsModal entity={entity} id={id} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Version list, and the picked version compared with the latest one, field by field */
export function VersionsModal({ entity, id, onClose }: { entity: VersionEntry["entity"]; id: string; onClose: () => void }) {
  const { state } = useStore();
  const versions = state.versions.filter((v) => v.entity === entity && v.entityId === id).sort((a, b) => b.no - a.no);
  const latest = versions[0];
  const [pick, setPick] = useState(versions[1]?.id ?? latest?.id);
  const [all, setAll] = useState(false);
  const picked = versions.find((v) => v.id === pick) ?? latest;
  if (!latest || !picked) return null;
  const keys = [...new Set([...Object.keys(picked.data), ...Object.keys(latest.data)])].filter((k) => k !== "id");
  const rows = keys
    .map((k) => ({ k, label: LABELS[k] ?? spell(k), old: show(k, picked.data[k], state), now: show(k, latest.data[k], state) }))
    .filter((r) => all || r.old !== r.now);

  return (
    <Modal open onClose={onClose} title={`Versions · ${entity}`} xl>
      <div className="grid gap-3 md:grid-cols-[16rem_minmax(0,1fr)]">
        <ol className="max-h-[60vh] space-y-1.5 overflow-y-auto" aria-label="Saved versions">
          {versions.map((v) => (
            <li key={v.id}>
              <button
                type="button"
                onClick={() => setPick(v.id)}
                aria-pressed={v.id === picked.id}
                className={cn("w-full rounded-lg px-3 py-2 text-left text-sm ring-1 focus-visible:outline-2 focus-visible:outline-brand-500", v.id === picked.id ? "bg-brand-50 ring-brand-300" : "ring-slate-200 hover:bg-slate-50")}
              >
                <span className="flex items-center justify-between gap-2 font-semibold text-slate-800">
                  Version {v.no}
                  {v.id === latest.id && <Badge className="bg-emerald-50 text-emerald-800 ring-emerald-200">Latest</Badge>}
                </span>
                <span className="block text-xs text-slate-600">{v.note}</span>
                <span className="block text-xs text-slate-500">
                  {fmtDateTime(v.at)}
                  {v.by && ` · ${v.by}`}
                </span>
              </button>
            </li>
          ))}
        </ol>
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="text-slate-700">
              {picked.id === latest.id ? (
                <>Version {latest.no} is the latest. Pick an older version to compare.</>
              ) : (
                <>
                  Version <b>{picked.no}</b> compared with the latest, version <b>{latest.no}</b>
                </>
              )}
            </span>
            <label className="flex items-center gap-1.5 text-xs text-slate-600">
              <input type="checkbox" className="accent-brand-600" checked={all} onChange={(e) => setAll(e.target.checked)} /> Show unchanged fields
            </label>
          </div>
          {rows.length ? (
            <div className="max-h-[60vh] overflow-auto rounded-lg ring-1 ring-slate-200">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-slate-50 text-xs text-slate-500">
                  <tr className="[&>th]:px-3 [&>th]:py-2 [&>th]:text-left [&>th]:font-medium">
                    <th className="w-44">Field</th>
                    <th>Version {picked.no}</th>
                    <th>Latest (version {latest.no})</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const changed = r.old !== r.now;
                    return (
                      <tr key={r.k} className="border-t border-slate-100 align-top [&>td]:px-3 [&>td]:py-1.5">
                        <td className="font-medium text-slate-700">{r.label}</td>
                        <td className={cn("break-words", changed ? "bg-red-50/70 text-red-900" : "text-slate-600")}>{r.old}</td>
                        <td className={cn("break-words", changed ? "bg-emerald-50/70 text-emerald-900" : "text-slate-600")}>{r.now}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">No differences between these versions.</p>
          )}
        </div>
      </div>
    </Modal>
  );
}
