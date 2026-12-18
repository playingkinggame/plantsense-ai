import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";

export function Count({ to, suffix = "" }: { to: number; suffix?: string }) {
  const [n, setN] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    let id = 0; const start = from.current, t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - t0) / 700));
      from.current = start + (to - start) * (1 - (1 - k) ** 3);
      setN(Math.round(from.current));
      if (k < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [to]);
  return <>{n}{suffix}</>;
}

export const Enter = ({ i, children }: { i: number; children: ReactNode }) => {
  const still = useReducedMotion();
  return <motion.div initial={still ? false : { opacity: 0, y: 24, filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ delay: i * 0.14, duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }}>{children}</motion.div>;
};

const LEAF = "M0 0C-22-18-58-20-84 0C-58 24-22 20 0 0Z";
function Plant({ dry = 0 }: { dry?: number }) {
  const green = dry ? "#b9a13a" : "#3a8460";
  return (
    <g>
      <path d="M200 330C196 260 206 190 200 90" stroke="#23553e" strokeWidth="6" fill="none" />
      {[[200, 250, 10, 1], [202, 215, 165, 1.1], [202, 165, -5, 1], [200, 135, 190, .9], [200, 95, 75, .8]].map(([x, y, r, s], i) => (
        <path key={i} d={LEAF} fill={i === 1 ? green : "#2a6a4c"} transform={`translate(${x} ${y}) rotate(${r + (dry && i < 2 ? (i ? 22 : -22) : 0)}) scale(${s})`} />
      ))}
      <path d="M150 325h100l-14 62h-72Z" fill="#a9674a" />
    </g>
  );
}

const TAGS = [
  { t: "Water stress: soil is drying", x: "50%", y: "40%" },
  { t: "Heat stress: hot, dry air", x: "34%", y: "62%" },
];
const STEPS = ["The whole plant", "One leaf", "The stressed spot"];

