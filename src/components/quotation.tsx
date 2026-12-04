"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLookups, useStore } from "@/lib/store";
import { QUOTATION_STATUSES, type Enquiry, type Quotation, type QuotationStatus } from "@/lib/types";
import { escapeHtml, f2, fmtDate, fmtDateTime, lineGst, lineNet, money, quoteLines, quoteTotals, volumetricWeight } from "@/lib/utils";
import { ComposeEmail } from "./ComposeEmail";
import { DocBand, DocBox, DocGrandTotal, DocInfo, FooterBanner, Letterhead, docTd, docTh } from "./letterhead";
import { Button, Field, Modal, Select, StatusBadge } from "./ui";

/** Charge groups as the customer sees them: the airline's lines, then clearance / agency (hidden lines left out) */
function customerGroups(q: Quotation, airlineName?: string) {
  const shown = quoteLines(q);
  return [
    { title: airlineName?.toUpperCase() ?? "AIRLINE CHARGES", lines: shown.filter((l) => l.group === "Airline") },
    { title: "CLEARANCE / AGENCY CHARGES", lines: shown.filter((l) => l.group === "Agency") },
  ].filter((g) => g.lines.length);
}

/** Printable sales quotation (item 14: colourful layout; item 4: charges ticked "hide" are left out) */
function QuotationDocument({ q }: { q: Quotation }) {
  const { state } = useStore();
  const { enquiry, customer, airline, portLabel } = useLookups();
  const enq = enquiry(q.enquiryId)!;
  const cust = customer(enq.customerId);
  const rate = state.rates.find((r) => r.id === q.rateId);
  const t = quoteTotals(q);
  const { company } = state.settings;
  const groups = customerGroups(q, airline(q.airlineId)?.name);

  return (
    <div className="doc-sheet text-xs text-[var(--doc-ink)]">
      <Letterhead />
      <DocBand
        title="Sales Quotation"
        meta={[
          ["Quotation No", q.ref],
          ["Date", fmtDate(q.createdAt)],
          ...(rate ? ([["Valid until", fmtDate(rate.validUntil)]] as [string, React.ReactNode][]) : []),
        ]}
      />

      <div className="grid gap-2 sm:grid-cols-3">
        <DocBox title="Quotation for">
          <div className="font-bold">M/s. {cust?.name}</div>
          <div className="whitespace-pre-line text-slate-700">{cust?.address}</div>
          {q.kindlyAttention && <div className="mt-1">Kind Attn: <b>{q.kindlyAttention}</b></div>}
        </DocBox>
        <DocBox title="Shipment" tone="mint">
          <DocInfo
            rows={[
              ["Terms", `${enq.incoterm} ${enq.cargoMode.toUpperCase()}`],
              ["Port of Loading", portLabel(enq.pol)],
              ["Port of Discharge", portLabel(enq.pod)],
              ["Commodity", enq.commodity.toUpperCase()],
            ]}
          />
        </DocBox>
        <DocBox title="Cargo" tone="cream">
          <DocInfo
            rows={[
              ["Dimension", q.cargoDimension],
              ["Total Packages", f2(enq.packages)],
              ["Gross Weight", `${f2(enq.grossWeight)} kg`],
              ["Volume Weight", `${f2(Math.max(volumetricWeight(enq), enq.chargeableWeight))} kg`],
            ]}
          />
        </DocBox>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[44rem] border-collapse">
          <thead>
            <tr>
              <th className={`${docTh} text-left`}>Particulars</th>
              <th className={docTh}>Currency</th>
              <th className={`${docTh} text-right`}>Rate</th>
              <th className={`${docTh} text-right`}>Unit</th>
              <th className={`${docTh} text-right`}>Ex Rate</th>
              <th className={`${docTh} text-right`}>Net Amount</th>
              <th className={`${docTh} text-right`}>GST%</th>
              <th className={`${docTh} text-right`}>Total GST</th>
              <th className={docTh}>Remarks</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g, gi) => {
              const net = g.lines.reduce((s, l) => s + lineNet(l, q.roe), 0);
              const gst = g.lines.reduce((s, l) => s + lineGst(l, q.roe), 0);
              return [
                <tr key={`${gi}-h`}>
                  <td colSpan={9} className={`${docTd} border-l-4 ${gi ? "border-l-[var(--doc-accent)] bg-[var(--doc-mint)]" : "border-l-[var(--doc-primary)] bg-[var(--doc-soft)]"} font-bold tracking-wide text-[var(--doc-primary)]`}>
                    {g.title}
                  </td>
                </tr>,
                ...g.lines.map((l, i) => (
                  <tr key={l.id} className={i % 2 ? "bg-slate-50" : ""}>
                    <td className={`${docTd} font-semibold`}>{l.particulars}</td>
                    <td className={`${docTd} text-center`}>{q.currency}</td>
                    {/* The customer sees the selling rate: rate + markup */}
                    <td className={`${docTd} text-right tabular-nums`}>{f2(l.rate + l.markup)}</td>
                    <td className={`${docTd} text-right tabular-nums`}>{f2(l.qty)}</td>
                    <td className={`${docTd} text-right tabular-nums`}>{f2(q.roe)}</td>
                    <td className={`${docTd} text-right tabular-nums`}>{f2(lineNet(l, q.roe))}</td>
                    <td className={`${docTd} text-right tabular-nums`}>{f2(l.gstPercent)}</td>
                    <td className={`${docTd} text-right tabular-nums`}>{f2(lineGst(l, q.roe))}</td>
                    <td className={docTd}>{l.remarks}</td>
                  </tr>
                )),
                <tr key={`${gi}-t`} className="bg-[var(--doc-cream)] font-semibold">
                  <td className={docTd} colSpan={4} />
                  <td className={`${docTd} text-right`}>Total</td>
                  <td className={`${docTd} text-right tabular-nums`}>{f2(net)}</td>
                  <td className={docTd} />
                  <td className={`${docTd} text-right tabular-nums`}>{f2(gst)}</td>
                  <td className={`${docTd} text-right tabular-nums`}>{f2(net + gst)}</td>
                </tr>,
              ];
            })}
            <tr className="bg-[var(--doc-soft)] font-bold">
              <td className={docTd} colSpan={5}>
                <span className="float-right">Total</span>
              </td>
              <td className={`${docTd} text-right tabular-nums`}>{f2(t.net)}</td>
              <td className={docTd} />
              <td className={`${docTd} text-right tabular-nums`}>{f2(t.gst)}</td>
              <td className={docTd} />
            </tr>
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <DocBox title="Routing" className="min-w-56">
          <DocInfo
            rows={[
              ["Routing", enq.route.toUpperCase()],
              ["Transit Time", enq.transitTime || (rate ? `${rate.transitDays} day${rate.transitDays !== 1 ? "s" : ""}` : "")],
              ["Rate Validity", rate ? fmtDate(rate.validUntil) : ""],
            ]}
          />
        </DocBox>
        <DocGrandTotal value={`INR ${f2(t.grand)}`} />
      </div>

      <DocBox title="Notes" tone="cream" className="mt-3">
        <p className="whitespace-pre-wrap">{q.terms}</p>
      </DocBox>
      <div className="mt-3 text-right font-semibold">
        For {company.name.toUpperCase()}
        <div className="mt-10 inline-block border-t border-[var(--doc-ink)] pt-1">Authorised Signatory</div>
      </div>
      <FooterBanner />
    </div>
  );
}

