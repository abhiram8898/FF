"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Clock, Eye, FileCheck2, FileStack, Merge, Send, Upload } from "lucide-react";
import { useLookups, useStore } from "@/lib/store";
import type { Job } from "@/lib/types";
import { fmtDateTime, matches, openStoredDoc } from "@/lib/utils";
import { DocList } from "@/components/inputs";
import { Badge, Button, Card, Modal, FilterBar, FilterSelect, type KpiDef, KpiFilters, kpiTest, NoResults, PageHeader, ResetFilters, RowActions, SearchField, StatusBadge, Table, linkCls } from "@/components/ui";
import { DispatchChaFlow, DocsUploadModal, MergeModal, docsLineStatus } from "@/components/jobflow";
import { awbLabel } from "@/components/awb";

const LINE_TONE: Record<ReturnType<typeof docsLineStatus>, string> = {
  "Awaiting AWB": "bg-slate-100 text-slate-700 ring-slate-200",
  "Pending Documents": "bg-amber-50 text-amber-800 ring-amber-200",
  "Uploading Completed": "bg-violet-50 text-violet-800 ring-violet-200",
  "Pre-alert Pending": "bg-sky-50 text-sky-800 ring-sky-200",
  "Booking Completed": "bg-emerald-50 text-emerald-800 ring-emerald-200",
};

type Dialog = { kind: "upload" | "merge" | "dispatch" | "view"; jobId: string } | null;