export function HeroRide({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const p = useSpring(scrollYProgress, { stiffness: 70, damping: 20 });
  const scale = useTransform(p, [0, .2, .5, .65, .95], [1, 1, 2.4, 2.4, 4.2]);
  const x = useTransform(p, [.2, .5, .65, .95], ["0%", "60%", "60%", "110%"]);
  const y = useTransform(p, [.2, .5, .65, .95], ["0%", "-5%", "-5%", "-25%"]);
  const spot = useTransform(p, [.55, .75], [0, 1]);
  const [step, setStep] = useState(0);
  useMotionValueEvent(p, "change", (v) => setStep(v < .35 ? 0 : v < .75 ? 1 : 2));
  const shown = still ? 2 : step;
  return (
    <section ref={ref} className={still ? "" : "h-[320vh]"}>
      <div className="sticky top-0 mx-auto grid min-h-screen max-w-6xl content-center items-center gap-6 px-5 md:grid-cols-2">
        <div>{children}</div>
        <div className="relative mx-auto aspect-square w-full max-w-[min(28rem,48vh)] overflow-hidden rounded-[2rem] bg-emerald-100/70 md:max-w-md dark:bg-forest-800/60">
          <motion.svg viewBox="0 0 400 400" className="h-full w-full" role="img" aria-label="Illustration zooming from a plant to a stressed leaf" style={still ? undefined : { scale, x, y }}>
            <Plant dry={1} />
            <motion.circle cx="145" cy="232" r="9" fill="#7a4a1c" opacity={.9} style={{ opacity: still ? 1 : spot }} />
          </motion.svg>
          <AnimatePresence>
            {shown === 2 && TAGS.map((g, i) => (
              <motion.div key={g.t} className="absolute flex -translate-x-1/2 -translate-y-full flex-col items-center" style={{ left: g.x, top: g.y }}
                initial={{ opacity: 0, scale: .8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ delay: i * .2, type: "spring", bounce: .45 }}>
                <span className="whitespace-nowrap rounded-lg bg-forest-950/80 px-3 py-1.5 text-xs font-semibold text-white">{g.t}</span>
                <i className="h-8 w-px bg-forest-950" /><b className="h-2 w-2 rounded-full bg-white ring-2 ring-forest-950" />
              </motion.div>
            ))}
          </AnimatePresence>
          <p className="absolute bottom-3 left-4 right-4 flex justify-between text-xs font-semibold">
            <span>{STEPS[shown]}</span><span>Illustration</span>
          </p>
        </div>
      </div>
    </section>
  );
}

export function Compare() {
  const [dry, setDry] = useState(false);
  return (
    <div>
      <div className="relative mx-auto mt-5 aspect-[4/3] max-w-xl overflow-hidden rounded-3xl bg-emerald-100 dark:bg-forest-800">
        <svg viewBox="0 0 400 400" className="absolute inset-0 h-full w-full"><Plant /></svg>
        <motion.div className="absolute inset-0 bg-amber-100 dark:bg-amber-950" initial={false} animate={{ "--w": dry ? "135%" : "0%" } as never} transition={{ duration: 1.25, ease: [.65, 0, .35, 1] }}
          style={{ "--w": "0%", maskImage: "linear-gradient(to left, #000 calc(var(--w) - 35%), transparent var(--w))", WebkitMaskImage: "linear-gradient(to left, #000 calc(var(--w) - 35%), transparent var(--w))" } as never}>
          <svg viewBox="0 0 400 400" className="h-full w-full"><Plant dry={1} /></svg>
        </motion.div>
      </div>
      <div className="mt-3 flex justify-center gap-2">
        {["Healthy", "Stressed"].map((l, i) => (
          <button key={l} aria-pressed={dry === !!i} onClick={() => setDry(!!i)} className={`rounded-xl px-4 py-2 text-sm font-semibold ${dry === !!i ? "bg-forest-700 text-white" : "border border-forest-300"}`}>{l}</button>
        ))}
      </div>
    </div>
  );
}

type Item = { name: string; text: string; c: string; icon: (p: { className?: string }) => ReactNode; signs: string; action: string };
export function Conditions({ items }: { items: Item[] }) {
  const [open, setOpen] = useState<Item | null>(null);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    addEventListener("keydown", esc); return () => removeEventListener("keydown", esc);
  }, []);
  const box = "rounded-2xl border border-forest-100 bg-white p-5 text-left shadow-soft dark:border-forest-700 dark:bg-forest-900";
  return (
    <>
      <div className="mt-5 grid gap-4 md:grid-cols-3">
        {items.map((m) => (
          <motion.button key={m.name} layoutId={m.name} onClick={() => setOpen(m)} whileHover={{ y: -6 }} className={box}>
            <m.icon className={`mb-2 h-6 w-6 ${m.c}`} /><h3 className="font-semibold">{m.name}</h3><p className="mt-1 text-sm text-slate-500">{m.text}</p>
            <p className="mt-3 text-sm font-semibold text-emerald-700">Open report</p>
          </motion.button>
        ))}
      </div>
      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-50 grid place-items-center bg-forest-950/60 p-5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(null)}>
            <motion.div layoutId={open.name} role="dialog" aria-modal="true" aria-label={open.name} onClick={(e) => e.stopPropagation()} className={`${box} w-full max-w-lg`}>
              <open.icon className={`mb-3 h-10 w-10 ${open.c}`} />
              <h3 className="text-2xl font-bold">{open.name}</h3>
              <p className="mt-2">{open.text}</p>
              <h4 className="mt-4 font-semibold">What the sensors show</h4><p className="text-sm">{open.signs}</p>
              <h4 className="mt-3 font-semibold">What to do</h4><p className="text-sm">{open.action}</p>
              <button autoFocus onClick={() => setOpen(null)} className="mt-5 rounded-xl bg-forest-700 px-4 py-2 text-sm font-semibold text-white">Close report</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
