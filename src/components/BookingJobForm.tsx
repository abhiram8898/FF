"use client";

import { useRef, useState } from "react";
import { type JobInput, nextJobRef, useLookups, useStore } from "@/lib/store";
import { JOB_FINAL_STATUSES, type JobStatus } from "@/lib/types";
import { readDraft, useAutosave } from "@/lib/autosave";
import { balanceDims, dimRows, fmtPort, volumeCbm } from "@/lib/utils";
import { AutosaveNote, Button, Card, Field, Input, RestoredDraft, Select, Textarea, revealMissing, useUnsavedChanges } from "./ui";
import { DimensionRows, DocumentsInput } from "./inputs";

const TEMP = "__temporary";

/** Pick from a master list, or type a temporary name that isn't saved to the master */
function MasterOrTemporary({
  label,
  options,
  id,
  name,
  onChange,
  tempLabel,
}: {
  label: string;
  options: { id: string; name: string }[];
  id?: string;
  name: string;
  onChange: (v: { id?: string; name: string }) => void;
  tempLabel: string;
}) {
  const [temp, setTemp] = useState(!id && !!name);
  return (
    <Field label={label}>
      <Select
        value={temp ? TEMP : (id ?? "")}
        onChange={(e) => {
          const v = e.target.value;
          if (v === TEMP) {
            setTemp(true);
            onChange({ id: undefined, name: "" });
          } else {
            setTemp(false);
            onChange({ id: v || undefined, name: options.find((o) => o.id === v)?.name ?? "" });
          }
        }}
      >
        <option value="">Select</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
        <option value={TEMP}>+ {tempLabel}</option>
      </Select>
      {temp && <Input className="mt-1.5" value={name} onChange={(e) => onChange({ id: undefined, name: e.target.value })} placeholder="Name (not saved to the master)" aria-label={`${label} name`} autoFocus />}
    </Field>
  );
}

