"""Command line helpers:  python -m app.cli generate-data | train [--samples N] [--seed S]"""
import argparse
from pathlib import Path

from app.core.config import get_settings
from app.main import create_app
from app.ml.synthetic import generate_synthetic_dataset
from app.services.training_service import run_training


def main():
    p = argparse.ArgumentParser(prog="plantsense")
    sub = p.add_subparsers(dest="cmd", required=True)
    g = sub.add_parser("generate-data", help="write a SYNTHETIC demo CSV to ml/data/")
    g.add_argument("--samples", type=int, default=1500)
    g.add_argument("--seed", type=int, default=42)
    t = sub.add_parser("train", help="train all candidate models on SYNTHETIC demo data and activate the best")
    t.add_argument("--samples", type=int, default=1500)
    t.add_argument("--seed", type=int, default=42)
    a = p.parse_args()
    if a.cmd == "generate-data":
        out = Path("../ml/data/synthetic_demo.csv")
        out.parent.mkdir(parents=True, exist_ok=True)
        generate_synthetic_dataset(a.samples, a.seed).to_csv(out, index=False)
        print(f"Wrote {out} ({a.samples} rows). All rows are SYNTHETIC.")
    else:
        app = create_app()
        with app.state.session_factory() as db:
            run = run_training(db, get_settings(), app.state.registry, None, a.samples, a.seed)
        m = run.metadata_json["metrics"]
        print(f"Trained model {run.model_version} (selected: {run.algorithm}). SYNTHETIC data - demo only.")
        for name, c in m["candidates"].items():
            print(f"  {name:14s} accuracy={c['accuracy']:.3f} macro-F1={c['f1_macro']:.3f}")


if __name__ == "__main__":
    main()