/**
 * Item 5: the rate blocks as an HTML table for the email body (email-safe inline styles). Exchange rate and
 * remarks are left out, as are charges ticked "hide".
 */
export function quoteRatesHtml(q: Quotation, enq: Pick<Enquiry, "route" | "transitTime">, airlineName?: string) {
  const t = quoteTotals(q);
  const cell = "border:1px solid #c9d6ee;padding:6px 8px;font-size:13px;";
  const num = `${cell}text-align:right;white-space:nowrap;`;
  const head = "border:1px solid #0b2a5b;background:#0b2a5b;color:#ffffff;padding:7px 8px;font-size:12px;text-align:left;";
  const rows = customerGroups(q, airlineName)
    .map((g, gi) => {
      const net = g.lines.reduce((s, l) => s + lineNet(l, q.roe), 0);
      const gst = g.lines.reduce((s, l) => s + lineGst(l, q.roe), 0);
      return [
        `<tr><td colspan="8" style="${cell}background:${gi ? "#e8f7f4" : "#eef4ff"};color:#1b47c0;font-weight:700;border-left:4px solid ${gi ? "#0f9b8e" : "#1b47c0"};">${escapeHtml(g.title)}</td></tr>`,
        ...g.lines.map(
          (l) =>
            `<tr><td style="${cell}font-weight:600;">${escapeHtml(l.particulars)}</td><td style="${cell}text-align:center;">${escapeHtml(q.currency)}</td><td style="${num}">${f2(l.rate + l.markup)}</td><td style="${num}">${f2(l.qty)}</td><td style="${num}">${f2(lineNet(l, q.roe))}</td><td style="${num}">${f2(l.gstPercent)}</td><td style="${num}">${f2(lineGst(l, q.roe))}</td><td style="${num}">${f2(lineNet(l, q.roe) + lineGst(l, q.roe))}</td></tr>`,
        ),
        `<tr style="background:#fdf7ea;font-weight:700;"><td colspan="4" style="${cell}text-align:right;">Total</td><td style="${num}">${f2(net)}</td><td style="${cell}"></td><td style="${num}">${f2(gst)}</td><td style="${num}">${f2(net + gst)}</td></tr>`,
      ].join("");
    })
    .join("");
  return [
    `<table style="border-collapse:collapse;width:100%;max-width:760px;font-family:Arial,Helvetica,sans-serif;color:#0b2a5b;margin-top:8px;">`,
    `<thead><tr><th style="${head}">Particulars</th><th style="${head}text-align:center;">Currency</th><th style="${head}text-align:right;">Rate</th><th style="${head}text-align:right;">Unit</th><th style="${head}text-align:right;">Net Amount</th><th style="${head}text-align:right;">GST%</th><th style="${head}text-align:right;">Total GST</th><th style="${head}text-align:right;">Amount</th></tr></thead>`,
    `<tbody>${rows}<tr style="background:#eef4ff;font-weight:700;"><td colspan="4" style="${cell}text-align:right;">Grand Total</td><td style="${num}">${f2(t.net)}</td><td style="${cell}"></td><td style="${num}">${f2(t.gst)}</td><td style="${num}">INR ${f2(t.grand)}</td></tr></tbody>`,
    `</table>`,
    `<p style="font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#0b2a5b;margin:8px 0 0;"><b>Routing:</b> ${escapeHtml(enq.route.toUpperCase())} &nbsp;·&nbsp; <b>Transit Time:</b> ${escapeHtml(enq.transitTime || "—")}</p>`,
  ].join("");
}

