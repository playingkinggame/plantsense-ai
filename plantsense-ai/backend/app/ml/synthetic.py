"""Reproducible SYNTHETIC demo data. Labels come from generation rules, NOT from
experiments on real plants. Use only to demonstrate the software workflow.

Generation rules (per class, Gaussian with deliberate overlap, clipped to BOUNDS):
  Healthy       soil ~N(55,12) temp ~N(26,3.5) hum ~N(60,10) light ~N(60,15)
  Water Stress  soil ~N(22,9)  temp ~N(29,4)   hum ~N(50,12) light ~N(65,15)
  Heat Stress   soil ~N(45,13) temp ~N(38,3.5) hum ~N(38,10) light ~N(78,12)
A fraction `label_noise` of rows get a random label to mimic ambiguity.
"""
import numpy as np
import pandas as pd
from .constants import BOUNDS, CLASSES, FEATURES

_PARAMS = {
    "Healthy": dict(soil_moisture=(55, 12), temperature=(26, 3.5), humidity=(60, 10), light_intensity=(60, 15)),
    "Water Stress": dict(soil_moisture=(22, 9), temperature=(29, 4), humidity=(50, 12), light_intensity=(65, 15)),
    "Heat Stress": dict(soil_moisture=(45, 13), temperature=(38, 3.5), humidity=(38, 10), light_intensity=(78, 12)),
}


def generate_synthetic_dataset(n_samples: int = 1500, seed: int = 42, label_noise: float = 0.03) -> pd.DataFrame:
    if n_samples < 30:
        raise ValueError("n_samples must be at least 30")
    if not 0 <= label_noise < 0.3:
        raise ValueError("label_noise must be in [0, 0.3)")
    rng = np.random.default_rng(seed)
    per_class = [n_samples // 3 + (1 if i < n_samples % 3 else 0) for i in range(3)]
    frames = []
    for cls, n in zip(CLASSES, per_class):
        data = {f: rng.normal(*_PARAMS[cls][f], size=n) for f in FEATURES}
        data["label"] = [cls] * n
        frames.append(pd.DataFrame(data))
    df = pd.concat(frames, ignore_index=True)
    for f in FEATURES:
        lo, hi = BOUNDS[f]
        df[f] = df[f].clip(lo, hi).round(2)
    flip = rng.random(len(df)) < label_noise
    df.loc[flip, "label"] = rng.choice(CLASSES, size=int(flip.sum()))
    df = df.sample(frac=1.0, random_state=seed).reset_index(drop=True)
    df["is_synthetic"] = True
    return df
