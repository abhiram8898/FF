"use client";

/* eslint-disable @next/next/no-img-element -- tracking screenshots are user-uploaded data URLs */
import { useRef, useState } from "react";
import { ClipboardPaste, Eye, ImagePlus, Send, Trash2 } from "lucide-react";
import { useLookups, useStore } from "@/lib/store";
import type { Enquiry, Job, StoredDoc } from "@/lib/types";
import { cn, fmtDateTime, imageToStoredDoc, openStoredDoc } from "@/lib/utils";
import { ComposeEmail } from "./ComposeEmail";
import { DocumentsInput } from "./inputs";
import { Button, Card, Fog, Input, Modal } from "./ui";

/**
 * Item 15: the shipment's documents on the Booking screen, before the AWB is executed: upload with a title,
 * view, download, remove and email them. Once the job exists they are the job's documents (the same ones the
 * Documents screen merges), so nothing is hidden until the AWB is done.
 */
export function DocumentsPanel({ enq, job, bare }: { enq?: Enquiry; job?: Job; bare?: boolean }) {
  const { actions } = useStore();
  const [sending, setSending] = useState(false);
  const docs = (job ? job.documents : enq?.documents) ?? [];
  const save = (next: StoredDoc[]) => (job ? actions.setJobDocs(job.id, next) : enq && actions.setEnquiryDocs(enq.id, next));
  const body = (
    <div className="space-y-2">
      <p className="text-xs text-slate-500">
        Upload booking documents with a title name, e.g. Shipping Bill, Booking Confirmation, Packing List. They can be viewed and sent now, and are merged with the AWB later.
      </p>
      <DocumentsInput titled value={docs} onChange={save} />
      {docs.length > 0 && (
        <div className="flex justify-end">
          <Button size="sm" variant="secondary" onClick={() => setSending(true)}>
            <Send size={14} aria-hidden /> Send documents
          </Button>
        </div>
      )}
      {sending && <SendDocumentsFlow docs={docs} enq={enq} job={job} onClose={() => setSending(false)} />}
    </div>
  );
  if (bare) return body;
  return <Card title={`Documents${docs.length ? ` (${docs.length})` : ""}`}>{body}</Card>;
}