/** Item 6: Duplicate asks first; Yes copies the enquiry and the quotation as editable drafts */
export function DuplicateQuotationModal({ q, onClose }: { q: Quotation; onClose: () => void }) {
  const router = useRouter();
  const { actions } = useStore();
  const { enquiry } = useLookups();
  return (
    <Modal
      open
      onClose={onClose}
      title="Duplicate quotation?"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            No
          </Button>
          <Button
            onClick={() => {
              const copy = actions.duplicateQuotation(q.id);
              onClose();
              router.push(`/quotations/${copy.id}`);
            }}
          >
            Yes, duplicate
          </Button>
        </>
      }
    >
      <p className="text-sm text-slate-700">
        This makes a copy of quotation <b>{q.ref}</b> and its enquiry <b>{enquiry(q.enquiryId)?.ref}</b>, with new numbers. Both copies are drafts you can edit before sending.
      </p>
    </Modal>
  );
}

export function PreviewModal({ q, onClose, onSend }: { q: Quotation; onClose: () => void; onSend?: () => void }) {
  return (
    <Modal
      open
      onClose={onClose}
      title={`Preview · ${q.ref}`}
      wide
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-slate-500">Print this preview or save it as PDF from your browser.</span>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
            <Button variant="secondary" onClick={() => window.print()}>
              Print / Save PDF
            </Button>
            {onSend && <Button onClick={onSend}>Send to Customer</Button>}
          </div>
        </div>
      }
    >
      <QuotationDocument q={q} />
    </Modal>
  );
}

