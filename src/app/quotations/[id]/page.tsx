"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Copy, Eye, EyeOff, Plane, Plus, ReceiptText, Settings2, Trash2 } from "lucide-react";
import { type CargoPatch, cargoText, useLookups, useStore } from "@/lib/store";
import type { ChargeGroup, DimRow, Enquiry, Quotation, QuoteLine } from "@/lib/types";
import { readDraft, useAutosave } from "@/lib/autosave";
import { balanceDims, cn, dimRows, fmtDate, lineGst, lineNet, lineTotal, money, quoteTotals, uid, volumeCbm } from "@/lib/utils";
import { AutosaveNote, Button, Card, Empty, Field, Input, KeyValue, LinkButton, PageHeader, RestoredDraft, Select, StatusBadge, Textarea, linkCls, revealMissing, useUnsavedChanges } from "@/components/ui";
import { DuplicateQuotationModal, PreviewModal, QuotationActionsModal, SendQuotationFlow, takeActionHref } from "@/components/quotation";
import { DimensionRows } from "@/components/inputs";
import { WorkflowStepper, stageLinks } from "@/components/workflow";
import { VersionsButton } from "@/components/versions";

export default function QuotationPage() {
  const { id } = useParams<{ id: string }>();
  const { quotation } = useLookups();
  const q = quotation(id);
  if (!q) {
    return (
      <Empty action={<Link href="/quotations" className={linkCls}>Back to Quotations</Link>}>
        This quotation doesn&apos;t exist. It may have been removed when the demo data was reset.
      </Empty>
    );
  }
  return <QuotationEditor key={q.id} q={q} />;
}

// Only these fields are edited on this screen; status is owned by the store actions
const editable = (x: Quotation) => ({
  ref: x.ref,
  airlineId: x.airlineId,
  currency: x.currency,
  roe: x.roe,
  clearancePlace: x.clearancePlace,
  cargoDimension: x.cargoDimension,
  kindlyAttention: x.kindlyAttention,
  lines: x.lines,
  terms: x.terms,
});

/** The enquiry's cargo, edited here and copied back to the enquiry and job on save (item 7) */
const cargoOf = (e: Enquiry) => ({ commodity: e.commodity, packages: e.packages, grossWeight: e.grossWeight, chargeableWeight: e.chargeableWeight, dimensions: dimRows(e) });
type Cargo = ReturnType<typeof cargoOf>;

