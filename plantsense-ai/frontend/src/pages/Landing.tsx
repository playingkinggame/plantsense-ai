import { motion } from "framer-motion";
import { ArrowRight, Cpu, Droplets, Flame, Gauge, Leaf, LineChart, Radio, Sun, Thermometer, Wind } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge, Card, LinkButton } from "../components/ui";

const SENSORS = [
  { icon: Droplets, name: "Soil moisture", text: "Capacitive sensor; shows how much water is available to the roots." },
  { icon: Thermometer, name: "Temperature", text: "DHT22 air temperature; high values drive heat stress." },
  { icon: Wind, name: "Humidity", text: "Relative humidity; dry air increases water loss from leaves." },
  { icon: Sun, name: "Light intensity", text: "LDR relative light index; context for heat and photosynthesis." },
];
const CLASSES = [
  { icon: Leaf, name: "Healthy", text: "Readings resemble conditions associated with a healthy plant.", c: "text-emerald-600" },
  { icon: Droplets, name: "Water Stress", text: "Low soil moisture with other readings pointing to water shortage.", c: "text-sky-600" },
  { icon: Flame, name: "Heat Stress", text: "High temperature and low humidity pointing to heat load.", c: "text-red-600" },
];
const FLOW = ["Sensors", "ESP32", "FastAPI backend", "scikit-learn model", "Dashboard"];