/** FRD XI–XV: Send to Customer → Compose Email (customer email from masters, PDF attached) */
export function SendQuotationFlow({ q, reminder, onClose }: { q: Quotation; reminder?: boolean; onClose: () => void }) {
  const { state, actions } = useStore();
  const { enquiry, customer, portLabel, airline } = useLookups();
  const enq = enquiry(q.enquiryId)!;
  const cust = customer(enq.customerId);
  const total = money(quoteTotals(q).grand);

  return (
    <ComposeEmail
      title={reminder ? "Send Reminder to Customer" : "Compose Email"}
      initial={{
        to: cust?.email ? [cust.email] : [],
        cc: state.settings.company.email,
        subject: `${reminder ? "Reminder: " : ""}Quotation ${q.ref} – ${portLabel(enq.pol)} to ${portLabel(enq.pod)}`,
        body: reminder
          ? `Dear ${q.kindlyAttention || "Sir / Madam"},\n\nThis is a gentle reminder on our quotation ${q.ref} (${total}) sent on ${fmtDate(q.sentAt)}.\n\nKindly confirm so that we can proceed with the booking.`
          : `Dear ${q.kindlyAttention || "Sir / Madam"},\n\nPlease find our quotation ${q.ref} for your ${enq.commodity} shipment from ${portLabel(enq.pol)} to ${portLabel(enq.pod)} below (also attached as PDF).\n\nKindly confirm the rate and the shipment date to proceed with the booking.`,
      }}
      attachments={[`${q.ref}.pdf`]}
      appendix={reminder ? undefined : quoteRatesHtml(q, enq, airline(q.airlineId)?.name)}
      onClose={onClose}
      onSend={(mail) => {
        if (reminder) actions.sendQuotationReminder(q.id, mail);
        else actions.sendQuotation(q.id, mail);
        onClose();
      }}
    />
  );
}

/**
 * Where "Take Action" leads for a quotation: the editor while it's a draft, the status / reminder dialog while
 * waiting on the client (null), and once confirmed the job, where the shipment continues.
 */
export function takeActionHref(q: Quotation, jobId?: string): string | null {
  if (q.status === "Draft") return `/quotations/${q.id}`;
  if (q.status === "Quote Confirmation Pending") return null;
  return jobId ? `/shipments/${jobId}#next-action` : `/enquiries/${q.enquiryId}#next-action`;
}

/** Change Quotation Status on the Enquiry screen: up to the client's confirmation, which hands over to the job */
const ENQUIRY_QUOTE_STATUSES: { status: QuotationStatus; label: string }[] = [
  { status: "Draft", label: "Draft" },
  { status: "Quote Confirmation Pending", label: "Quote Confirmation Pending" },
  { status: "Waiting for Shipment Date", label: "Confirmed by the client (creates the job)" },
  { status: "Cancelled", label: "Cancelled" },
  { status: "Lost", label: "Lost" },
];

/** FRD XVI / XVIII: Quotation Actions (update status, send reminder) */
export function QuotationActionsModal({ q, onClose }: { q: Quotation; onClose: () => void }) {
  const router = useRouter();
  const { actions } = useStore();
  const { enquiry } = useLookups();
  // Once a job exists the job owns the status
  const hasJob = !!enquiry(q.enquiryId)?.jobId;
  const [status, setStatus] = useState<QuotationStatus>(q.status);
  const [reminder, setReminder] = useState(false);

  if (reminder) return <SendQuotationFlow q={q} reminder onClose={onClose} />;

  return (
    <Modal
      open
      onClose={onClose}
      title="Quotation Actions"
      footer={
        <div className="flex w-full flex-wrap justify-between gap-2">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <div className="flex gap-2">
            <Button variant="secondary" disabled={!q.sentAt} onClick={() => setReminder(true)}>
              Send Reminder
            </Button>
            <Button
              disabled={status === q.status || hasJob}
              onClick={() => {
                const job = actions.setQuotationStatus(q.id, status);
                onClose();
                // Confirmed: the shipment continues on the new job
                if (job) router.push(`/shipments/${job.id}`);
              }}
            >
              Update Status
            </Button>
          </div>
        </div>
      }
    >
      <div className="mb-3 flex items-center gap-2 text-sm">
        <b>{q.ref}</b> · <StatusBadge status={q.status} />
      </div>
      <Field
        label="Update Status"
        hint={
          hasJob
            ? "The client confirmed this quotation and the shipment continues on its job. Change the status on the job instead."
            : status === "Waiting for Shipment Date" && status !== q.status
              ? "Creates the job: the shipment date, booking, AWB and documents follow on the Job screen."
              : undefined
        }
      >
        <Select value={status} disabled={hasJob} onChange={(e) => setStatus(e.target.value as QuotationStatus)}>
          {(hasJob ? QUOTATION_STATUSES.map((s) => ({ status: s, label: s })) : ENQUIRY_QUOTE_STATUSES).map((o) => (
            <option key={o.status} value={o.status}>
              {o.label}
            </option>
          ))}
        </Select>
      </Field>
      <p className="mt-3 text-xs text-slate-500">
        {q.sentAt ? `Sent ${fmtDateTime(q.sentAt)}.` : "Not sent yet."}
        {q.reminders.length > 0 && ` ${q.reminders.length} reminder(s), last ${fmtDateTime(q.reminders.at(-1))}.`}
      </p>
    </Modal>
  );
}