function QuotationEditor({ q }: { q: Quotation }) {
  const router = useRouter();
  const { state, actions } = useStore();
  const { enquiry, customer, portLabel } = useLookups();
  const enq = enquiry(q.enquiryId)!;
  const cust = customer(enq.customerId);

  // Item 20c: unsaved edits are kept in the browser and restored on return
  const draftKey = `quotation:${q.id}`;
  const [restored, setRestored] = useState(() => readDraft<{ draft: ReturnType<typeof editable>; cargo: Cargo }>(draftKey));
  const [draft, setDraft] = useState(() => restored?.value.draft ?? editable(q));
  const [cargo, setCargoState] = useState<Cargo>(() => restored?.value.cargo ?? cargoOf(enq));
  const [dialog, setDialog] = useState<"preview" | "send" | "actions" | "duplicate" | null>(null);
  // Links from the workflow tracker ("Client Confirmation") open Quotation Actions straight away
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("open") === "actions") setDialog("actions");
  }, []);
  // Editable at every stage (item 2); a cancelled or lost quotation stays as it was
  const locked = q.status === "Cancelled" || q.status === "Lost";
  // Sending again after the booking has started would move the status back, so only until the shipment date
  const canSend = !locked && !enq.jobId && ["Draft", "Quote Confirmation Pending", "Waiting for Shipment Date"].includes(q.status);
  const cargoDirty = JSON.stringify(cargo) !== JSON.stringify(cargoOf(enq));
  const dirty = JSON.stringify(draft) !== JSON.stringify(editable(q)) || cargoDirty;
  useUnsavedChanges(dirty);
  const autosave = useAutosave(draftKey, { draft, cargo }, dirty);
  const formRef = useRef<HTMLDivElement>(null);
  const cargoDimension = cargoText({ ...enq, ...cargo });
  const current: Quotation = { ...q, ...draft, cargoDimension };
  const totals = quoteTotals(current);
  const blankLines = draft.lines.filter((l) => !l.particulars.trim()).length;
  // Settings → Ref Number Format: with automatic generation off the quote number can be typed while it's a draft
  const manualRef = !state.settings.quoteRef.auto && q.status === "Draft";
  const refTaken = state.quotations.some((x) => x.id !== q.id && x.ref.toLowerCase() === draft.ref.trim().toLowerCase());
  const gstOptions = [...new Set([0, 5, 12, 18, 28, state.settings.gstPercent])].sort((a, b) => a - b);

  const save = () => {
    actions.updateQuotation(q.id, { ...draft, cargoDimension }, cargoDirty ? (cargo as CargoPatch) : undefined);
    autosave.clear();
    setRestored(null);
  };
  // Cargo edits; a new chargeable weight also moves the per-kg charge quantities that followed it
  const setCargo = (patch: Partial<Cargo>) => {
    if (patch.chargeableWeight !== undefined && patch.chargeableWeight !== cargo.chargeableWeight) {
      const old = cargo.chargeableWeight;
      setDraft((d) => ({ ...d, lines: d.lines.map((l) => (l.unit === "Per kg" && l.qty === old ? { ...l, qty: patch.chargeableWeight! } : l)) }));
    }
    setCargoState((c) => ({ ...c, ...patch, ...(patch.packages !== undefined && { dimensions: balanceDims(c.dimensions, patch.packages) }) }));
  };
  const setLine = (id: string, patch: Partial<QuoteLine>) => setDraft((d) => ({ ...d, lines: d.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)) }));
  const addLine = (group: ChargeGroup) =>
    setDraft((d) => ({
      ...d,
      lines: [...d.lines, { id: uid(), group, particulars: "", rate: 0, markup: 0, unit: "Per shipment", qty: 1, gstPercent: state.settings.gstPercent }],
    }));
  const removeLine = (id: string) => setDraft((d) => ({ ...d, lines: d.lines.filter((l) => l.id !== id) }));

  const banner: [string, React.ReactNode][] = [
    ["Ref No", q.ref],
    ["Shipment Mode", enq.cargoMode],
    ["Type of Load", enq.shipmentMode],
    ["INCO Terms", enq.incoterm],
    ["Customer Name", cust?.name],
    ["Address Line", cust?.address],
    ["Kindly Attention", draft.kindlyAttention],
    ["POL", portLabel(enq.pol)],
    ["POD", portLabel(enq.pod)],
    ["Cargo Description", cargo.commodity],
    ["Gross Weight", `${cargo.grossWeight} kg`],
    ["CBM", volumeCbm({ ...enq, ...cargo }).toFixed(4)],
    ["Product", enq.productType],
    ["Package Box Type", enq.packageType],
    ["Route", enq.route],
    ["Connections", enq.route === "Connection" ? enq.connections.map((c) => `${state.airlines.find((a) => a.id === c.airlineId)?.code ?? ""} via ${c.transit}`).join(", ") : "—"],
    ["Transit Time", enq.transitTime],
  ];

  return (
    <>
      <PageHeader
        back={{ href: "/quotations", label: "Quotations" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            Create Job Quotation · {q.ref} <StatusBadge status={q.status} />
          </span>
        }
        subtitle={
          <>
            From enquiry{" "}
            <Link href={`/enquiries/${enq.id}`} className={linkCls}>
              {enq.ref}
            </Link>
            {q.sentAt && ` · sent ${fmtDate(q.sentAt)}`}
          </>
        }
        actions={
          <>
            <VersionsButton entity="Quotation" id={q.id} />
            <Button variant="secondary" size="sm" onClick={() => setDialog("duplicate")} title="New quotation for a similar shipment for the same customer">
              <Copy size={14} aria-hidden /> Duplicate
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setDialog("actions")}>
              <Settings2 size={14} /> Quotation Actions
            </Button>
            {q.status === "Booking Confirmed" && !enq.jobId && (
              <LinkButton size="sm" href={`/shipments/new?quotation=${q.id}`}>
                Convert to Job <ArrowRight size={14} aria-hidden />
              </LinkButton>
            )}
            {q.status !== "Draft" && !(q.status === "Booking Confirmed" && !enq.jobId) && (
              <Button
                size="sm"
                onClick={() => {
                  const href = takeActionHref(q);
                  if (href) router.push(href);
                  else setDialog("actions");
                }}
              >
                Take Action <ArrowRight size={14} aria-hidden />
              </Button>
            )}
          </>
        }
      />

      {/* Item 1: the tracker on the quotation screen too (Quote Confirmation Pending) */}
      <Card className="mb-3" bodyClassName="px-2 py-3">
        <WorkflowStepper status={enq.status} links={stageLinks(state, enq)} />
      </Card>

      {restored && dirty && (
        <RestoredDraft
          at={restored.at}
          onDiscard={() => {
            autosave.clear();
            setRestored(null);
            setDraft(editable(q));
            setCargoState(cargoOf(enq));
          }}
        />
      )}

      <div className="space-y-3" ref={formRef}>
        <Card title="Enquiry Details" actions={<span className="text-xs text-slate-500">Auto-populated from enquiry</span>}>
          <KeyValue cols={4} items={banner} />
        </Card>

        {/* Item 7: cargo changed here is copied back to the enquiry and the job when the quotation is saved */}
        <Card title="Cargo" actions={<span className="text-xs text-slate-500">Saving updates the enquiry{enq.jobId ? " and the job" : ""} too</span>}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Field label="Commodity *" className="col-span-2">
              <Input value={cargo.commodity} disabled={locked} required onChange={(e) => setCargo({ commodity: e.target.value })} />
            </Field>
            <Field label="Number of Packages *">
              <Input type="number" min="1" value={cargo.packages} disabled={locked} required onChange={(e) => setCargo({ packages: Math.max(0, Number(e.target.value)) })} />
            </Field>
            <Field label="Gross Weight (kg) *">
              <Input type="number" min="0.01" step="0.01" value={cargo.grossWeight} disabled={locked} required onChange={(e) => setCargo({ grossWeight: Number(e.target.value) })} />
            </Field>
            <Field label="Chargeable Weight (kg) *" hint="Per-kg charges follow it">
              <Input type="number" min="0.01" step="0.01" value={cargo.chargeableWeight} disabled={locked} required onChange={(e) => setCargo({ chargeableWeight: Number(e.target.value) })} />
            </Field>
          </div>
          <div className="mt-3">
            <DimensionRows rows={cargo.dimensions} total={cargo.packages} disabled={locked} onChange={(dimensions: DimRow[]) => setCargoState((c) => ({ ...c, dimensions }))} />
          </div>
        </Card>

        <Card>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {manualRef && (
              <Field label="Quote Number *" hint={refTaken ? <span className="text-red-600">Already used</span> : "Automatic numbering is off (Settings)"}>
                <Input value={draft.ref} onChange={(e) => setDraft({ ...draft, ref: e.target.value.toUpperCase() })} className="font-mono" />
              </Field>
            )}
            <Field label="Cargo Dimension" className="col-span-2" hint="From the cargo above">
              <Input value={cargoDimension} readOnly disabled />
            </Field>
            <Field label="Clearance Place">
              <Select value={draft.clearancePlace} disabled={locked} onChange={(e) => setDraft({ ...draft, clearancePlace: e.target.value })}>
                {[...new Set([draft.clearancePlace, ...state.settings.clearancePlaces.map((c) => c.name)])].filter(Boolean).map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </Field>
            <Field label="Currency">
              <Select
                value={draft.currency}
                disabled={locked}
                onChange={(e) =>
                  setDraft({ ...draft, currency: e.target.value, roe: state.currencies.find((c) => c.code === e.target.value)?.roe ?? 1 })
                }
              >
                {state.currencies.filter((c) => c.active || c.code === draft.currency).map((c) => (
                  <option key={c.code}>{c.code}</option>
                ))}
              </Select>
            </Field>
            <Field label="ROE" hint="Rate of exchange to INR">
              <Input type="number" step="0.0001" min="0" value={draft.roe} disabled={locked} onChange={(e) => setDraft({ ...draft, roe: Number(e.target.value) })} />
            </Field>
            <Field label="Carrier Name">
              <Select value={draft.airlineId} disabled={locked} onChange={(e) => setDraft({ ...draft, airlineId: e.target.value })}>
                {state.airlines.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Kindly Attention" className="col-span-2">
              <Input value={draft.kindlyAttention} disabled={locked} onChange={(e) => setDraft({ ...draft, kindlyAttention: e.target.value })} />
            </Field>
          </div>
        </Card>

        {(["Airline", "Agency"] as ChargeGroup[]).map((group) => (
          <section key={group} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <header className="flex items-center justify-between bg-brand-700 px-3 py-2.5 text-white">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                {group === "Airline" ? <Plane size={15} /> : <ReceiptText size={15} />}
                {group === "Airline" ? "Airline Charges" : "Clearance / Agency Charges"}
              </h2>
              {!locked && (
                <button onClick={() => addLine(group)} className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50">
                  <Plus size={13} /> Add
                </button>
              )}
            </header>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[68rem] text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr className="[&>th]:px-2 [&>th]:py-2 [&>th]:text-left [&>th]:font-medium">
                    {group === "Agency" && (
                      <th className="w-12" title="Ticked charges are left out of the quotation the customer receives">
                        Hide
                      </th>
                    )}
                    <th className="w-8">#</th>
                    <th className="w-[22%]">Particulars</th>
                    <th>Rate (FC)</th>
                    <th>Mark Up</th>
                    <th>Unit</th>
                    <th>Qty</th>
                    <th className="text-right">Net Amount</th>
                    <th>GST%</th>
                    <th className="text-right">Total GST</th>
                    <th className="text-right">Total Amount</th>
                    <th>Remarks</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {draft.lines
                    .filter((l) => l.group === group)
                    .map((l, i) => (
                      <tr key={l.id} className={cn("border-t border-slate-100 [&>td]:px-2 [&>td]:py-1.5", l.hidden && "bg-slate-50 text-slate-500 [&_input]:line-through")}>
                        {group === "Agency" && (
                          <td>
                            {/* Item 4: hide this charge from the quotation sent to the customer */}
                            <label className="flex items-center gap-1" title="Hide from the quotation sent to the customer">
                              <input type="checkbox" className="size-4 accent-brand-600" checked={!!l.hidden} disabled={locked} onChange={(e) => setLine(l.id, { hidden: e.target.checked })} aria-label={`Hide ${l.particulars || `charge ${i + 1}`} from the customer's quotation`} />
                              {l.hidden && <EyeOff size={13} className="text-slate-400" aria-hidden />}
                            </label>
                          </td>
                        )}
                        <td className="text-slate-500">{i + 1}</td>
                        <td>
                          <Input value={l.particulars} aria-label="Particulars" placeholder="Charge name" disabled={locked} required onChange={(e) => setLine(l.id, { particulars: e.target.value })} />
                        </td>
                        <td>
                          <Input type="number" min="0" step="0.01" aria-label="Rate" className="w-24" value={l.rate} disabled={locked} onChange={(e) => setLine(l.id, { rate: Number(e.target.value) })} />
                        </td>
                        <td>
                          <Input type="number" min="0" step="0.01" aria-label="Mark up" className="w-20" value={l.markup} disabled={locked} onChange={(e) => setLine(l.id, { markup: Number(e.target.value) })} />
                        </td>
                        <td>
                          <Select value={l.unit} aria-label="Unit" disabled={locked} className="w-36" onChange={(e) => setLine(l.id, { unit: e.target.value as QuoteLine["unit"] })}>
                            <option>Per kg</option>
                            <option>Per shipment</option>
                          </Select>
                        </td>
                        <td>
                          <Input type="number" min="0" step="0.01" aria-label="Quantity" className="w-20" value={l.qty} disabled={locked} onChange={(e) => setLine(l.id, { qty: Number(e.target.value) })} />
                        </td>
                        <td className="text-right tabular-nums">{lineNet(l, draft.roe).toFixed(2)}</td>
                        <td>
                          <Select value={l.gstPercent} aria-label="GST %" disabled={locked} className="w-24" onChange={(e) => setLine(l.id, { gstPercent: Number(e.target.value) })}>
                            {gstOptions.map((g) => (
                              <option key={g} value={g}>
                                {g}%
                              </option>
                            ))}
                          </Select>
                        </td>
                        <td className="text-right tabular-nums">{lineGst(l, draft.roe).toFixed(2)}</td>
                        <td className="text-right font-medium tabular-nums">{lineTotal(l, draft.roe).toFixed(2)}</td>
                        <td>
                          <Input aria-label="Remarks" className="w-32" placeholder="e.g. AT ACTUALS" value={l.remarks ?? ""} disabled={locked} onChange={(e) => setLine(l.id, { remarks: e.target.value.toUpperCase() })} />
                        </td>
                        <td>
                          {!locked && (
                            <button onClick={() => removeLine(l.id)} className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label="Remove">
                              <Trash2 size={14} />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5">
          <div className="text-xs text-emerald-800">
            Airline {money(totals.airline)} · Agency {money(totals.agency)} · GST {money(totals.gst)} · Expected profit {money(totals.profit)}
            {totals.hidden > 0 && <span className="block text-slate-600">Hidden from the customer: {money(totals.hidden)} (not in the grand total)</span>}
          </div>
          <div className="text-lg font-semibold text-emerald-900">Grand Total {money(totals.grand)}</div>
        </div>

        <Card title="Notes / Terms & Conditions">
          <Textarea rows={3} value={draft.terms} disabled={locked} onChange={(e) => setDraft({ ...draft, terms: e.target.value })} />
          <p className="mt-2 text-xs text-slate-500">GST auto-picks the configured default ({state.settings.gstPercent}%). Net Amount = (Rate + Mark Up) × Qty × ROE.</p>
        </Card>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <AutosaveNote at={dirty ? autosave.savedAt : null} />
          {!locked && blankLines > 0 && (
            <span className="mr-auto text-xs text-amber-700">
              {blankLines} charge line{blankLines > 1 && "s"} without a name. Name or remove {blankLines > 1 ? "them" : "it"} before sending.
            </span>
          )}
          <LinkButton href={`/enquiries/${enq.id}`} variant="secondary" onClick={() => dirty && autosave.clear()}>
            {dirty ? "Discard changes" : "Back To Enquiry"}
          </LinkButton>
          <Button variant="secondary" onClick={() => setDialog("preview")}>
            <Eye size={15} /> Preview
          </Button>
          {!locked && (
            <>
              <Button
                variant="secondary"
                disabled={!dirty || !draft.ref.trim() || refTaken}
                onClick={() => {
                  // Item 20b: outline missing fields and move to them
                  if (!revealMissing(formRef.current)) return;
                  save();
                  actions.toast("Quotation saved");
                }}
              >
                Save
              </Button>
              {canSend && (
                <Button
                  disabled={!draft.ref.trim() || refTaken}
                  onClick={() => {
                    if (!revealMissing(formRef.current)) return;
                    if (dirty) save();
                    setDialog("send");
                  }}
                >
                  {q.status === "Draft" ? "Save & Send" : "Save & Resend"}
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {dialog === "preview" && (
        <PreviewModal
          q={current}
          onClose={() => setDialog(null)}
          onSend={
            !canSend || blankLines > 0
              ? undefined
              : () => {
                  if (dirty) save();
                  setDialog("send");
                }
          }
        />
      )}
      {dialog === "send" && <SendQuotationFlow q={current} onClose={() => setDialog(null)} />}
      {dialog === "actions" && <QuotationActionsModal q={q} onClose={() => setDialog(null)} />}
      {dialog === "duplicate" && <DuplicateQuotationModal q={q} onClose={() => setDialog(null)} />}
    </>
  );
}