/** Pick which documents to send, then the compose box (to the customer and shipper by default) */
function SendDocumentsFlow({ docs, enq, job, onClose }: { docs: StoredDoc[]; enq?: Enquiry; job?: Job; onClose: () => void }) {
  const { state, actions } = useStore();
  const { customer } = useLookups();
  const [picked, setPicked] = useState<string[]>(docs.map((d) => d.id));
  const [composing, setComposing] = useState(false);
  const ref = job?.ref ?? enq?.ref ?? "";
  const cust = customer(job?.customerId ?? enq?.customerId);
  const shipper = customer(job?.shipperId);
  const to = [...new Set([cust?.email, shipper?.email].filter(Boolean) as string[])];
  const chosen = docs.filter((d) => picked.includes(d.id));

  if (composing) {
    return (
      <ComposeEmail
        title={`Send documents · ${ref}`}
        initial={{
          to,
          cc: state.settings.company.email,
          subject: `Shipment documents – ${ref}`,
          body: `Dear ${cust?.contact || cust?.name || "Sir / Madam"},\n\nPlease find attached the documents for ${ref}:\n${chosen.map((d) => `• ${d.title}`).join("\n")}`,
        }}
        attachments={chosen.map((d) => d.fileName)}
        onClose={onClose}
        onSend={(mail) => {
          actions.sendDocuments(mail, { enquiryId: enq?.id ?? job?.enquiryId, jobId: job?.id }, chosen.map((d) => d.fileName));
          onClose();
        }}
      />
    );
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={`Send documents · ${ref}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!chosen.length} onClick={() => setComposing(true)}>
            Next: compose email
          </Button>
        </>
      }
    >
      <p className="mb-2 text-sm text-slate-600">Pick the documents to attach.</p>
      <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
        {docs.map((d) => (
          <li key={d.id} className="flex items-center gap-3 px-3 py-2 text-sm">
            <input
              type="checkbox"
              className="accent-brand-600"
              checked={picked.includes(d.id)}
              onChange={() => setPicked((p) => (p.includes(d.id) ? p.filter((x) => x !== d.id) : [...p, d.id]))}
              aria-label={`Attach ${d.title}`}
            />
            <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{d.title}</span>
            <span className="truncate text-xs text-slate-500">{d.fileName}</span>
            {d.dataUrl && (
              <button type="button" onClick={() => openStoredDoc(d)} className="rounded p-1.5 text-sky-600 hover:bg-sky-50" aria-label={`View ${d.title}`} title="View">
                <Eye size={14} />
              </button>
            )}
          </li>
        ))}
      </ul>
    </Modal>
  );
}

/**
 * Item 16: Shipment Tracking, the step after Complete. Paste (Ctrl/⌘+V) or upload screenshots of the airline's
 * tracking page; the date and the user are filled in automatically. Linked to the job.
 */
export function TrackingPanel({ job }: { job: Job }) {
  const { actions } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const entries = job.tracking ?? [];

  const add = async (files: File[]) => {
    const images = files.filter((f) => f.type.startsWith("image/"));
    if (!images.length) return setError(files.length ? "Only images can be added here (PNG, JPG…)." : "");
    setError("");
    setBusy(true);
    try {
      const docs = await Promise.all(images.map((f) => imageToStoredDoc(f, `Tracking ${job.ref}`)));
      actions.addTracking(
        job.id,
        docs.map((image) => ({ image, note: note.trim() })),
      );
      setNote("");
    } catch {
      setError("That image couldn't be read. Try another file.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <Card title={<span id="tracking">Shipment Tracking{entries.length ? ` (${entries.length})` : ""}</span>} className="scroll-mt-3">
      <div
        tabIndex={0}
        role="group"
        aria-label="Paste a tracking screenshot here"
        onPaste={(e) => {
          const files = [...e.clipboardData.files];
          if (files.length) {
            e.preventDefault();
            add(files);
          }
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          add([...e.dataTransfer.files]);
        }}
        className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 p-3 focus-visible:border-brand-500 focus-visible:outline-none"
      >
        <div className="flex flex-wrap items-center gap-2">
          <ClipboardPaste size={18} className="text-slate-400" aria-hidden />
          <span className="text-sm text-slate-600">Click here and paste a screenshot (Ctrl/⌘ + V), drop images, or</span>
          <Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()} disabled={busy}>
            <ImagePlus size={14} aria-hidden /> {busy ? "Adding…" : "Upload images"}
          </Button>
          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => add([...(e.target.files ?? [])])} />
        </div>
        <Input className="mt-2" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note for the next image (optional), e.g. Departed DXB 14:20" aria-label="Tracking note" />
        <p className="mt-1.5 text-xs text-slate-500">The date and your user name are added automatically.</p>
      </div>
      {error && (
        <div className="mt-2">
          <Fog onClose={() => setError("")}>{error}</Fog>
        </div>
      )}
      {entries.length > 0 ? (
        <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {entries.map((t) => (
            <li key={t.id} className="overflow-hidden rounded-xl bg-white ring-1 ring-slate-200">
              <button type="button" onClick={() => openStoredDoc(t.image)} className="block w-full bg-slate-100" title="Open full size">
                <img src={t.image.dataUrl} alt={t.note || `Tracking screenshot ${fmtDateTime(t.at)}`} className="h-36 w-full object-cover object-top" />
              </button>
              <div className="flex items-start justify-between gap-2 p-2.5 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-slate-800">{fmtDateTime(t.at)}</div>
                  <div className="text-slate-500">by {t.by}</div>
                  {t.note && <div className={cn("mt-1 text-slate-700")}>{t.note}</div>}
                </div>
                <button
                  type="button"
                  onClick={() => window.confirm("Remove this tracking update?") && actions.deleteTracking(job.id, t.id)}
                  className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  aria-label={`Remove tracking update from ${fmtDateTime(t.at)}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-slate-500">No tracking updates yet.</p>
      )}
    </Card>
  );
}
