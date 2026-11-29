"use client";

import { useState } from "react";
import { CircleCheck, CircleX, Plus, Scale, TrendingDown } from "lucide-react";
import { useLookups, useStore } from "@/lib/store";
import type { AirlineRate } from "@/lib/types";
import { isRateValid, lowestPerKg, matches } from "@/lib/utils";
import { Button, Card, FilterBar, FilterSelect, type KpiDef, KpiFilters, kpiTest, Modal, NoResults, PageHeader, ResetFilters, RowActions, SearchField } from "@/components/ui";
import { RateForm, RateSheetTable } from "@/components/workflow";
import { AirlineTabs } from "@/components/AirlineTabs";

export default function RatesPage() {
  const { state, actions } = useStore();
  const { airline } = useLookups();
  const [q, setQ] = useState("");
  const [pol, setPol] = useState("");
  const [pod, setPod] = useState("");
  const [validity, setValidity] = useState<"all" | "valid" | "expired">("all");
  const [editing, setEditing] = useState<AirlineRate | "new" | null>(null);

  const master = state.rates.filter((r) => r.source === "Master");
  // Lowest valid rate per kg on each route (ranked in INR), to flag the cheapest option
  const isCheapest = lowestPerKg(master, state.currencies);

  const [kpi, setKpi] = useState<string | null>(null);
  const KPIS: KpiDef<AirlineRate>[] = [
    { id: "all", icon: Scale, label: "Master Rates" },
    { id: "lowest", icon: TrendingDown, tone: "indigo", label: "Lowest/kg per Route", test: isCheapest },
    { id: "valid", icon: CircleCheck, tone: "green", label: "Valid", test: isRateValid },
    { id: "expired", icon: CircleX, tone: "red", label: "Expired", test: (r) => !isRateValid(r) },
  ];
  const kpiOk = kpiTest(KPIS, kpi);
  const filtered = !!q.trim() || !!pol || !!pod || validity !== "all" || kpi !== null;
  const rows = master
    .filter(kpiOk).filter(
      (r) =>
        (!pol || r.pol === pol) &&
        (!pod || r.pod === pod) &&
        (validity === "all" || (validity === "valid") === isRateValid(r)) &&
        matches(q, [airline(r.airlineId)?.name, r.pol, r.pod, r.currency, r.name, r.code, r.commodity, r.rateType, r.region]),
    )
    .sort((a, b) => a.pol.localeCompare(b.pol) || a.pod.localeCompare(b.pod) || a.ratePerKg - b.ratePerKg);
  const reset = () => {
    setQ("");
    setPol("");
    setPod("");
    setValidity("all");
    setKpi(null);
  };

  const portOptions = state.ports.map((p) => (
    <option key={p.code} value={p.code}>
      {p.code} – {p.name}
    </option>
  ));

  return (
    <>
      <PageHeader
        title="Airline & Rates"
        subtitle="Airline rate sheets with weight slabs (+45, +100, +300…). Used by Compare Available Rate on an enquiry."
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus size={16} aria-hidden /> Add Rate
          </Button>
        }
      />
      <AirlineTabs />

      <KpiFilters rows={master} kpis={KPIS} active={kpi} onChange={setKpi} />

      <FilterBar>
        <SearchField label="Search rates" value={q} onChange={setQ} placeholder="Search airline, port…" />
        <FilterSelect label="POL" value={pol} onChange={(e) => setPol(e.target.value)} className="flex-[1_1_11rem]">
          <option value="">All POL</option>
          {portOptions}
        </FilterSelect>
        <FilterSelect label="POD" value={pod} onChange={(e) => setPod(e.target.value)} className="flex-[1_1_11rem]">
          <option value="">All POD</option>
          {portOptions}
        </FilterSelect>
        <FilterSelect label="Validity" value={validity} onChange={(e) => setValidity(e.target.value as typeof validity)}>
          <option value="all">All Validity</option>
          <option value="valid">Valid</option>
          <option value="expired">Expired</option>
        </FilterSelect>
        <ResetFilters onClick={reset} disabled={!filtered} />
      </FilterBar>

      <Card bodyClassName="p-0">
        {rows.length ? (
          <RateSheetTable
            rates={rows}
            isLowest={isCheapest}
            trail={[
              {
                head: <span className="whitespace-nowrap">Actions</span>,
                cell: (r) => (
                  <RowActions
                    label={`Actions for ${airline(r.airlineId)?.name} ${r.pol} to ${r.pod}`}
                    items={[
                      { label: "Edit", onSelect: () => setEditing(r) },
                      { label: "Delete", onSelect: () => window.confirm("Delete this rate?") && actions.deleteRate(r.id) },
                    ]}
                  />
                ),
              },
            ]}
          />
        ) : (
          <NoResults filtered={filtered} onClear={reset}>
            No rates yet. Add one with Add Rate.
          </NoResults>
        )}
      </Card>

      {editing && (
        <Modal open onClose={() => setEditing(null)} title={editing === "new" ? "Add airline rate" : "Edit airline rate"} wide>
          <RateForm
            master
            initial={editing === "new" ? { pol, pod } : editing}
            onSubmit={(r) => {
              actions.saveRate({ ...r, source: "Master" }, editing === "new" ? undefined : editing.id);
              setEditing(null);
            }}
          />
        </Modal>
      )}
    </>
  );
}