function Documents() {
  const { state } = useStore();
  const { customer, job, awbsOf } = useLookups();
  const params = useSearchParams();
  const [q, setQ] = useState("");
  const [line, setLine] = useState<"all" | ReturnType<typeof docsLineStatus>>("all");
  // "Manage Documents" from a job opens its upload pop-up straight away
  const [dialog, setDialog] = useState<Dialog>(params.get("job") ? { kind: "upload", jobId: params.get("job")! } : null);
  const open = job(dialog?.jobId);

  // Item 15: every live job, so documents can be uploaded, viewed and sent before the AWB is executed too
  const executed = (j: Job) => state.awbs.some((a) => a.jobId === j.id && a.status === "AWB Executed");
  const lineOf = (j: Job) => docsLineStatus(j, executed(j));
  const all = state.jobs.filter((j) => j.status !== "Cancelled" || j.documents.length > 0);
  const [kpi, setKpi] = useState<string | null>(null);
  const isLine = (s: ReturnType<typeof docsLineStatus>) => (j: Job) => lineOf(j) === s;
  const KPIS: KpiDef<Job>[] = [
    { id: "all", icon: FileStack, label: "All Jobs" },
    { id: "awaiting", icon: Clock, tone: "slate", label: "Awaiting AWB", test: isLine("Awaiting AWB") },
    { id: "pending", icon: Upload, tone: "amber", label: "Pending Documents", test: isLine("Pending Documents") },
    { id: "merge", icon: Merge, tone: "violet", label: "Merge Pending", test: isLine("Uploading Completed") },
    { id: "cha", icon: Send, tone: "sky", label: "Pre-alert Pending", test: isLine("Pre-alert Pending") },
    { id: "done", icon: FileCheck2, tone: "green", label: "Booking Completed", test: isLine("Booking Completed") },
  ];
  const kpiOk = kpiTest(KPIS, kpi);
  const filtered = !!q.trim() || line !== "all" || kpi !== null;
  const rows = all
    .filter(kpiOk)
    .filter((j) => (line === "all" || lineOf(j) === line) && matches(q, [j.ref, customer(j.customerId)?.name, j.awbNo, j.shipperName, ...awbsOf(j.id).map((a) => a.hawbNo), ...j.documents.map((d) => d.title)]))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const reset = () => {
    setQ("");
    setLine("all");
    setKpi(null);
  };

  return (
    <>
      <PageHeader title="Documents" subtitle="Upload, view and send each job's documents, from the booking on. Once the AWB is executed, merge them into one PDF and send the pre-alert to the shipper." />

      <KpiFilters cols={6} rows={all} kpis={KPIS} active={kpi} onChange={setKpi} />

      <FilterBar>
        <SearchField label="Search documents" value={q} onChange={setQ} placeholder="Search job, AWB, customer, shipper, document…" />
        <FilterSelect label="Line status" value={line} onChange={(e) => setLine(e.target.value as typeof line)}>
          <option value="all">All Status</option>
          {Object.keys(LINE_TONE).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </FilterSelect>
        <ResetFilters onClick={reset} disabled={!filtered} />
      </FilterBar>

      <Card bodyClassName="p-0">
        {rows.length ? (
          <Table>
            <thead>
              <tr>
                <th>Job No</th>
                <th>AWB</th>
                <th>Customer</th>
                <th>Shipper</th>
                <th className="text-right">Documents</th>
                <th>Merged</th>
                <th>Line Status</th>
                <th>Job Status</th>
                <th className="w-px whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((j) => {
                const jobAwbs = awbsOf(j.id);
                const status = lineOf(j);
                return (
                  <tr key={j.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap">
                      <Link href={`/shipments/${j.id}`} className={`${linkCls} font-mono text-xs`}>
                        {j.ref}
                      </Link>
                    </td>
                    <td className="font-mono text-xs whitespace-nowrap">{jobAwbs.length ? jobAwbs.map((a) => <div key={a.id}>{awbLabel(a)}</div>) : j.awbNo || "—"}</td>
                    <td className="max-w-44 truncate">{customer(j.customerId)?.name}</td>
                    <td className="max-w-40 truncate">{j.shipperName || <span className="text-amber-700">Not chosen</span>}</td>
                    <td className="text-right tabular-nums">{j.documents.length}</td>
                    <td className="text-xs whitespace-nowrap text-slate-600">
                      {j.merged ? (
                        j.merged.dataUrl ? (
                          <a href={j.merged.dataUrl} download={j.merged.fileName} className={linkCls}>
                            {fmtDateTime(j.merged.at)}
                          </a>
                        ) : (
                          fmtDateTime(j.merged.at)
                        )
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="whitespace-nowrap">
                      <Badge className={LINE_TONE[status]}>{status}</Badge>
                    </td>
                    <td className="whitespace-nowrap">
                      <StatusBadge status={j.status} />
                    </td>
                    <td className="whitespace-nowrap">
                      <RowActions
                        label={`Actions for ${j.ref}`}
                        items={[
                          // Item 18: view the job's documents (and the merged PDF)
                          { label: "View Documents", onSelect: () => setDialog({ kind: "view", jobId: j.id }) },
                          { label: "Upload Documents", onSelect: () => setDialog({ kind: "upload", jobId: j.id }) },
                          ...(j.uploadCompletedAt && executed(j) ? [{ label: "Merge Documents", onSelect: () => setDialog({ kind: "merge", jobId: j.id }) }] : []),
                          ...(j.merged ? [{ label: "Send Pre-alert to Shipper", onSelect: () => setDialog({ kind: "dispatch", jobId: j.id }) }] : []),
                          { label: "Open job", href: `/shipments/${j.id}` },
                        ]}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        ) : (
          <NoResults filtered={filtered} onClear={reset}>
            No jobs yet. Documents can be uploaded once a booking has a job.
          </NoResults>
        )}
      </Card>

      {open && dialog?.kind === "upload" && <DocsUploadModal job={open} onClose={() => setDialog(null)} onMerge={() => setDialog({ kind: "merge", jobId: open.id })} />}
      {open && dialog?.kind === "merge" && <MergeModal job={open} onClose={() => setDialog(null)} onDispatch={() => setDialog({ kind: "dispatch", jobId: open.id })} />}
      {open && dialog?.kind === "dispatch" && <DispatchChaFlow job={open} onClose={() => setDialog(null)} />}
      {open && dialog?.kind === "view" && <ViewDocumentsModal job={open} onClose={() => setDialog(null)} onUpload={() => setDialog({ kind: "upload", jobId: open.id })} />}
    </>
  );
}

/** Item 18: every document on a job, to view or download, with the merged PDF on top when there is one */
function ViewDocumentsModal({ job, onClose, onUpload }: { job: Job; onClose: () => void; onUpload: () => void }) {
  const merged = job.merged;
  return (
    <Modal
      open
      wide
      onClose={onClose}
      title={`Documents · ${job.ref}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button onClick={onUpload}>
            <Upload size={14} aria-hidden /> Upload Documents
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {merged && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-sky-50 px-3 py-2 text-sm ring-1 ring-sky-200">
            <span>
              Merged PDF <b>{merged.fileName}</b> · {fmtDateTime(merged.at)}
            </span>
            {merged.dataUrl && (
              <Button size="sm" variant="secondary" onClick={() => openStoredDoc(merged)}>
                <Eye size={14} aria-hidden /> View merged PDF
              </Button>
            )}
          </div>
        )}
        {job.documents.length ? <DocList docs={job.documents} /> : <p className="text-sm text-slate-500">No documents uploaded yet.</p>}
      </div>
    </Modal>
  );
}

export default function DocumentsPage() {
  return (
    <Suspense>
      <Documents />
    </Suspense>
  );
}
