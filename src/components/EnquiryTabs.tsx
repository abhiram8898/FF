"use client";

import { useStore } from "@/lib/store";
import { LinkTabs } from "./ui";

/**
 * Enquiry screen: Enquiries and Quotations as tabs (Add Enquiry → Rate request → Send Quotation →
 * Change Quotation Status). Jobs are a separate screen, reached once the client confirms the quotation.
 */
export function EnquiryTabs() {
  const { state } = useStore();
  return (
    <LinkTabs
      label="Enquiries"
      tabs={[
        { href: "/enquiries", label: "Enquiries", count: state.enquiries.length },
        { href: "/quotations", label: "Quotations", count: state.quotations.length },
      ]}
    />
  );
}
