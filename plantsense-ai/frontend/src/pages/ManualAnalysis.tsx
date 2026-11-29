import { useState } from "react";
import { PageHeader, cx } from "../components/ui";
import ManualForm from "../features/ManualForm";
import UploadWizard from "../features/UploadWizard";

export default function ManualAnalysis() {
  const [tab, setTab] = useState<"form" | "upload">("form");
  return (
    <>
      <PageHeader title="Manual Plant Analysis" subtitle="Enter readings by hand or upload a structured dataset. No hardware required." />
      <div role="tablist" className="mb-4 inline-flex rounded-xl bg-forest-100 p-1 dark:bg-forest-800">
        {([["form", "Enter readings"], ["upload", "Upload dataset"]] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cx("rounded-lg px-4 py-1.5 text-sm font-semibold", tab === k ? "bg-white shadow dark:bg-forest-950" : "text-slate-600 dark:text-slate-300")}>{l}</button>))}
      </div>
      {tab === "form" ? <ManualForm /> : <UploadWizard />}
    </>
  );
}