export default function Landing() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-sand-50 via-forest-50 to-sand-50 dark:from-forest-950 dark:via-forest-900 dark:to-forest-950">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <span className="flex items-center gap-2 text-lg font-bold text-forest-900 dark:text-white"><Leaf className="h-6 w-6 text-emerald-600" aria-hidden />PlantSense AI</span>
        <nav className="flex items-center gap-4 text-sm font-medium"><a href="#technology" className="hover:underline">Technology</a><a href="#status" className="hover:underline">Status</a><Link to="/app" className="rounded-xl bg-forest-700 px-4 py-2 text-white dark:bg-emerald-500 dark:text-forest-950">Dashboard</Link></nav>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-14 md:grid-cols-2">
        <div>
          <Badge tone="green">Camera-free • Low-cost • Local ML</Badge>
          <h1 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight text-forest-950 dark:text-white md:text-5xl">Detect Plant Stress Before It Becomes Visible.</h1>
          <p className="mt-4 max-w-xl text-lg text-slate-600 dark:text-slate-300">PlantSense AI reads soil moisture, temperature, humidity and light from low-cost sensors and uses a locally trained machine-learning model to flag potential water or heat stress.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <LinkButton to="/app">Open Dashboard <ArrowRight className="h-4 w-4" aria-hidden /></LinkButton>
            <a href="#technology" className="inline-flex items-center rounded-xl border border-forest-300 px-5 py-2.5 text-sm font-semibold text-forest-800 hover:bg-forest-100 dark:border-forest-600 dark:text-forest-100 dark:hover:bg-forest-800">Explore the Technology</a>
          </div>
        </div>
        <div className="relative mx-auto h-80 w-full max-w-md" aria-hidden>
          <div className="absolute inset-0 rounded-[2rem] bg-gradient-to-br from-emerald-200/70 to-lime-300/40 blur-2xl dark:from-emerald-700/30 dark:to-lime-500/10" />
          {[{ i: Droplets, t: "Soil 42 %", x: "4%", y: "8%" }, { i: Thermometer, t: "Temp 27 °C", x: "52%", y: "2%" }, { i: Wind, t: "Humidity 58 %", x: "0%", y: "56%" }, { i: Sun, t: "Light 64", x: "54%", y: "50%" }].map(({ i: I, t, x, y }, k) => (
            <motion.div key={t} className="absolute flex items-center gap-2 rounded-2xl border border-forest-100 bg-white/90 px-4 py-3 text-sm font-semibold shadow-soft backdrop-blur dark:border-forest-700 dark:bg-forest-900/90" style={{ left: x, top: y }}
              animate={{ y: [0, -8, 0] }} transition={{ duration: 4 + k, repeat: Infinity, ease: "easeInOut" }}><I className="h-4 w-4 text-emerald-600" />{t}</motion.div>))}
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2"><Badge tone="amber">Illustrative values</Badge></div>
        </div>
      </section>

      <section id="technology" className="mx-auto max-w-6xl px-5 py-10">
        <h2 className="text-2xl font-bold text-forest-900 dark:text-white">Four sensor inputs</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{SENSORS.map(({ icon: I, name, text }) => <Card key={name}><I className="mb-2 h-6 w-6 text-emerald-600" aria-hidden /><h3 className="font-semibold">{name}</h3><p className="mt-1 text-sm text-slate-500">{text}</p></Card>)}</div>

        <h2 className="mt-12 text-2xl font-bold text-forest-900 dark:text-white">Three plant conditions</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-3">{CLASSES.map(({ icon: I, name, text, c }) => <Card key={name}><I className={`mb-2 h-6 w-6 ${c}`} aria-hidden /><h3 className="font-semibold">{name}</h3><p className="mt-1 text-sm text-slate-500">{text}</p></Card>)}</div>

        <h2 className="mt-12 text-2xl font-bold text-forest-900 dark:text-white">Machine-learning workflow</h2>
        <ol className="mt-5 grid gap-4 md:grid-cols-4">{["Collect or upload labelled sensor data", "Validate and clean (ranges, missing values, duplicates)", "Train Random Forest, SVM and KNN; compare on a held-out test split", "Save the best pipeline and predict single or batch readings"].map((t, i) => <Card key={t}><span className="text-xs font-bold text-emerald-600">STEP {i + 1}</span><p className="mt-1 text-sm">{t}</p></Card>)}</ol>

        <h2 className="mt-12 text-2xl font-bold text-forest-900 dark:text-white">Architecture</h2>
        <div className="mt-5 flex flex-wrap items-center gap-2">{FLOW.map((f, i) => <span key={f} className="flex items-center gap-2"><span className="rounded-xl bg-forest-700 px-4 py-2 text-sm font-semibold text-white dark:bg-emerald-500 dark:text-forest-950">{f}</span>{i < FLOW.length - 1 && <ArrowRight className="h-4 w-4 text-forest-400" aria-hidden />}</span>)}</div>

        <h2 className="mt-12 text-2xl font-bold text-forest-900 dark:text-white">Features</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <Card><Radio className="mb-2 h-6 w-6 text-emerald-600" aria-hidden /><h3 className="font-semibold">IoT monitoring & simulation</h3><p className="mt-1 text-sm text-slate-500">Live charts, device status and a clearly labelled simulator.</p></Card>
          <Card><Gauge className="mb-2 h-6 w-6 text-emerald-600" aria-hidden /><h3 className="font-semibold">Manual & batch analysis</h3><p className="mt-1 text-sm text-slate-500">Type readings or upload CSV / XLSX / JSON with column mapping.</p></Card>
          <Card><LineChart className="mb-2 h-6 w-6 text-emerald-600" aria-hidden /><h3 className="font-semibold">ML laboratory & analytics</h3><p className="mt-1 text-sm text-slate-500">Real metrics, confusion matrix, trends, alerts and CSV export.</p></Card>
        </div>
      </section>

      <section id="status" className="mx-auto max-w-6xl px-5 py-12">
        <Card className="border-amber-200 bg-amber-50/70 dark:border-amber-900 dark:bg-amber-950/20">
          <div className="flex items-center gap-2"><Cpu className="h-5 w-5 text-amber-700" aria-hidden /><h2 className="text-lg font-bold">Project status & limitations</h2></div>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-700 dark:text-slate-300">
            <li>Software platform: implemented and tested locally.</li>
            <li>Demo data and the demo model are <strong>synthetic</strong>; their metrics say nothing about real plants.</li>
            <li>ESP32 firmware and wiring are provided but <strong>not yet tested on real hardware</strong>.</li>
            <li>The classifier is a proof of concept until validated with real, labelled plant experiments.</li>
          </ul>
        </Card>
      </section>
      <footer className="border-t border-forest-100 py-6 text-center text-sm text-slate-500 dark:border-forest-800">PlantSense AI — AI-Based Plant Stress Detection Using IoT Sensors • Academic MDP project, VIT Chennai</footer>
    </div>
  );
}
