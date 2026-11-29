import { Card, CardTitle, PageHeader } from "../components/ui";

const ROWS: [string, string, string][] = [
  ["Backend API, database, validation, alerts, settings", "Implemented", "Automated tests pass locally"],
  ["Dataset upload, mapping, validation, batch analysis", "Implemented", "CSV / XLSX / JSON; tested"],
  ["ML pipeline (Random Forest, SVM, KNN) and evaluation", "Implemented", "Trained on SYNTHETIC data only"],
  ["IoT simulator", "Simulated", "Clearly labelled; never counted as hardware"],
  ["ESP32 firmware and HTTP ingestion endpoint", "Software ready", "Firmware NOT tested on real hardware"],
  ["Real labelled plant dataset / scientific validation", "Not done", "Required before any accuracy claim"],
];

export default function About() {
  return (
    <>
      <PageHeader title="About the project" subtitle="AI-Based Plant Stress Detection Using IoT Sensors — academic MDP project, VIT Chennai." />
      <Card className="mb-4"><CardTitle>What it does</CardTitle><p className="text-sm">PlantSense AI classifies a plant's condition (Healthy, Water Stress, Heat Stress) from four sensor features — soil moisture, temperature, humidity and light — using a locally trained scikit-learn model. No camera and no external AI service is used.</p></Card>
      <Card className="mb-4"><CardTitle>Honest status</CardTitle>
        <table className="w-full text-left text-sm"><thead><tr className="text-xs text-slate-500"><th className="py-1">Component</th><th>Status</th><th>Note</th></tr></thead><tbody>{ROWS.map(([a, b, c]) => <tr key={a} className="border-t border-forest-100 dark:border-forest-800"><td className="py-2 pr-2">{a}</td><td className="pr-2 font-semibold">{b}</td><td className="text-slate-500">{c}</td></tr>)}</tbody></table></Card>
      <Card><CardTitle>Limitations</CardTitle><ul className="list-disc space-y-1 pl-5 text-sm"><li>Demo metrics describe a software demonstration, not real-world accuracy.</li><li>Random train/test splits can overstate accuracy when readings from the same plant are correlated.</li><li>Light intensity is a relative index unless you calibrate the LDR to lux.</li><li>Training and ingestion endpoints are unauthenticated: run locally only.</li></ul></Card>
    </>
  );
}
