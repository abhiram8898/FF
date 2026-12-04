"use client";

import { useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
import { useStore } from "@/lib/store";
import type { Enquiry } from "@/lib/types";
import { fmtDate } from "@/lib/utils";
import { Button, Field, Input, Modal, revealMissing } from "./ui";

/*
 * The job's first stages, after the client confirmed the quotation (the Enquiry screen stops at the
 * confirmation): the shipment date, the airline booking, and editing them later. Shipment date and booking are
 * kept on the enquiry record and copied to the job.
 */

export function ShipmentDateForm({ enq }: { enq: Enquiry }) {
  const { actions } = useStore();
  const [date, setDate] = useState(enq.requestedDate || "");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        actions.confirmShipmentDate(enq.id, date);
      }}
    >
      <p className="mb-3 text-sm text-slate-700">
        The client confirmed the rate. <b>Follow up for the shipment date</b> and enter it once confirmed. The job then moves to <i>Booking in Progress</i>.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Confirmed shipment date">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </Field>
        <Button type="submit">Confirm shipment date</Button>
      </div>
    </form>
  );
}

export function BookingForm({ enq, portalUrl, carrierName, carrierCode }: { enq: Enquiry; portalUrl?: string; carrierName?: string; carrierCode?: string }) {
  const { actions } = useStore();
  const [b, setB] = useState({ ref: "", flightNo: carrierCode ? `${carrierCode} ` : "", flightDate: enq.shipmentDate ?? "" });
  const extLink = "inline-flex items-center gap-1.5 text-xs font-medium text-brand-700 hover:underline";
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        actions.confirmBooking(enq.id, b);
      }}
    >
      <p className="mb-2 text-sm text-slate-700">
        Book the shipment{carrierName && <> with <b>{carrierName}</b></>} in the airline portal{enq.shipmentDate && <> for {fmtDate(enq.shipmentDate)}</>}, then record the
        confirmation below.
      </p>
      <div className="mb-3 flex flex-wrap gap-x-3 gap-y-1">
        {portalUrl && (
          <a href={portalUrl} target="_blank" rel="noopener noreferrer" className={extLink}>
            <ExternalLink size={13} aria-hidden /> {carrierName} booking portal
          </a>
        )}
        <a href={`https://www.flightradar24.com/data/airports/${enq.pol.toLowerCase()}/routes`} target="_blank" rel="noopener noreferrer" className={extLink}>
          <ExternalLink size={13} aria-hidden /> Flight routings (Flightradar24)
        </a>
        <a href={`https://www.skyscanner.co.in/transport/flights/${enq.pol.toLowerCase()}/${enq.pod.toLowerCase()}/`} target="_blank" rel="noopener noreferrer" className={extLink}>
          <ExternalLink size={13} aria-hidden /> Flights {enq.pol} → {enq.pod} (Skyscanner)
        </a>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <Field label="Booking reference">
          <Input value={b.ref} onChange={(e) => setB({ ...b, ref: e.target.value })} required />
        </Field>
        <Field label="Flight no.">
          <Input value={b.flightNo} onChange={(e) => setB({ ...b, flightNo: e.target.value })} required />
        </Field>
        <Field label="Flight date">
          <Input type="date" value={b.flightDate} onChange={(e) => setB({ ...b, flightDate: e.target.value })} required />
        </Field>
        <div className="flex items-end">
          <Button type="submit" className="w-full">
            Booking Confirmed
          </Button>
        </div>
      </div>
      <p className="mt-2 text-xs text-slate-500">The client is notified on WhatsApp. Next action: Execute AWB.</p>
    </form>
  );
}

/** Item 2: the confirmed shipment date and the airline booking stay editable; the job's flight follows */
export function BookingEditModal({ enq, onClose }: { enq: Enquiry; onClose: () => void }) {
  const { actions } = useStore();
  const [date, setDate] = useState(enq.shipmentDate ?? "");
  const [b, setB] = useState({ ref: enq.booking?.ref ?? "", flightNo: enq.booking?.flightNo ?? "", flightDate: enq.booking?.flightDate ?? "" });
  const changed = date !== (enq.shipmentDate ?? "") || (enq.booking && (b.ref !== enq.booking.ref || b.flightNo !== enq.booking.flightNo || b.flightDate !== enq.booking.flightDate));
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <Modal
      open
      onClose={onClose}
      title={`Shipment date & booking · ${enq.ref}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!changed}
            onClick={() => {
              if (!revealMissing(formRef.current)) return;
              actions.updateBooking(enq.id, { shipmentDate: date, ...(enq.booking && { booking: b }) });
              onClose();
            }}
          >
            Save
          </Button>
        </>
      }
    >
      <form ref={formRef} className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => e.preventDefault()}>
        <Field label="Shipment Date *">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </Field>
        {enq.booking && (
          <>
            <Field label="Booking reference *">
              <Input value={b.ref} onChange={(e) => setB({ ...b, ref: e.target.value })} required />
            </Field>
            <Field label="Flight no. *">
              <Input value={b.flightNo} onChange={(e) => setB({ ...b, flightNo: e.target.value })} required />
            </Field>
            <Field label="Flight date *">
              <Input type="date" value={b.flightDate} onChange={(e) => setB({ ...b, flightDate: e.target.value })} required />
            </Field>
          </>
        )}
        <p className="text-xs text-slate-500 sm:col-span-2">{enq.jobId ? "The job's booking reference and flight are updated too. " : ""}The change is kept as a version of the enquiry.</p>
      </form>
    </Modal>
  );
}

