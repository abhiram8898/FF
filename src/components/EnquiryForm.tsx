"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Mail, Plus, Trash2, UserPlus } from "lucide-react";
import { type EnquiryInput, useStore } from "@/lib/store";
import { INCOTERMS, MAX_CONNECTIONS, PRODUCT_TYPES, type ConnectionLeg, type DimRow, type Enquiry, type InboxEmail, type Port } from "@/lib/types";
import { readDraft, useAutosave } from "@/lib/autosave";
import {
  airlinesForRoute,
  balanceDims,
  dimRows,
  branchCode,
  buildRef,
  customersOnly,
  defaultFy,
  fmtPort,
  ratesForRoute,
  suggestedChargeable,
  today,
  uid,
  userNames,
  volumeCbm,
  volumetricWeight,
} from "@/lib/utils";
import { AutosaveNote, Badge, Button, Card, Field, Fog, Input, PageHeader, RestoredDraft, Select, Textarea, buttonCls, revealMissing, useUnsavedChanges } from "./ui";
import { DimensionRows } from "./inputs";
import { RouteInsights, WorkflowStepper, stageLinks } from "./workflow";

/** Best-effort extraction of enquiry fields from a customer's email */
function parseEmail(email: InboxEmail, ports: Port[], packageTypes: string[]): Partial<EnquiryInput> {
  const text = email.body;
  // Ports in the order they are first mentioned (by code or by city name)
  const found = ports
    .map((p) => {
      const hits = [text.search(new RegExp(`\\b${p.code}\\b`)), text.toLowerCase().indexOf(p.name.toLowerCase())].filter((i) => i >= 0);
      return { code: p.code, at: hits.length ? Math.min(...hits) : -1 };
    })
    .filter((p) => p.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((p) => p.code);
  const weight = text.match(/(\d+(?:\.\d+)?)\s*kg/i);
  const pkgs = text.match(/(\d+)\s*(cartons|boxes|bags|pallets|crates|cases)/i);
  const dims = text.match(/(\d+)\s*x\s*(\d+)\s*x\s*(\d+)\s*cm/i);
  const commodity = text.match(/Commodity:\s*(.+)/i);
  const pkgType = pkgs && packageTypes.find((t) => t.toLowerCase().startsWith(pkgs[2].toLowerCase().slice(0, 4)));
  return {
    pol: found[0] ?? "",
    pod: found[1] ?? "",
    grossWeight: weight ? Number(weight[1]) : 0,
    chargeableWeight: weight ? Number(weight[1]) : 0,
    packages: pkgs ? Number(pkgs[1]) : 1,
    ...(pkgType && { packageType: pkgType }),
    ...(dims && { length: Number(dims[1]), width: Number(dims[2]), height: Number(dims[3]) }),
    commodity: commodity?.[1].trim() ?? "",
    remarks: `From email: ${email.subject}`,
    sourceEmailId: email.id,
  };
}

type SaveMode = "save" | "rates" | "forward" | "request";

/** Connection routing: up to four legs, each with its airline, transit airport, flight and date */
export function ConnectionsEditor({ value, onChange }: { value: ConnectionLeg[]; onChange: (legs: ConnectionLeg[]) => void }) {
  const { state } = useStore();
  const set = (id: string, patch: Partial<ConnectionLeg>) => onChange(value.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  const move = (i: number, by: -1 | 1) => {
    const next = [...value];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next);
  };
  return (
    <div className="space-y-2">
      {value.map((l, i) => (
        <div key={l.id} className="grid grid-cols-2 items-end gap-2 rounded-lg border border-slate-200 bg-slate-50/50 p-2.5 sm:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
          <Field label={`Connection ${i + 1} · Airline`}>
            <Select value={l.airlineId} onChange={(e) => set(l.id, { airlineId: e.target.value })}>
              <option value="">Select airline</option>
              {state.airlines.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Transit airport">
            <Select value={l.transit} onChange={(e) => set(l.id, { transit: e.target.value })}>
              <option value="">Select</option>
              {state.ports
                .filter((p) => p.status === "Active" || p.code === l.transit)
                .map((p) => (
                  <option key={p.code} value={p.code}>
                    {fmtPort(p)}
                  </option>
                ))}
            </Select>
          </Field>
          <Field label="Flight no.">
            <Input value={l.flightNo} onChange={(e) => set(l.id, { flightNo: e.target.value.toUpperCase() })} />
          </Field>
          <Field label="Date">
            <Input type="date" value={l.date} onChange={(e) => set(l.id, { date: e.target.value })} />
          </Field>
          <div className="col-span-2 flex justify-end sm:col-span-1">
            <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="rounded p-1.5 text-slate-500 hover:bg-white disabled:opacity-30" aria-label={`Move connection ${i + 1} up`}>
              <ArrowUp size={14} />
            </button>
            <button type="button" onClick={() => move(i, 1)} disabled={i === value.length - 1} className="rounded p-1.5 text-slate-500 hover:bg-white disabled:opacity-30" aria-label={`Move connection ${i + 1} down`}>
              <ArrowDown size={14} />
            </button>
            <button type="button" onClick={() => onChange(value.filter((x) => x.id !== l.id))} className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={`Remove connection ${i + 1}`}>
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      ))}
      <Button
        size="sm"
        variant="secondary"
        disabled={value.length >= MAX_CONNECTIONS}
        title={value.length >= MAX_CONNECTIONS ? `Up to ${MAX_CONNECTIONS} connections` : undefined}
        onClick={() => onChange([...value, { id: uid(), airlineId: value.at(-1)?.airlineId ?? "", transit: "", flightNo: "", date: "" }])}
      >
        <Plus size={13} aria-hidden /> {value.length ? "Add next connection" : "Add connection"}
      </Button>
    </div>
  );
}

export function EnquiryForm({ existing, email }: { existing?: Enquiry; email?: InboxEmail }) {
  const router = useRouter();
  const { state, actions } = useStore();
  const { settings } = state;
  const customers = customersOnly(state.customers);
  const emailCustomer = customers.find((c) => c.email.toLowerCase() === email?.fromEmail.toLowerCase());
  const users = userNames(settings);

  // Item 20c: unsaved typing is kept in the browser per enquiry (or per new enquiry) and restored on return
  const draftKey = existing ? `enquiry:${existing.id}` : `enquiry:new${email ? `:${email.id}` : ""}`;
  const [base] = useState<EnquiryInput>(() => {
    if (existing) {
      // Strip the fields the form doesn't edit
      const rest: Partial<Enquiry> = { ...existing };
      for (const k of ["id", "no", "ref", "createdAt", "status", "statusAt", "rateRequests"] as const) delete rest[k];
      return { ...rest, dimensions: dimRows(existing) } as EnquiryInput;
    }
    const parsed = email ? parseEmail(email, state.ports, settings.packageTypes.map((p) => p.description)) : {};
    const packages = parsed.packages ?? 1;
    return {
      branch: settings.branches[0]?.name ?? "",
      financialYear: defaultFy(settings),
      enquiryDate: today(),
      customerId: emailCustomer?.id ?? "",
      cargoMode: "Air",
      shipmentMode: "Export",
      incoterm: "FOB",
      jobType: "Forwarding",
      pol: "",
      pod: "",
      route: "Direct",
      connections: [],
      commodity: "",
      productType: "Non-Perishable",
      packageType: settings.packageTypes[0]?.description ?? "",
      unitType: settings.unitTypes[0]?.short ?? "",
      packages: 1,
      grossWeight: 0,
      chargeableWeight: 0,
      length: 0,
      width: 0,
      height: 0,
      requestedDate: "",
      clearancePlace: settings.clearancePlaces[0]?.name ?? "",
      transitTime: "",
      airlineIds: [],
      salesPerson: users[0],
      pricingPerson: users[0],
      remarks: "",
      ...parsed,
      dimensions: [{ id: uid(), length: parsed.length ?? 0, width: parsed.width ?? 0, height: parsed.height ?? 0, packages }],
    };
  });
  const [restored, setRestored] = useState(() => readDraft<EnquiryInput>(draftKey));
  const [f, setF] = useState<EnquiryInput>(() => restored?.value ?? base);
  const dirty = JSON.stringify(f) !== JSON.stringify(base);
  useUnsavedChanges(dirty);
  const autosave = useAutosave(draftKey, f, dirty);
  const formRef = useRef<HTMLFormElement>(null);
  const [tried, setTried] = useState(false);
  // Chargeable weight follows the higher of gross and volumetric weight until the user edits it
  const [cwTouched, setCwTouched] = useState(!!existing && existing.chargeableWeight !== suggestedChargeable(existing, settings));
  const [fog, setFog] = useState("");
  // Settings → Ref Number Format: with automatic generation off the number is typed in
  const manualRef = !existing && !settings.enquiryRef.auto;
  const [typedRef, setTypedRef] = useState("");
  const refTaken = manualRef && state.enquiries.some((e) => e.ref.trim().toLowerCase() === typedRef.trim().toLowerCase());

  const set = <K extends keyof EnquiryInput>(k: K, v: EnquiryInput[K]) => setF((prev) => ({ ...prev, [k]: v }));
  // Weight and dimensions re-suggest the chargeable weight unless it was typed in
  const withCw = (next: EnquiryInput) => (cwTouched ? next : { ...next, chargeableWeight: suggestedChargeable(next, settings) });
  const setCargo = (k: "grossWeight", v: number) => setF((prev) => withCw({ ...prev, [k]: v }));
  // The total Number of Packages keeps the dimension rows tallied (items 8 & 9)
  const setPackages = (n: number) => setF((prev) => withCw({ ...prev, packages: n, dimensions: balanceDims(dimRows(prev), n) }));
  const setDims = (rows: DimRow[]) => setF((prev) => withCw({ ...prev, dimensions: rows }));
  const rows = dimRows(f);
  const overCounted = rows.reduce((t, r) => t + (r.packages || 0), 0) > f.packages;
  const suggested = suggestedChargeable(f, settings);
  const volumetric = volumetricWeight(f, settings.volumetricDivisor);

  const missing = [
    !f.customerId && "Customer",
    !f.pol && "Origin (POL)",
    !f.pod && "Destination (POD)",
    f.pol && f.pol === f.pod && "a POD different from the POL",
    f.route === "Connection" && !f.connections.length && "at least one connection",
    manualRef && !typedRef.trim() && "Enquiry ID",
    refTaken && "an Enquiry ID that isn't used yet",
    !f.commodity.trim() && "Commodity",
    !(f.grossWeight > 0) && "Gross Weight",
    !(f.chargeableWeight > 0) && "Chargeable Weight",
    overCounted && "dimension rows that add up to the Number of Packages",
  ].filter(Boolean) as string[];
  const valid = missing.length === 0;
  const nextRef =
    existing?.ref ??
    buildRef(settings.enquiryRef, {
      company: settings.refPrefix,
      client: state.customers.find((c) => c.id === f.customerId)?.code,
      branch: branchCode(settings, f.branch),
      pol: f.pol || "POL",
      pod: f.pod || "POD",
      year: f.enquiryDate.slice(0, 4),
      seq: state.counters.enquiry + 1,
    });
  const routeAirlines = f.pol && f.pod ? airlinesForRoute(state.airlines, f.pol, f.pod) : state.airlines;
  // FRD: show the previous shipments to the same destination as an insight while adding the enquiry
  const previousToPod = state.enquiries.filter((e) => e.pod === f.pod && e.id !== existing?.id).length;

  const submit = (mode: SaveMode) => {
    // Item 20b: outline what's missing and move to it
    setTried(true);
    if (!revealMissing(formRef.current) || !valid) return;
    // FRD IV: with no rates in the masters, show a message and keep the user on the screen
    if (mode === "rates" && !ratesForRoute(state.rates, f.pol, f.pod, existing?.id).length) {
      setFog(`There is no Rates updated in the masters (${f.pol} → ${f.pod}), please check with the respective airlines. Use Save & Forward to request rates.`);
      return;
    }
    const enq = actions.saveEnquiry({ ...f, connections: f.route === "Connection" ? f.connections : [] }, existing?.id, manualRef ? typedRef : undefined);
    autosave.clear();
    if (mode === "save") router.push(existing ? `/enquiries/${enq.id}` : "/enquiries");
    else router.push(`/enquiries/${enq.id}?open=${mode}`);
  };

  const portOptions = state.ports.filter((p) => p.status === "Active" || p.code === f.pol || p.code === f.pod).map((p) => (
    <option key={p.code} value={p.code}>
      {fmtPort(p)}
    </option>
  ));
  const userOptions = users.map((u) => <option key={u}>{u}</option>);

  return (
    <>
      <PageHeader
        back={existing ? { href: `/enquiries/${existing.id}`, label: existing.ref } : { href: "/enquiries", label: "Enquiries" }}
        title={existing ? `Edit Enquiry · ${existing.ref}` : "Add Enquiry"}
        subtitle={existing ? "Changes are saved as a new version and flow on to the quotation and job." : "Previous shipments and available rates are checked as you type."}
      />

      {/* Item 1: the workflow tracker from the very first screen */}
      <Card className="mb-3" bodyClassName="px-2 py-3">
        {existing ? <WorkflowStepper status={existing.status} links={stageLinks(state, existing)} /> : <WorkflowStepper status="New Enquiry" active={0} />}
      </Card>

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

      {email && (
        <div className="mb-3 flex flex-wrap items-start gap-3 rounded-xl border border-brand-200 bg-brand-50 p-3 text-sm">
          <Mail size={18} className="mt-0.5 shrink-0 text-brand-600" />
          <div className="min-w-0 flex-1">
            <div className="font-medium text-slate-800">
              From email: {email.subject} <span className="font-normal text-slate-500">({email.fromEmail})</span>
            </div>
            <div className="text-xs text-slate-500">Fields read from the email have been pre-filled. Please review.</div>
          </div>
          {!emailCustomer && !f.customerId && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                const [firstName, ...last] = email.fromName.split(" ");
                const c = actions.saveCustomer({
                  type: "Shipper",
                  status: "Draft",
                  code: "",
                  name: email.body.trim().split("\n").at(-1) || email.fromName,
                  address1: "",
                  address2: "",
                  country: "",
                  state: "",
                  city: "",
                  postalCode: "",
                  firstName,
                  middleName: "",
                  lastName: last.join(" "),
                  email: email.fromEmail,
                  phone: "",
                  altEmails: [],
                  altPhones: [],
                  pan: "",
                  gstin: "",
                  bankAccount: "",
                  documents: [],
                });
                set("customerId", c.id);
              }}
            >
              <UserPlus size={14} /> Add sender as customer
            </Button>
          )}
        </div>
      )}

      <form
        ref={formRef}
        noValidate
        className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_20rem]"
        onSubmit={(e) => {
          e.preventDefault();
          submit("save");
        }}
      >
        <div className="min-w-0 space-y-3">
          <Card title="Section 1 · Office selection">
            <div className="grid grid-cols-1 max-xs:*:col-span-full xs:grid-cols-2 gap-3 sm:grid-cols-4">
              <Field label="Branch">
                <Select value={f.branch} onChange={(e) => set("branch", e.target.value)}>
                  {settings.branches.map((b) => (
                    <option key={b.name}>{b.name}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Financial Year">
                <Select value={f.financialYear} onChange={(e) => set("financialYear", e.target.value)}>
                  {settings.financialYears
                    .filter((y) => y.status !== "Closed" || y.name === f.financialYear)
                    .map((y) => (
                      <option key={y.code} value={y.name}>
                        {y.name}
                      </option>
                    ))}
                </Select>
              </Field>
            </div>
          </Card>

          <Card title="Section 2 · Customer and routing">
            <div className="grid grid-cols-1 max-xs:*:col-span-full xs:grid-cols-2 gap-3 sm:grid-cols-4">
              {manualRef ? (
                <Field label="Enquiry ID *" hint={refTaken ? <span className="text-red-600">Already used</span> : "Automatic numbering is off (Settings)"}>
                  <Input value={typedRef} onChange={(e) => setTypedRef(e.target.value.toUpperCase())} placeholder={nextRef} required aria-invalid={tried && refTaken} />
                </Field>
              ) : (
                <Field label="Enquiry ID" hint="System-generated">
                  <Input value={nextRef} readOnly disabled />
                </Field>
              )}
              <Field label="Enquiry Date">
                <Input type="date" value={f.enquiryDate} onChange={(e) => set("enquiryDate", e.target.value)} required />
              </Field>
              <Field label="Customer *" className="col-span-2">
                <Select value={f.customerId} onChange={(e) => set("customerId", e.target.value)} required>
                  <option value="">Select customer</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Customer Type" hint="From the Stakeholders master">
                <Input value={state.customers.find((c) => c.id === f.customerId)?.type ?? ""} readOnly disabled />
              </Field>
              <Field label="Cargo Mode">
                <Select value={f.cargoMode} onChange={(e) => set("cargoMode", e.target.value as EnquiryInput["cargoMode"])}>
                  <option>Air</option>
                  <option>Sea</option>
                </Select>
              </Field>
              <Field label="Shipment Mode">
                <Select value={f.shipmentMode} onChange={(e) => set("shipmentMode", e.target.value as EnquiryInput["shipmentMode"])}>
                  <option>Export</option>
                  <option>Import</option>
                </Select>
              </Field>
              <Field label="INCO Terms">
                <Select value={f.incoterm} onChange={(e) => set("incoterm", e.target.value as EnquiryInput["incoterm"])}>
                  {INCOTERMS.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Job Type">
                <Select value={f.jobType} onChange={(e) => set("jobType", e.target.value as EnquiryInput["jobType"])}>
                  <option>Forwarding</option>
                  <option>Clearing</option>
                  <option>Both</option>
                </Select>
              </Field>
              <Field label="Origin (POL) *" className="col-span-2">
                <Select value={f.pol} onChange={(e) => set("pol", e.target.value)} required>
                  <option value="">Select origin</option>
                  {portOptions}
                </Select>
              </Field>
              <Field
                label="Destination (POD) *"
                className="col-span-2"
                hint={f.pol && f.pol === f.pod ? <span className="text-red-500">POL and POD must differ</span> : undefined}
              >
                <Select value={f.pod} onChange={(e) => set("pod", e.target.value)} required aria-invalid={tried && !!f.pol && f.pol === f.pod}>
                  <option value="">Select destination</option>
                  {portOptions}
                </Select>
              </Field>
              <Field label="Route">
                <Select value={f.route} onChange={(e) => set("route", e.target.value as EnquiryInput["route"])}>
                  <option>Direct</option>
                  <option>Connection</option>
                </Select>
              </Field>
              <Field label="Transit Time">
                <Input value={f.transitTime} onChange={(e) => set("transitTime", e.target.value)} placeholder="e.g. 1 day" />
              </Field>
              {f.route === "Connection" && (
                <div className="col-span-2 sm:col-span-4">
                  <ConnectionsEditor value={f.connections} onChange={(connections) => set("connections", connections)} />
                </div>
              )}
            </div>
          </Card>

          <Card title="Section 3 · Cargo details">
            <div className="grid grid-cols-1 max-xs:*:col-span-full xs:grid-cols-2 gap-3 sm:grid-cols-4">
              <Field label="Commodity *" className="col-span-2">
                <Input value={f.commodity} onChange={(e) => set("commodity", e.target.value)} placeholder="Cargo description" required />
              </Field>
              <Field label="Product Type">
                <Select value={f.productType} onChange={(e) => set("productType", e.target.value as EnquiryInput["productType"])}>
                  {PRODUCT_TYPES.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Package Type">
                <Select value={f.packageType} onChange={(e) => set("packageType", e.target.value)}>
                  {settings.packageTypes.map((p) => (
                    <option key={p.short} value={p.description}>
                      {p.description}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Gross Weight (kg) *">
                <Input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={f.grossWeight || ""}
                  onChange={(e) => setCargo("grossWeight", Number(e.target.value))}
                  required
                />
              </Field>
              <Field
                label="Chargeable Weight (kg) *"
                hint={
                  cwTouched && f.chargeableWeight !== suggested ? (
                    <button
                      type="button"
                      className="text-brand-700 hover:underline"
                      onClick={() => {
                        setCwTouched(false);
                        set("chargeableWeight", suggested);
                      }}
                    >
                      Changed by hand. Use the suggested {suggested} kg
                    </button>
                  ) : (
                    `Higher of gross and volumetric (${volumetric} kg)`
                  )
                }
              >
                <Input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={f.chargeableWeight || ""}
                  onChange={(e) => {
                    setCwTouched(true);
                    set("chargeableWeight", Number(e.target.value));
                  }}
                  required
                />
              </Field>
              <Field label="Unit Type">
                <Select value={f.unitType} onChange={(e) => set("unitType", e.target.value)}>
                  {settings.unitTypes.map((u) => (
                    <option key={u.short} value={u.short}>
                      {u.short}: {u.description}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Number of Packages" hint="Total for the shipment">
                <Input type="number" min="1" value={f.packages || ""} onChange={(e) => setPackages(Math.max(0, Number(e.target.value)))} />
              </Field>
              <Field label="Total Volume (CBM)" hint="All sizes">
                <Input value={volumeCbm(f).toFixed(4)} readOnly disabled />
              </Field>
              <div className="col-span-2 rounded-lg border border-slate-200 bg-slate-50/50 p-3 sm:col-span-4">
                <div className="mb-2 text-xs font-semibold text-slate-600">Dimensions · one row per package size</div>
                <DimensionRows rows={rows} total={f.packages} onChange={setDims} />
              </div>
              <Field label="Requested / Cargo-ready Date">
                <Input type="date" value={f.requestedDate} onChange={(e) => set("requestedDate", e.target.value)} />
              </Field>
              <Field label="Clearance Place">
                <Select value={f.clearancePlace} onChange={(e) => set("clearancePlace", e.target.value)}>
                  {[...new Set([f.clearancePlace, ...settings.clearancePlaces.map((c) => c.name)])].filter(Boolean).map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </Select>
              </Field>
              <div className="col-span-2 flex flex-col gap-1 sm:col-span-4">
                <span className="text-xs font-medium text-slate-600">Airline Name(s)</span>
                <div className="flex flex-wrap gap-x-3 gap-y-2 rounded-lg border border-slate-200 px-3 py-2.5">
                  {routeAirlines.length ? (
                    routeAirlines.map((a) => (
                      <label key={a.id} className="flex items-center gap-1.5 text-sm">
                        <input
                          type="checkbox"
                          className="accent-brand-600"
                          checked={f.airlineIds.includes(a.id)}
                          onChange={() => set("airlineIds", f.airlineIds.includes(a.id) ? f.airlineIds.filter((x) => x !== a.id) : [...f.airlineIds, a.id])}
                        />
                        {a.name}
                      </label>
                    ))
                  ) : (
                    <span className="text-sm text-slate-500">No airline serves this route.</span>
                  )}
                </div>
                <span className="text-xs text-slate-500">Send Rate Request mails these airlines straight away (one mail per airline).</span>
              </div>
              <Field label="Sales Person">
                <Select value={f.salesPerson} onChange={(e) => set("salesPerson", e.target.value)}>
                  {userOptions}
                </Select>
              </Field>
              <Field label="Assigned / Pricing Person">
                <Select value={f.pricingPerson} onChange={(e) => set("pricingPerson", e.target.value)}>
                  {userOptions}
                </Select>
              </Field>
              <Field label="Remarks" className="col-span-2">
                <Textarea rows={2} value={f.remarks} onChange={(e) => set("remarks", e.target.value)} />
              </Field>
            </div>
          </Card>

          {fog && <Fog onClose={() => setFog("")}>{fog}</Fog>}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-500" aria-live="polite">
              {!valid ? (
                <span className="text-amber-700">To save, fill in: {missing.join(", ")}.</span>
              ) : existing ? (
                <>Current status: <b>{existing.status}</b></>
              ) : (
                <>
                  Status on save: <span className="rounded-full bg-sky-50 px-2 py-0.5 font-medium text-sky-700">New Enquiry</span>
                </>
              )}
            </span>
            <div className="flex flex-wrap gap-2">
              <Link href={existing ? `/enquiries/${existing.id}` : "/enquiries"} className={buttonCls("secondary", "md")}>
                Cancel
              </Link>
              <AutosaveNote at={dirty ? autosave.savedAt : null} />
              <Button type="submit" variant="secondary">
                {existing ? "Save Changes" : "Save"}
              </Button>
              <Button onClick={() => submit("forward")} title="Save, then select the airlines to request rates from">
                Save & Forward
              </Button>
              <Button variant="secondary" onClick={() => submit("rates")} title="Save, then compare the rates available in the masters for this POL & POD">
                Compare Available Rate
              </Button>
              <Button
                variant="secondary"
                disabled={!f.airlineIds.length}
                onClick={() => submit("request")}
                title={f.airlineIds.length ? "Save, then email the rate request to the airlines ticked above" : "Tick the airline(s) above first"}
              >
                Send Rate Request
              </Button>
            </div>
          </div>
        </div>

        <aside className="space-y-3 lg:sticky lg:top-20 lg:self-start">
          {f.pod && previousToPod > 0 && (
            <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">
              <Badge className="mb-1 bg-white text-sky-800 ring-sky-200">Insight</Badge>
              <div>
                {previousToPod} previous shipment{previousToPod > 1 && "s"} to {f.pod}. See them under Route insights.
              </div>
            </div>
          )}
          <Card title="Route insights">
            <RouteInsights enquiry={{ ...f, id: existing?.id }} />
          </Card>
        </aside>
      </form>
    </>
  );
}