/** Booking/Job fields (FRD VI Tab 3, A–FF). Used for "+ Add Booking" and for editing. */
export function BookingJobForm({
  initial,
  jobRef,
  onSubmit,
  submitLabel,
  requireChanges,
  draftKey,
}: {
  initial: JobInput;
  /** Item 20c: where unsaved changes are kept in the browser, e.g. "job:<id>" */
  draftKey?: string;
  /** The saved job's number; left out for a new booking, which shows the next number */
  jobRef?: string;
  /** `ref` is the number typed when automatic job numbering is off */
  onSubmit: (data: JobInput, ref?: string) => void;
  submitLabel: string;
  /** Keep the button disabled until something changes (editing) */
  requireChanges?: boolean;
}) {
  const { state } = useStore();
  const { customer, quotation } = useLookups();
  const [base] = useState<JobInput>(() => ({ ...initial, dimensions: dimRows({ packages: initial.boxes, length: 0, width: 0, height: 0, dimensions: initial.dimensions }) }));
  const [restored, setRestored] = useState(() => readDraft<JobInput>(draftKey));
  const [f, setF] = useState<JobInput>(() => restored?.value ?? base);
  const set = <K extends keyof JobInput>(k: K, v: JobInput[K]) => setF((x) => ({ ...x, [k]: v }));
  const text = (k: keyof JobInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(k, e.target.value as never);
  // The box count keeps the dimension rows tallied (items 8 & 9)
  const setBoxes = (n: number) => setF((x) => ({ ...x, boxes: n, dimensions: balanceDims(dimRows({ packages: x.boxes, length: 0, width: 0, height: 0, dimensions: x.dimensions }), n) }));
  const dims = dimRows({ packages: f.boxes, length: 0, width: 0, height: 0, dimensions: f.dimensions });
  const dirty = JSON.stringify(f) !== JSON.stringify(base);
  useUnsavedChanges(dirty);
  const autosave = useAutosave(draftKey, f, dirty);
  const formRef = useRef<HTMLFormElement>(null);
  const branchIata = (name?: string) => state.settings.branches.find((b) => b.name === name)?.iataCode || state.settings.company.iataCode || "";
  const manualRef = !jobRef && !state.settings.jobRef.auto;
  const [typedRef, setTypedRef] = useState("");
  const refTaken = manualRef && state.jobs.some((j) => j.ref.toLowerCase() === typedRef.trim().toLowerCase());

  const shippers = state.customers.filter((c) => c.type === "Shipper" && c.status !== "Inactive");
  const chas = state.customers.filter((c) => c.type === "CHA" && c.status !== "Inactive");
  // A new job starts at AWB In Progress; afterwards the status is picked from the FRD list
  const statusOptions: JobStatus[] = jobRef ? [...new Set([initial.status, ...JOB_FINAL_STATUSES])] : [initial.status];
  const port = (code: string) => fmtPort(state.ports.find((p) => p.code === code)) || code;
  const section = "mb-3 text-xs font-semibold tracking-wide text-slate-500 uppercase";
  const grid = "grid grid-cols-1 max-xs:*:col-span-full xs:grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4";

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        // Item 20b: outline what's missing and move to it
        if (!revealMissing(formRef.current)) return;
        if (manualRef && (!typedRef.trim() || refTaken)) return;
        autosave.clear();
        onSubmit(f, manualRef ? typedRef : undefined);
      }}
      className="space-y-3"
    >
      {restored && dirty && (
        <RestoredDraft
          at={restored.at}
          onDiscard={() => {
            autosave.clear();
            setRestored(null);
            setF(base);
          }}
        />
      )}
      <Card>
        <h3 className={section}>Booking</h3>
        <div className={grid}>
          <Field label="Date *">
            <Input type="date" value={f.date} onChange={text("date")} required />
          </Field>
          <Field label="Quotation Number">
            <Input value={quotation(f.quotationId)?.ref ?? ""} readOnly disabled />
          </Field>
          {manualRef ? (
            <Field label="Booking/Job No *" hint={refTaken ? <span className="text-red-600">Already used</span> : "Automatic numbering is off (Settings)"}>
              <Input value={typedRef} onChange={(e) => setTypedRef(e.target.value.toUpperCase())} placeholder={nextJobRef(state, f)} className="font-mono" required aria-invalid={refTaken} />
            </Field>
          ) : (
            <Field label="Booking/Job No" hint={jobRef ? undefined : "Next number in the sequence (Settings → Ref Number Format)"}>
              <Input value={jobRef ?? nextJobRef(state, f)} readOnly disabled className="font-mono" />
            </Field>
          )}
          <Field label="Status" hint={jobRef ? "Departed creates the proforma invoice in Billing" : "Moves on as the AWB and documents are done"}>
            <Select value={f.status} disabled={!jobRef} onChange={(e) => set("status", e.target.value as JobStatus)}>
              {statusOptions.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </Field>
          <Field label="Branch">
            <Select value={f.branch} onChange={(e) => set("branch", e.target.value)}>
              {state.settings.branches.map((b) => (
                <option key={b.name}>{b.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Customer">
            <Input value={customer(f.customerId)?.name ?? ""} readOnly disabled />
          </Field>
          <MasterOrTemporary
            label="Shipper"
            options={shippers}
            id={f.shipperId}
            name={f.shipperName}
            tempLabel="Temporary shipper"
            onChange={(v) => setF((x) => ({ ...x, shipperId: v.id, shipperName: v.name }))}
          />
          <Field label="POL">
            <Input value={port(f.pol)} readOnly disabled />
          </Field>
          <Field label="POD">
            <Input value={port(f.pod)} readOnly disabled />
          </Field>
        </div>
      </Card>

      <Card>
        <h3 className={section}>Flight & cargo</h3>
        <div className={grid}>
          <Field label="Booking Reference" hint="From the airline portal; used as the House AWB number">
            <Input value={f.bookingRef} onChange={text("bookingRef")} />
          </Field>
          <Field label="AWB No">
            <Input value={f.awbNo} onChange={text("awbNo")} placeholder="e.g. 098-30493323" />
          </Field>
          <Field label="Flight No">
            <Input value={f.flightNo} onChange={text("flightNo")} placeholder="e.g. AI 933" />
          </Field>
          <Field label="F.Date">
            <Input type="date" value={f.flightDate} onChange={text("flightDate")} />
          </Field>
          <Field label="Airline">
            <Select
              value={f.airlineId}
              onChange={(e) => set("airlineId", e.target.value)}
            >
              <option value="">Select</option>
              {state.airlines.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Field>
          {/* Item 10: one branch can book a job for another; item 11: that branch's IATA code from Settings */}
          <Field label="On behalf of" hint="Branch the job is done for">
            <Select value={f.onBehalfOf ?? f.branch} onChange={(e) => setF((x) => ({ ...x, onBehalfOf: e.target.value, iataCode: branchIata(e.target.value) || x.iataCode }))}>
              {state.settings.branches.map((b) => (
                <option key={b.name}>{b.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="IATA Code" hint="From Settings → Company Set up → Branches">
            <Input value={f.iataCode} onChange={(e) => set("iataCode", e.target.value.toUpperCase())} />
          </Field>
          <Field label="Stock">
            <Input value={f.stock} onChange={text("stock")} placeholder="e.g. ASL" />
          </Field>
          <Field label="Weight (kg)" hint="Chargeable weight, from the quotation">
            <Input type="number" min="0" step="0.01" value={f.weight} onChange={(e) => set("weight", Number(e.target.value))} />
          </Field>
          <Field label="Box" hint="From the quotation">
            <Input type="number" min="0" value={f.boxes} onChange={(e) => setBoxes(Math.max(0, Number(e.target.value)))} />
          </Field>
          <Field label="Commodity" hint="From the quotation" className="col-span-2">
            <Input value={f.commodity} onChange={(e) => set("commodity", e.target.value.toUpperCase())} />
          </Field>
          <Field label="Offload" className="col-span-2">
            <Input value={f.offload} onChange={text("offload")} />
          </Field>
        </div>
        {/* Item 7: "Cargo Dimension" edited on the job also updates the quotation and the enquiry */}
        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50/50 p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-600">Cargo Dimension · one row per package size</span>
            <span className="text-slate-500">{volumeCbm({ packages: f.boxes, length: 0, width: 0, height: 0, dimensions: dims }).toFixed(4)} CBM in total</span>
          </div>
          <DimensionRows rows={dims} total={f.boxes} onChange={(rows) => set("dimensions", rows)} />
          {f.enquiryId && <p className="mt-1 text-xs text-slate-500">Weight, boxes, commodity and dimensions saved here are copied to the enquiry and the quotation.</p>}
        </div>
      </Card>

      <Card>
        <h3 className={section}>Charges & billing</h3>
        <div className={grid}>
          <Field label="Rate" hint='Numbers, e.g. 280 or "280+10+6"'>
            <Input value={f.rate} onChange={(e) => set("rate", e.target.value.replace(/[^0-9.+,\s]/g, ""))} inputMode="decimal" />
          </Field>
          <Field label="INV No" hint="Pick a customer invoice or type one">
            <Input value={f.invoiceNo} onChange={text("invoiceNo")} list="customer-invoices" />
            <datalist id="customer-invoices">
              {state.invoices
                .filter((i) => !f.customerId || i.customerId === f.customerId)
                .map((i) => (
                  <option key={i.id} value={i.no} />
                ))}
            </datalist>
          </Field>
          <Field label="TSP" hint="Numbers">
            <Input value={f.tsp} onChange={(e) => set("tsp", e.target.value.replace(/[^0-9.+,\s]/g, ""))} inputMode="decimal" />
          </Field>
          <Field label="Loading">
            <Input value={f.loading} onChange={text("loading")} />
          </Field>
          <Field label="Months">
            <Input type="month" value={f.month.slice(0, 7)} onChange={text("month")} />
          </Field>
          <Field label="Years">
            <Input value={f.years} onChange={text("years")} inputMode="numeric" maxLength={4} />
          </Field>
          <Field label="Duty">
            <Input value={f.duty} onChange={text("duty")} />
          </Field>
          <MasterOrTemporary
            label="CHA"
            options={chas}
            id={f.chaId}
            name={f.chaName}
            tempLabel="Temporary CHA"
            onChange={(v) => setF((x) => ({ ...x, chaId: v.id, chaName: v.name, chaEmail: chas.find((c) => c.id === v.id)?.email ?? "" }))}
          />
          <Field label="CHA Email" hint="For reference; the pre-alert goes to the shipper">
            <Input type="email" value={f.chaEmail} onChange={text("chaEmail")} disabled={!!f.chaId} />
          </Field>
          <Field label="TSP (Additional)">
            <Input value={f.tspAdditional} onChange={text("tspAdditional")} />
          </Field>
          <Field label="Loading (Additional)">
            <Input value={f.loadingAdditional} onChange={text("loadingAdditional")} />
          </Field>
          <Field label="Additional Value 1">
            <Input value={f.additional1} onChange={text("additional1")} />
          </Field>
          <Field label="Additional Value 2">
            <Input value={f.additional2} onChange={text("additional2")} />
          </Field>
          <Field label="Booking Info" className="col-span-2 sm:col-span-3 lg:col-span-4">
            <Textarea rows={2} value={f.bookingInfo} onChange={text("bookingInfo")} />
          </Field>
        </div>
      </Card>

      <Card title="Upload Documents">
        <DocumentsInput titled value={f.documents} onChange={(documents) => set("documents", documents)} />
      </Card>

      <div className="flex items-center justify-end gap-3">
        <AutosaveNote at={dirty ? autosave.savedAt : null} />
        {dirty && <span className="text-xs text-amber-700">You have unsaved changes</span>}
        <Button type="submit" disabled={requireChanges && !dirty}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
