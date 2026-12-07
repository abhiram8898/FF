# Airsteam FF — User Guide

**Freight Forwarding SaaS · Direct Shipment (Air) · Phase 1 POC**
Based on *Airsteam FF – FRD – POC, Phase 01 (14-Oct-2026)*

This guide explains how to use the application from start to finish:

- receiving a customer's enquiry by email and entering it
- getting airline rates, from the rate masters or by requesting them from airlines
- building, previewing and sending the quotation
- following up for the shipment date and booking with the airline
- receiving the invoice and packing list, converting to a shipment job and issuing the AWB

---

## Contents

1. [Getting started](#1-getting-started)
2. [The flow at a glance](#2-the-flow-at-a-glance)
3. [Menu and navigation](#3-menu-and-navigation)
4. [Dashboard](#4-dashboard)
5. [Step-by-step: handling a shipment](#5-step-by-step-handling-a-shipment)
   - 5.1 [Receive the enquiry in the Mail Box](#51-receive-the-enquiry-in-the-mail-box)
   - 5.2 [Add the enquiry](#52-add-the-enquiry)
   - 5.3 [Compare Available Rate: rates from the masters](#53-compare-available-rate-rates-from-the-masters)
   - 5.4 [Save & Forward: request rates from airlines](#54-save--forward-request-rates-from-airlines)
   - 5.5 [Follow up: view requests and send reminders](#55-follow-up-view-requests-and-send-reminders)
   - 5.6 [Airline replies: Add to Enquiry](#56-airline-replies-add-to-enquiry)
   - 5.7 [Create the quotation](#57-create-the-quotation)
   - 5.8 [Preview and Send to Customer](#58-preview-and-send-to-customer)
   - 5.9 [Change Quotation Status: the client's decision](#59-change-quotation-status-the-clients-decision)
   - 5.10 [Confirm the shipment date (Job screen)](#510-confirm-the-shipment-date-job-screen)
   - 5.11 [Book in the airline portal (Job screen)](#511-book-in-the-airline-portal-job-screen)
   - 5.12 [Booking documents: upload, view and send](#512-booking-documents-upload-view-and-send)
   - 5.13 [The job's details](#513-the-jobs-details)
   - 5.14 [Execute the AWB (Master first, then House AWBs)](#514-execute-the-awb-master-first-then-house-awbs)
   - 5.15 [Documents, merge and pre-alert](#515-documents-merge-and-pre-alert)
   - 5.16 [Shipment Tracking](#516-shipment-tracking)
   - 5.17 [Going back to an earlier stage, and versions](#517-going-back-to-an-earlier-stage-and-versions)
6. [The enquiry page](#6-the-enquiry-page)
7. [Lists: Enquiries, Quotations, Shipments](#7-lists-enquiries-quotations-shipments)
8. [Masters](#8-masters)
9. [Settings](#9-settings)
10. [Statuses](#10-statuses)
11. [Emails and client notifications](#11-emails-and-client-notifications)
12. [How the numbers are calculated](#12-how-the-numbers-are-calculated)
13. [Practice walkthroughs with the demo data](#13-practice-walkthroughs-with-the-demo-data)
14. [FRD coverage](#14-frd-coverage)
15. [POC limitations](#15-poc-limitations)
16. [FAQ and troubleshooting](#16-faq-and-troubleshooting)

---

## 1. Getting started

### Running the app

```bash
cd airsteam-ff
npm install      # first time only
npm run dev
```

Open **http://localhost:3000**.

### About the data

- The app opens with **demo data**: customers, agents, airlines, airports, airline rate sheets, five enquiries at different stages, and emails in the Mail Box.
- Everything you do is **saved in your browser**. It survives a refresh, but it isn't shared with other users or browsers.
- **Reset demo data** (bottom of the left menu) deletes your changes and restores the demo data.

### Reference numbers

| Document | Format | Example |
|---|---|---|
| Enquiry | `EQ: <prefix>-<number>-<year>` | `EQ: AIS-0005-2026` |
| Quotation | Same number as the enquiry | `QT: AIS-0005-2026` |
| Shipment job | Same number as the enquiry | `JOB: AIS-0005-2026` |

The prefix (`AIS`) is set in **Settings → Ref Number**.

---

## 2. The flow at a glance

```mermaid
flowchart TD
    A[Enquiry email<br/><i>Mail Box</i>] --> B[Add Enquiry]
    B --> C{Rates in the<br/>masters?}
    C -- "Yes · Compare Available Rate" --> F[Compare rates →<br/>Use Rate]
    C -- "No · Save & Forward" --> D[Rate request email<br/>to airlines]
    D --> E[Airline replies →<br/>Add to Enquiry]
    E --> F
    F --> G[Create Job Quotation]
    G --> H[Save & Send to customer]
    H --> I{Client confirms?<br/><i>Change Quotation Status</i>}
    I -- "Confirmed · job created" --> J[Job: confirm the shipment date]
    J --> K[Job: book in the airline portal]
    K --> L[Job: Booking Confirmed]
    L --> O[Job: Execute AWB<br/><i>Master, then House AWBs</i>]
    O --> P[Upload & merge documents]
    P --> Q[Send Pre-alert to Shipper]
    Q --> R[Complete → Shipment Tracking]
    I -- No --> X[Cancelled / Lost]
```

**Enquiry and Job are separate.** The **Enquiry screen** covers the enquiry up to the client's decision: **Add Enquiry → Rate request → Send Quotation → Change Quotation Status**. When the quotation is marked **Confirmed by the client**, a **job is created automatically** and everything after that happens on the **Job screen**: shipment date, booking, AWB, documents, pre-alert and tracking.

Each screen has its own **workflow tracker**. A step that is done or in progress is a link: **click its circle to jump back to that stage** and view or edit what was saved there ([5.17](#517-going-back-to-an-earlier-stage-and-versions)).

**Enquiry tracker** (Add Enquiry, enquiry page, quotation). Once the quotation is confirmed, all four steps are done and a **Continues on job →** link opens the job.

| # | Step | In progress while | Clicking it opens |
|---|---|---|---|
| 1 | Enquiry | Add Enquiry (before the first save) | Edit Enquiry |
| 2 | Airline Rates | New Enquiry / Rate Requested | Compare Available Rate |
| 3 | Quotation | Rate Received | The quotation |
| 4 | Client Confirmation | Quote Confirmation Pending | Quotation Actions |

**Job tracker** (job page), with a **← From enquiry** link back:

| # | Step | In progress while (job status) | Clicking it opens |
|---|---|---|---|
| 1 | Job | (created at the client's confirmation) | The job |
| 2 | Shipment Date | Waiting for Shipment Date | Shipment date & booking |
| 3 | Booking | Booking in Progress | Shipment date & booking |
| 4 | AWB | Booking Confirmed / AWB In Progress | The AWB form |
| 5 | Upload Documents | AWB Executed, Pending Documents | Documents (upload) |
| 6 | Merge Documents | Documents Uploaded | The job's Next action |
| 7 | Send Pre-alert | Pre-alert Pending | The job's Next action |
| 8 | Complete | Booking Completed | The job |
| 9 | Shipment Tracking | Departed / Cargo In Transit | Shipment Tracking screenshots |

---

## 3. Menu and navigation

The menu follows the FRD:

| Group | Menu | Purpose |
|---|---|---|
| | **Dashboard** | Slides A–F, recent enquiries, mails needing action |
| | **Mail Box** | Inbox (customer enquiries and airline replies) and Sent. The yellow badge shows unread mails. |
| | **Client Notifications** | Log of WhatsApp / email updates sent to clients |
| **Enquiries** | **Enquiries** tab | All enquiries: Add Enquiry → Rate request → Send Quotation → Change Quotation Status |
| | **Quotations** tab | All quotations, with KPI cards |
| **Jobs** | **Jobs** | A separate screen: the jobs created when the client confirms a quotation (and from reservations). Shipment date, booking, AWB, documents and tracking are done here. |
| **Masters** | **Customers** | Shippers / consignees |
| | **Agents** | Forwarders, overseas agents, CHA, transporters |
| | **Airlines** | Airline emails, AWB prefix, airports served |
| | **Airline Rates** | Rate sheets used by *Compare Available Rate* |
| | **Email Logs** | Every email sent from the app |
| **Settings** | **Settings** | Company, ref numbers, ports, currency, lists, users, quotation format, alerts, AWB template |

**Top bar:** current user and **+ Add Enquiry**.
On phones and narrow windows, open the menu with the **☰** button at the top left. It closes when you pick a page.

**Detail pages** (enquiry, quotation, shipment) have a **← back** link above the title.

---

## 4. Dashboard

Eight **stage cards**. Click a card to open the list filtered to its entries.

| Slide | Shows enquiries with status |
|---|---|
| **A · Enquiries Pending to Confirm**: received from the client, yet to revert with rates | New Enquiry, Rate Received |
| **B · Rates Yet to Receive**: forwarded to airlines, waiting for rates | Rate Requested |
| **C · Quotation Pending to Confirm**: sent to the client, waiting for confirmation | Quote Confirmation Pending |
| **D · Waiting for Shipment Date** | Waiting for Shipment Date |
| **E · Waiting for Booking Confirmation** | Booking in Progress |
| **F · Booking Confirmed**: flight booked | Booking Confirmed |
| **G · AWB Pending**: job created, AWB not executed | AWB In Progress |
| **H · Document Upload Pending**: upload, merge & send the pre-alert | AWB Executed, Pending Documents · Documents Uploaded · Pre-alert Pending |

Below the slides:
- **Recent enquiries** with status and laps (time in the current status)
- **Mail Box: needs action**: customer enquiries and airline replies not yet linked to an enquiry
- **Recent client notifications**

---

## 5. Step-by-step: handling a shipment

### 5.1 Receive the enquiry in the Mail Box

1. Open **Mail Box** → **Inbox**.
2. Unread mails are **bold**. Each mail is tagged **Customer** or **Airline**. Mails already attached to an enquiry show **Linked**.
3. Click a mail to read it.
4. For a **customer** enquiry, click **+ Add to Enquiry**. A new enquiry opens, pre-filled from the mail.

> You can also start an enquiry without an email with **+ Add Enquiry** (top bar or Enquiries list).

### 5.2 Add the enquiry

**From an email**, a blue banner shows the source mail, and the app pre-fills what it can read:

- POL / POD (airport code like `COK`, or city name like `Kochi`), in the order mentioned
- gross weight (`180 kg`), which also sets the chargeable weight
- number and type of packages (`12 cartons`)
- dimensions (`55 x 45 x 40 cm`)
- commodity (a line starting `Commodity:`)
- customer, if the sender's email matches the customer master

If the sender isn't a known customer, click **Add sender as customer**.
Always review pre-filled values.

#### Section 1 · Office selection

| Field | Notes |
|---|---|
| Branch | From Settings → Lists |
| Financial Year | e.g. 2026-27 |

#### Section 2 · Customer and routing

| Field | Notes |
|---|---|
| Enquiry ID | System-generated (read-only) |
| Enquiry Date | Today by default, editable |
| Customer \* | From the customer master |
| Cargo Mode | Air / Sea |
| Shipment Mode | Export / Import |
| INCO Terms | FCA / FAS / FOB / CFR / CIF |
| Job Type | Forwarding / Clearing / Both |
| Origin (POL) \* | Shown as `KOCHI-COK-INDIA` (airport–code–country) |
| Destination (POD) \* | Shown as `COLOMBO-CMB-SRI LANKA`. Must differ from POL. |
| Route | e.g. Direct |

#### Section 3 · Cargo details

| Field | Notes |
|---|---|
| Commodity \* | Cargo description |
| Product Type | Perishable / Non-Perishable / Dangerous Cargo |
| Package Type | Cartons, Fiber board Boxes, Wooden Cases, … (Settings → Lists) |
| Gross Weight (kg) \* | |
| Chargeable Weight (kg) \* | **Pre-populated from gross weight.** If the volumetric weight is higher, a hint offers "Use it". |
| Unit Type | PCS, NOS, SET, DOZ, PRS, PAC, ROL |
| Number of Packages | Total for the shipment |
| Dimensions (rows) | One row per package size: **Length, Width, Height (cm), Number of Packages, Volume (CBM)**. Give the first size fewer packages than the total (e.g. 50 of 100) and a new row for the remaining 50 is added automatically. The rows are tallied against the Number of Packages ("50 + 50 = 100 of 100 · tallied"); **Add another size** adds a row by hand. |
| Total Volume (CBM) | Automatic: Σ packages × L × W × H ÷ 1,000,000 over all rows |
| Requested / Cargo-ready Date | |
| Clearance Place | From Settings → Lists |
| Transit Time | Free text |
| Airline Name(s) | Tick preferred airlines (only airlines serving the POL & POD are listed). They're pre-ticked when you forward. |
| Sales Person / Assigned (Pricing) Person | From Settings → Roles & Users |
| Remarks | |

#### Route insights (right-hand panel)

- **Airlines serving this route**
- **Rate availability**: green when rate sheets exist in the masters; amber "No rates updated in the masters…" when not
- **Previous shipments**: earlier enquiries with the **same destination**, **same POL & POD**, **same customer** and **same cargo**. Click one to open it.

#### Saving

| Button | What happens |
|---|---|
| **Save** | Saves with status **New Enquiry** and returns to the Enquiries list |
| **Save & Forward** | Saves and opens **Select Airlines to Request Rates** ([5.4](#54-save--forward-request-rates-from-airlines)) |
| **Compare Available Rate** | If rates exist in the masters for the POL & POD: saves and opens the compare pop-up ([5.3](#53-compare-available-rate-rates-from-the-masters)). If not: shows *"No rates updated in the masters…"* and keeps you on the screen without saving. |
| **Send Rate Request** | Saves and emails the airlines ticked under Airline Name(s) |

**Mandatory fields** are marked with a red **\***. If something is missing when you click a button, every missing field is outlined in red and the screen moves to the first one. A message next to the buttons lists what is still needed.

**Autosave:** while you type, the form is kept in your browser ("Draft autosaved 10:42"). If the page is closed, reloaded or the connection drops, opening the form again restores your typing with a banner; **Discard them** goes back to the saved version. The same applies to the quotation, job and AWB screens.

### 5.3 Compare Available Rate: rates from the masters

**Compare Available Rate** opens a pop-up laid out like the **Airline Rate Master**:

- an enquiry summary (enquiry, customer, POL, POD, commodity, gross/chargeable weight, packages, dimensions)
- every valid rate for the POL & POD, from the rate masters **and** from airline replies to this enquiry

| Column | Meaning |
|---|---|
| Compare | Tick to include in the comparison |
| Airline | With **Lowest/kg** on the cheapest valid rate per kg (as in the master), and *Airline reply* / *Added manually* for rates that came in for this enquiry |
| Charge Name, Charge Code, Route, Commodity | From the rate sheet |
| Min. Rate, N Rate, Slabs, Type, Valid From, Valid To | From the rate sheet |
| Rate for <chargeable weight> | The slab rate that applies to this enquiry's weight |
| Estimated Total\* | Higher of (chargeable weight × slab rate) or minimum rate, plus AWB fee and other airline charges; the cheapest is tagged **Best** |
| Action | **Use Rate** |

- **Compare Selected** shows only the ticked rates, with how much more each costs than the best. **Show All** returns to the full list.
- **Use Selected Rate & Create Quotation** (exactly one rate ticked) or **Use Rate** on a row creates the quotation and opens it ([5.7](#57-create-the-quotation)).

If there are no rates, the pop-up says so and offers **Send Rate Request** and **Update Rate**.

### 5.4 Save & Forward: request rates from airlines

1. **Select Airlines to Request Rates** lists airlines that serve the route, with their email from the Airline master. Airlines ticked on the enquiry are pre-selected; airlines already asked show *Already requested*.
2. Tick the airlines and click **Continue**.
3. The **Rate Request** email opens:
   - **To**: the selected airlines' emails (from the Airline master)
   - **CC / BCC**: optional
   - **Subject**: `Request for Air Freight Rate – KOCHI-COK-INDIA to COLOMBO-CMB-SRI LANKA [EQ: AIS-0006-2026]`
   - **Email Body**: enquiry reference, customer, shipment type, mode, POL, POD, commodity, packages, weights, dimensions/volume, requested date (editable)
   - **Company Signature** from Settings
4. Click **Send**.

Result:
- **One email per airline** (one rate per mail), each recorded in **Email Logs** and **Mail Box → Sent**
- The requests appear in **Forwarded Rate Requests** on the enquiry page
- Status becomes **Rate Requested**

> The enquiry reference in the subject is how an airline's reply is matched back to the enquiry ([5.6](#56-airline-replies-add-to-enquiry)).

### 5.5 Follow up: view requests and send reminders

The **Forwarded Rate Requests** card on the enquiry page lists every airline asked:

| Column | Shows |
|---|---|
| Airline / Email | |
| Sent | When the request went out |
| Reminders | How many, and when the last one was sent |
| Response | *Awaiting reply* · *Reply in Mail Box* (with an **Open reply** button) · *Rate received · INR x/kg* |

**Reminders:**
- **Remind all pending** (card header, shown when more than one airline hasn't replied) reminds **several airlines** at once. Pick them, then Continue.
- **Remind** on a row reminds one airline.

Either way the same mail box pop-up opens, with a reminder subject and body. Click **Send**.

> **Simulate reply** (demo only) drops a realistic rate reply from that airline into the Mail Box, so you can practise [5.6](#56-airline-replies-add-to-enquiry).

### 5.6 Airline replies: Add to Enquiry

1. Open **Mail Box** and the airline's reply (tagged **Airline**).
2. Click **+ Add to Enquiry**.
3. The pop-up:
   - **matches the enquiry** from the reference in the subject line (or lets you pick one)
   - shows the enquiry details
   - pre-fills the **rate quoted in the mail**: rate/kg, AWB fee, minimum charge, transit, valid until
4. Check the figures. Optionally tick **Also save to Airline Rate masters** to reuse the rate for future enquiries.
5. Click **Add to Enquiry**.

Result:
- the mail is linked to the enquiry
- the rate is stored against the enquiry (source *Airline Reply*) and appears in **Compare Available Rate**
- the request row shows **Rate received**
- status becomes **Rate Received**

Next, open **Compare Available Rate** and click **Use Rate**.

### 5.7 Create the quotation

**Create Job Quotation** opens with reference `QT: AIS-xxxx-yyyy` (the enquiry number) and status **Draft**.

The workflow tracker is shown at the top.

**1. Enquiry Details** (auto-populated from the enquiry, read-only): Ref No, Shipment Mode, Type of Load, INCO Terms, Customer Name, Address Line, Kindly Attention, POL, POD, Cargo Description, Gross Weight, CBM, Product, Package Box Type, Transit Time, Route.

**Cargo** (editable): Commodity, Number of Packages, Gross Weight, Chargeable Weight and the dimension rows. Saving the quotation copies these back to the **enquiry** and the **job** ([5.17](#517-going-back-to-an-earlier-stage-and-versions)). A new chargeable weight also updates the quantity of the per-kg charges.

**2. Second section**

| Field | Notes |
|---|---|
| Cargo Dimension | Built from the cargo above, e.g. `100 packages / 250 kgs (48 x 35 x 27 cm x 50, 40 x 30 x 20 cm x 50)` |
| Clearance Place | From Settings |
| Currency | Changing it fills in the ROE from Settings → Currency |
| ROE | Rate of exchange to INR |
| Carrier Name | Pre-set to the airline of the rate you used |
| Kindly Attention | Customer contact (from the customer master) |

**3. Rate entry: Airline Charges** (pre-filled from the rate)

| Particulars | Unit | Default |
|---|---|---|
| AIR FREIGHT CHARGES | Per kg × chargeable weight | Rate/kg (or **(MINIMUM)** per shipment, if the minimum charge is higher) |
| AIRWAY BILL FEES - AWA | Per shipment | AWB fee |

**Clearance / Agency Charges** (defaults from Settings → Quotation Format)

| Particulars | Unit | Default rate |
|---|---|---|
| CLEARANCE CHARGES | Per shipment | 3,500 |
| TERMINAL CHARGES-TSP | Per kg | 1.50 |
| LOADING/UNLOADING CHARGES | Per shipment | 800 |
| OVERTIME CHARGES | Per shipment | 0 |
| CERTIFICATE OF ORIGIN | Per shipment | 1,500 |

**Columns:** #, Particulars, Rate (FC), Mark Up, Unit, Qty, **Net Amount**, GST%, **Total GST**, **Total Amount**, Action (🗑 delete).
Use **+ Add** on a table header to add a line.

**Hide** (Clearance / Agency Charges only): tick the box on the left of a charge to leave it out of the quotation the customer receives: the preview, the PDF and the email. Hidden charges are not in the customer's grand total; the green bar shows how much is hidden.

- Net Amount = (Rate + Mark Up) × Qty × ROE
- Total GST = Net Amount × GST% (default from Settings)
- Total Amount = Net Amount + Total GST
- **Grand Total** = all Airline + Agency Total Amounts (except hidden charges), in INR. The green bar also shows airline, agency, GST and expected profit.

**Notes / Terms & Conditions**: default from Settings, editable.

**Buttons:** **Back to enquiry** (reads **Discard changes** when you have unsaved edits), **Preview**, **Save** (enabled when something changed), **Save & Send**.

> Every charge line needs a name. If a line's Particulars is empty, a message appears and **Save & Send** stays disabled until you name or delete it.

> The quotation stays editable at every stage (only a *Cancelled* or *Lost* quotation is read-only). Every save is kept as a **version** (**Versions** button). It can be sent again until the shipment date is confirmed and while no job exists.
> Using a different rate before sending replaces the draft. Once sent, it can't be replaced from Compare Available Rate.

**Duplicate** asks *"Duplicate quotation?"* first. **Yes, duplicate** copies the quotation **and its enquiry** with new numbers, as editable drafts, and opens the copy. **No** does nothing.

### 5.8 Preview and Send to Customer

**Preview** shows the customer-facing **Sales Quotation** in the colour layout: company letterhead with a colour rule, a **Sales Quotation** band with the quotation number, date and validity, tinted boxes for **Quotation for**, **Shipment** and **Cargo**, the charges table grouped by airline and clearance/agency (navy header, sub-totals), routing, the **Grand Total** box, notes and signature. Hidden charges are not shown.

Preview buttons: **Close**, **Print / Save PDF** (choose *Save as PDF* in the print dialog), **Send to Customer**.

**Send to Customer / Save & Send** opens **Compose Email**:
- **To**: picked automatically from the customer master
- **CC**: your company email
- **Subject**: `Quotation QT: AIS-0005-2026 – KOCHI-COK-INDIA to COLOMBO-CMB-SRI LANKA`
- **Body**: a short message (editable), followed by the **rates as an HTML table**: Particulars, Currency, Rate, Unit, Net Amount, GST%, Total GST, Amount, group totals, grand total, routing and transit time. Exchange rate and remarks are not included, nor are hidden charges. The table is shown under the message as *Included in the email body*.
- **Attachment**: `QT: AIS-0005-2026.pdf`
- Company signature

Click **Send**.

Result:
- quotation and enquiry status become **Quote Confirmation Pending**
- the mail is recorded in Email Logs
- a WhatsApp notification is sent to the client (if enabled in Settings → Alerts)

### 5.9 Change Quotation Status: the client's decision

Open **Quotation Actions** (on the quotation screen, or the **Client Confirmation** step) or **⋮ → Status Change / Reminder** (Quotations list):

- **Update Status**: Draft · Quote Confirmation Pending · **Confirmed by the client (creates the job)** · Cancelled · Lost
- **Send Reminder**: opens Compose Email with a reminder to the customer (available after the quotation is sent)
- Shows when it was sent and how many reminders went out

**When the client confirms**, choose *Confirmed by the client* and **Update Status**. A **job** is created from the quotation (status **Waiting for Shipment Date**) and opens straight away. The enquiry and quotation then follow the job's status; their status can't be changed from the Enquiry screen any more.

### 5.10 Confirm the shipment date (Job screen)

Job status **Waiting for Shipment Date**: the job's Next action asks you to follow up with the client.

1. Enter the **Confirmed shipment date**.
2. Click **Confirm shipment date**.

The job moves to **Booking in Progress** (the enquiry and quotation follow).

### 5.11 Book in the airline portal (Job screen)

Job status **Booking in Progress**: the job's Next action shows:

- **Open <carrier> portal**: the airline's booking portal (from the Airline master), in a new tab
- **Flight routings (Flightradar24)** and **Flights POL → POD (Skyscanner)**: free sources to check flight routings

After booking in the portal, enter the **Booking reference**, **Flight no.** (pre-filled with the airline code) and **Flight date** (pre-filled with the shipment date). Click **Booking Confirmed**.

Result: the job takes the booking reference and flight and moves to **Booking Confirmed**; the client gets a WhatsApp notification. Next action: **Execute AWB** (saving the AWB moves the job to *AWB In Progress*).

The shipment date and booking stay editable: **Shipment date & booking → Edit** on the job page (or click the *Shipment Date* / *Booking* step).

### 5.12 Booking documents: upload, view and send

From **Booking in Progress** on, documents can be handled **before the AWB is executed**, on the job: in its Next action while booking, and in the **Documents** card of the job page:

1. Type a **title** (e.g. *Shipping Bill*, *Booking Confirmation*, *Packing List*) and click **Upload documents**.
2. Each document has **View** (opens it in a new tab), **Download** and **Remove**; the title can be edited in place.
3. **Send documents**: tick the documents to attach, then the Compose Email opens (to the customer and shipper). The mail is logged as *Documents*.

They are the job's documents, ready to merge after the AWB.

### 5.13 The job's details

The job is created from the quotation when the client confirms it ([5.9](#59-change-quotation-status-the-clients-decision)). Its fields are pre-filled and edited on the job page (**Save changes**). (**Activate Job** from a reserved shipment still opens this form first.)

| Field | Notes |
|---|---|
| Airline | From the quotation |
| **On behalf of** | The branch the job is done for, when one branch books it for another. Defaults to the enquiry's branch. |
| **IATA Code** | Filled from **Settings → Company Set up → Branches** for the branch picked in *On behalf of*. It is also printed as the Agent's IATA Code on the AWB. |
| Weight (kg), Box, Commodity | From the quotation |
| **Cargo Dimension** | The dimension rows. Changing weight, boxes, commodity or dimensions here (now or later) updates the **quotation** and the **enquiry**. |

Saving the job later keeps a **version** each time (**Versions** on the job page).

### 5.14 Execute the AWB (Master first, then House AWBs)

**Execute AWB** always opens on the **Master AWB (MAWBL)**; there is no AWB type to choose. The Master and House sections look different (blue heading for the Master, green for a House AWB).

| Field | Notes |
|---|---|
| Master AWB No \* | The airline's 3-digit prefix + serial |
| Shipper \*, Consignee \*, first flight | Needed before the AWB can be executed |
| **Rate / Charge (per kg) \*** | Mandatory and **blank** to start with; the quoted rate is shown under it as a hint |
| Invoice Number / Invoice Date | Printed in the **Nature and Quantity of Goods** box |

**Create HAWBL** (bottom of the form) is enabled once the Master AWB is complete. It adds a House AWB tab, either **New HAWB (number only)** or **Copy this AWB's details** (number left empty). A House AWB has **HAWB by** (Own: next company number on save, or type one; Others: typed by hand), **House AWB No** and **HAWB Date**; the Master AWB number is shared.

**Weight check on Save:** if the AWB's **chargeable weight** or **CBM** differs from the booking, a pop-up shows *Booking* vs *AWB*. A **remark is mandatory** to save; the booking (enquiry, quotation and job) then takes the AWB's figures.

**Print:**

- The **Master AWB** lists every House AWB under it in the *Nature and Quantity of Goods* box (*CONSOLIDATION AS PER ATTACHED MANIFEST*, then each HAWB number, pieces, weight and shipper), with the invoice number and date.
- Copies use the **IATA colours**: Original 1 green, Original 2 pink, Original 3 blue, Copy 4 yellow; other copies plain. **With Stationary** (pre-printed forms) always prints plain.

When the customer confirms a sent draft (*Draft AWB Send*), **Execute Final AWB** (preview, job Next action, Airway Bills list) executes it. Every AWB on the job must be complete; the job moves to **AWB Executed, Pending Documents**.

### 5.15 Documents, merge and pre-alert

The **Documents** screen lists every live job. A job whose AWB isn't executed yet shows **Awaiting AWB**; its documents can still be uploaded, viewed and sent. Row actions: **View Documents** (each document and the merged PDF), **Upload Documents**, **Merge Documents** (after the AWB is executed and uploading is completed), **Send Pre-alert to Shipper**.

The pre-alert goes **To** the shipper(s). **CC** has your company email plus every **Email ID for Pre-alert to Shipper** saved on the customer and shipper in Stakeholders ([8](#8-masters)).

### 5.16 Shipment Tracking

The step after **Complete**. Once the booking is completed or the shipment has departed, the enquiry and job pages show **Shipment Tracking** (below the Shipment Record), and the Next action has a red **Tracking** button.

- Click the box and **paste** a screenshot (Ctrl/⌘ + V), drop images, or **Upload images**. Several at once are fine.
- The **date** and your **user name** are added automatically; an optional note goes with the next image.
- Click a screenshot to open it full size; 🗑 removes it.

### 5.17 Going back to an earlier stage, and versions

- **Click a step** in the workflow tracker to go back to that stage's screen ([2](#2-the-flow-at-a-glance)).
- The **enquiry can be edited at any stage** (it is no longer locked after the client confirms). **Edit date / booking** on the Shipment Record changes the shipment date and the airline booking; the job's flight follows.
- **Kept in step:** the enquiry, quotation, job and AWB share the cargo details (commodity, packages, gross and chargeable weight, dimensions). A change saved on any of them is copied to the others.
- **Versions:** every save of an enquiry, quotation or job, and every change copied into it, is kept as a version with the date, the user and where the change came from. **Versions** (header of each screen) lists them; pick one to compare it field by field with the latest (changed values highlighted).

---

## 6. The enquiry page

| Area | Contents |
|---|---|
| Header buttons | **Edit Enquiry** (at any stage), **Versions**, **Change Status**, **Notify Client** |
| Workflow tracker | The 4 enquiry steps; click a completed step to open it. After confirmation, **Continues on job →** opens the job. |
| Next action | The action for the current status (see [section 10](#10-statuses)). Once confirmed: *the shipment continues on job …* with **Open the job**. |
| Enquiry Details | Every field from the form, including volume (CBM) |
| Forwarded Rate Requests | Airlines asked, reminders, responses ([5.5](#55-follow-up-view-requests-and-send-reminders)) |
| Shipment Record | Quotation, grand total, shipment date, booking, flight and the job (read-only; edited on the job) |
| Sidebar | Source email · Route insights · **Activity** (every email and client notification for this enquiry, newest first) |

**Change Status** lets you set any status manually (for example *Cancelled* or *Lost*, or to reopen an enquiry).
**Edit Enquiry** opens the same form with the current values and the tracker. Save Changes keeps the status, saves a version and updates the quotation and job.

---

## 7. Lists: Enquiries, Quotations, Shipments

### Enquiries

Columns: **Enquiry No · Date · Type | Customer Name | Route (POL → POD) | Status | Status Date / Laps | ⋮**

- The enquiry number links to the enquiry. The date, shipment mode and cargo mode are shown under it.
- Route shows airport codes (e.g. `COK → FRA`) with the route type underneath. Hover a code to see the full `KOCHI-COK-INDIA` name.
- **⋮** opens the row actions: **View**, **Edit**, **Change Status**.

- Filter chips match the dashboard slides.
- Search by enquiry number, customer, port, commodity or status.

### Quotations

- **KPI cards**: Total Quotations · Confirmation Pending · Booking in Progress · Total Quoted Value (live quotations, INR)
- Columns: **Ref No · Date · Type | Customer Name | Route (POL → POD) | Grand Total | Status | Laps | ⋮**
  - **⋮ → View**: quotation preview
  - **⋮ → Edit** (or click the ref): Create Job Quotation screen
  - **Update status / Reminder**: Quotation Actions
  - **Duplicate**: asks to confirm, then copies the quotation and its enquiry
- **+ New Quotation**: pick an enquiry without a quotation, then go to Compare Available Rate.

### Shipments

Job no., date, customer, route, carrier, flight, and AWB (MAWB/HAWB number, or *Pending*).

---

## 8. Masters

| Master | Fields | Used for |
|---|---|---|
| **Stakeholders** | Type, name, address, contact, emails, phones, **Email IDs for Pre-alert to Shipper** (several), tax and bank details, KYC documents | Enquiry customer, quotation "To", emails, notifications; the pre-alert emails are copied (CC) on every pre-alert |
| **Agents** | Type (Forwarder / Overseas Agent / CHA / Transporter), name, contact, email, phone, city, country | Reference list (tabs filter by type) |
| **Airlines** | Name, IATA code, AWB prefix, rate-request email, booking portal URL, airports served | Airlines serving a route, rate-request emails, carrier dropdown, MAWB prefix, portal link |
| **Airline Rates** | Airline, charge name / code, POL, POD, commodity, currency, min. rate, N rate, weight slabs, type, validity | Compare Available Rate (same table layout) |
| **Email Logs** | Every sent mail: type, to/cc/bcc, subject, body, attachments, enquiry | Audit trail (click a row to read the mail) |

**Airline Rates** is grouped by route. The lowest valid rate/kg is tagged **Lowest/kg**; expired rates are greyed out and tagged **Expired**, and never offered in Compare Available Rate.

> An airline appears for a route only if **both** the POL and the POD are in its *airports served*.

---

## 9. Settings

| Tab | What you set |
|---|---|
| **General Setup** | Company name, address, phone, email, website, GSTIN, PAN, email signature (letterhead and signature on all mails) |
| **Ref Number** | Prefix for EQ / QT / JOB numbers, with a live preview |
| **Port & Country** | Global airport list (code, name, country), shown as `KOCHI-COK-INDIA` |
| **Currency** | Currencies and ROE to INR (used by quotations) |
| **Lists** | Branches, financial years, clearance places, package types, unit types (one per line) |
| **Roles & Users** | Users and roles (Sales / Pricing / Operations / Admin), used for Sales and Pricing person |
| **Quotation Format** | Default GST %, default agency charges, default terms & conditions |
| **Alerts & Notifications** | Turn client notifications on/off for quotation sent, booking confirmed, AWB issued; reminder intervals |
| **AWB Template** | Explains Master vs House AWB numbering |

Click **Save changes** to apply your edits. "You have unsaved changes" appears until you do.
To keep the app usable, Settings won't save an empty reference prefix, an empty dropdown list, or a list with no users or airports. The reason is shown next to the button.

---

## 10. Statuses

| Status | Meaning | Next action (statuses from *Waiting for Shipment Date* on belong to the job) |
|---|---|---|
| **New Enquiry** | Saved | Compare Available Rate, or Save & Forward |
| **Rate Requested** | Forwarded to airlines | Wait for replies → Add to Enquiry; send reminders |
| **Rate Received** | An airline rate was added | Compare Available Rate → Use Rate |
| **Quote Confirmation Pending** | Quotation emailed | Quotation Actions: update status / send reminder |
| **Waiting for Shipment Date** | Client confirmed; job created | *Job:* confirm the shipment date |
| **Booking in Progress** | Booking in the airline portal | *Job:* booking ref + flight → Booking Confirmed; upload documents |
| **Booking Confirmed** | Airline confirmed | *Job:* Execute AWB |
| **AWB In Progress** | AWB saved | *Job:* send for confirmation → **Execute Final AWB** |
| **AWB Executed, Pending Documents** | AWB executed | **Upload Documents**, then mark uploading completed |
| **Documents Uploaded** | Uploading completed | Merge Documents |
| **Pre-alert Pending** | Documents merged | Send Pre-alert to Shipper |
| **Booking Completed** | Pre-alert sent | Departed / Cargo In Transit / On Hold / Cancelled; Tracking |
| **Departed / Cargo In Transit** | Shipment on its way | Proforma in Billing; Shipment Tracking |
| **Cancelled / Lost / On Hold** | Closed or paused | Change Status / Resume |

---

## 11. Emails and client notifications

### Emails sent from the app

| Email | Sent from | To |
|---|---|---|
| Rate Request | Save & Forward | Each selected airline (one mail per airline) |
| Rate Reminder | Send Reminder / Remind | Selected airlines |
| Quotation | Save & Send / Send to Customer | Customer (from master), PDF attached |
| Quotation Reminder | Quotation Actions → Send Reminder | Customer |

Every mail is recorded in **Masters → Email Logs** and **Mail Box → Sent**, and listed on the enquiry page.

### Instant client notifications

| Event | Channel |
|---|---|
| Quotation emailed | WhatsApp |
| Booking confirmed | WhatsApp (asks for invoice & packing list) |
| AWB issued | Email |
| Manual: **Notify Client** on the enquiry page | WhatsApp or Email, any message |

Automatic notifications can be switched off in **Settings → Alerts & Notifications**. Everything sent is listed under **Client Notifications**.

---

## 12. How the numbers are calculated

| Value | Formula | Example |
|---|---|---|
| Volume (CBM) | Σ over the dimension rows: packages × L × W × H (cm) ÷ 1,000,000 | 50 × 48 × 35 × 27 ÷ 1,000,000 = **2.2680** |
| Volumetric weight (kg) | Σ packages × L × W × H ÷ 6000 (Settings) | 50 × 48 × 35 × 27 ÷ 6000 = **378** |
| Chargeable weight | Gross weight by default; can be set to the volumetric weight | 180 kg |
| Estimated total (rate compare) | max(chargeable × rate/kg, minimum charge) + AWB fee | max(0 × 185, 4,500) + 1,250 = **5,750** |
| Net Amount | (Rate + Mark Up) × Qty × ROE | (185 + 0) × 1 × 1 = **185.00** |
| Total GST | Net Amount × GST% | 185 × 18% = **33.30** |
| Total Amount | Net Amount + Total GST | **218.30** |
| Grand Total | Σ Total Amount (airline + agency), hidden charges left out | |
| Expected profit | Σ Mark Up × Qty × ROE | |

---

## 13. Practice walkthroughs with the demo data

Click **Reset demo data** first.

### Demo enquiries

| Ref | Customer | Route | Status |
|---|---|---|---|
| EQ: AIS-0001-2026 | ABC Exporters Pvt. Ltd. | COK → DXB | AWB Executed, Pending Documents |
| EQ: AIS-0002-2026 | Coastal Seafoods Pvt Ltd | COK → DXB | New Enquiry (rates in the masters) |
| EQ: AIS-0003-2026 | Asprigo Global Ventures | TRV → DXB | Booking Confirmed |
| EQ: AIS-0004-2026 | Sky Logistics | COK → LHR | Departed |
| EQ: AIS-0005-2026 | Global Traders LLC | COK → DOH | Quote Confirmation Pending |

### A — From enquiry to the AWB (rates in the masters)

1. **Add Enquiry**: note the workflow tracker at the top. Click **Save** with nothing filled: the mandatory fields turn red and the screen moves to the first one.
2. Fill customer, KOCHI → DUBAI, commodity, gross weight 250. Set **Number of Packages** 100, then the first size 48 × 35 × 27 cm with **50** packages: a row for the other 50 appears.
3. Reload the page: your typing comes back (*Unsaved changes … were restored*).
4. **Compare Available Rate**: the pop-up has the rate-master columns. **Use Selected Rate & Create Quotation**.
5. On the quotation, tick **Hide** on CLEARANCE CHARGES, change the chargeable weight in **Cargo** and **Save**: the enquiry follows, and **Versions** shows the change.
6. **Preview** (hidden charge left out), **Send to Customer**: the rates table is in the email body.
7. **Quotation Actions** → *Confirmed by the client (creates the job)* → **Update Status**: the new job opens. Back on the enquiry, the tracker is complete and **Continues on job →** links to it.
8. On the job: confirm the date, upload a *Shipping Bill* under Documents (**View**, **Send documents**), enter the booking and click **Booking Confirmed**. In the job's details change **On behalf of** and watch the **IATA Code** change, then **Save changes**.
9. **Execute AWB**: the Master AWB opens; enter the number, **Rate / Charge** and a chargeable weight different from the booking. **Save** asks for a remark. Then **Create HAWBL** → *Copy this AWB's details* → **Save**.
10. **Preview / Send** the Master AWB: the HAWB list and the invoice are in *Nature and Quantity of Goods*; Original 1 is green.

### B — No rates: forward to airlines

1. **Mail Box** → *Enquiry: textiles to New York* → **+ Add to Enquiry**, add the sender as customer, enter a commodity.
2. **Compare Available Rate** says there are no rates and keeps you on the form. Click **Save & Forward**, tick two airlines, **Continue**, **Send**.
3. On the enquiry, **Simulate reply** on an airline, open the reply, **+ Add to Enquiry**, then **Compare Available Rate** → **Use Rate**.

### C — Going back and keeping track

- **EQ: AIS-0004**: click the **Booking** step in the tracker, change the flight in *Shipment date & booking* and **Save**; the job's flight follows. Open **Versions** to compare.
- **EQ: AIS-0004**: click **Tracking** in the Next action, then paste a screenshot (Ctrl/⌘ + V) into **Shipment Tracking**.
- **EQ: AIS-0001**: **Documents** → **View Documents**, **Upload Documents**, **Merge Documents**, **Send Pre-alert to Shipper**. Add an *Email ID for Pre-alert* to the customer in **Stakeholders** first to see it in CC.
- **Reserved Shipments**: when a customer has several bookings on a day, **N bookings · view all** in that cell lists them; the date header lists every customer's.

---

## 14. FRD coverage

| FRD item | Where |
|---|---|
| Menu: Dashboard, Mail Box, Enquiries (Enquiry, Quotation), Jobs, Masters, Settings | Left menu ([3](#3-menu-and-navigation)) |
| Dashboard slides A–F, clickable | Dashboard ([4](#4-dashboard)) |
| Indication of previous shipments to the same destination | Route insights ([5.2](#52-add-the-enquiry)) |
| Enquiry list columns incl. Status Date, Laps, View/Edit/Change Status | Enquiries ([7](#7-lists-enquiries-quotations-shipments)) |
| Enquiry Sections 1–3, all fields | Add Enquiry ([5.2](#52-add-the-enquiry)) |
| Save → "New Enquiry"; no rates → message, stay on screen | [5.2](#52-add-the-enquiry) |
| Save & Forward → Select Airlines → Rate Request email; one rate per mail | [5.4](#54-save--forward-request-rates-from-airlines) |
| See forwarded requests (multiple airlines); status "Rate Requested" | [5.5](#55-follow-up-view-requests-and-send-reminders) |
| Send Reminder to multiple airlines via mail box pop-up | [5.5](#55-follow-up-view-requests-and-send-reminders) |
| Airline reply stored in Mail Box; "Add to Enquiry" linked by reference; "Rate Received" | [5.6](#56-airline-replies-add-to-enquiry) |
| Compare Available Rate → compare rate sheets → Use Selected Rate & Create Quotation | [5.3](#53-compare-available-rate-rates-from-the-masters) |
| Create Job Quotation: banner fields, second section, rate entry, GST, totals, T&C | [5.7](#57-create-the-quotation) |
| Enquiry ID becomes Quotation ID | [1](#reference-numbers) |
| Save, Save & Send, Preview, PDF, Send to Customer (email from master, PDF attached) | [5.8](#58-preview-and-send-to-customer) |
| Status "Quote Confirmation Pending"; reminders from quotation; Quotation Actions statuses | [5.9](#59-change-quotation-status-the-clients-decision) |
| Quotation list with KPI cards | [7](#7-lists-enquiries-quotations-shipments) |
| Shipment date confirmed → "Booking in Progress"; airline portal; flight routing sources | [5.10](#510-confirm-the-shipment-date-job-screen)–[5.11](#511-book-in-the-airline-portal-job-screen) |
| Booking confirmed → invoice & packing list from client | [5.12](#512-booking-documents-upload-view-and-send) |
| Master AWB (airline) / House AWB (agent, shared cargo) | [5.14](#514-execute-the-awb-master-first-then-house-awbs) |
| Masters: Forwarders, Overseas Agents, CHA, Shipper, Airlines, Transporter, Email Logs | [8](#8-masters) |
| Settings: company/general, roles & users, notifications, alerts & reminders, ref number, port & country, currency, AWB template, quotation format | [9](#9-settings) |

---

## 15. POC limitations

| Area | In this POC | Planned |
|---|---|---|
| Data | Stored in the browser (per user, per browser) | Shared database, multi-user |
| Login / roles | Users list only, no login | Authentication and role permissions |
| Mail Box | Demo mails; airline replies can be simulated | Live mailbox integration (read and send) |
| Emails / WhatsApp | Recorded in Email Logs / Client Notifications, not delivered | Real delivery |
| Quotation PDF | Browser Print → Save as PDF; attachment is named in the mail | Generated PDF attached |
| Airline booking | Opens the airline portal and flight-search sites | Portal / API integration where available |
| AWB template | Fixed layout | Configurable template |
| Sea freight | Selectable, but the flow is built for Air | Sea-specific flow |

---

## 16. FAQ and troubleshooting

**Saving shows red outlines.**
The outlined fields are mandatory (red \*) and still empty; the screen has moved to the first one. Fill them (and make POL different from POD).

**"Compare Available Rate" says there are no rates.**
No valid rate sheet exists for that exact POL & POD. Add one in **Masters → Airline Rates**, or use **Save & Forward** to ask airlines.

**An airline isn't offered for my route.**
In **Masters → Airlines**, its *airports served* must include both POL and POD.

**Add to Enquiry didn't find the enquiry.**
The airline's reply subject must contain the enquiry reference (e.g. `EQ: AIS-0003-2026`). Otherwise pick the enquiry from the dropdown.

**"Use Selected Rate & Create Quotation" is disabled.**
Tick exactly one rate, or use **Use Rate** on a row. If a quotation has already been sent for the enquiry, it can't be replaced.

**I can't edit the quotation.**
Only a *Cancelled* or *Lost* quotation is read-only. A quotation can't be **sent again** once the shipment date is confirmed or a job exists, but it can still be edited and saved.

**I lost what I was typing.**
Open the same screen again: unsaved changes are restored automatically (a banner says so). **Discard them** goes back to the saved version.

**My data disappeared.**
Data lives in the browser you used. A different browser, a private window or clearing site data starts again from the demo data.
