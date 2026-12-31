"""Make _data/gepa_climb.json for the Climbing tab of the GEPA post.

A made-up landscape with two hills. GEPA's own selection code picks which version to edit next.
Each "rewrite" is a random step, unlike GEPA, where a model writes it.

Usage: PYTHONPATH=<gepa checkout at 787d1519>/src python3 scripts/gepa_climb.py
"""
import json
import math
import random
from pathlib import Path

from gepa.gepa_utils import idxmax, select_program_candidate_from_pareto_front

START, STEP, REWRITES, RUNS = 0.45, 0.08, 30, 1000


def bump(x, centre):
    return math.exp(-((x - centre) ** 2) / (2 * 0.13**2))


def scores(x):
    """Score on two kinds of case. The left hill suits only the first kind."""
    return [max(0.8 * bump(x, 0.25), 0.6 * bump(x, 0.78)), bump(x, 0.78)]


def average(x):
    return sum(scores(x)) / 2


def climb(strategy, seed):
    rng = random.Random(seed)
    versions = [{"n": 0, "x": START, "parent": None}]
    for n in range(1, REWRITES + 1):
        table = [scores(v["x"]) for v in versions]
        averages = [sum(row) / 2 for row in table]
        if strategy == "best":
            picked = idxmax(averages)
        else:
            tops = [max(row[c] for row in table) for c in range(2)]
            fronts = {c: {i for i, row in enumerate(table) if row[c] == tops[c]} for c in range(2)}
            picked = select_program_candidate_from_pareto_front(fronts, averages, rng)
        x = versions[picked]["x"] + rng.gauss(0, STEP)
        if 0 <= x <= 1 and average(x) > averages[picked]:
            versions.append({"n": n, "x": x, "parent": picked})
    return versions


def top(versions):
    return max(versions, key=lambda v: average(v["x"]))["x"]


def px(x):
    return round(10 + 460 * x, 1)


def py(x):
    return round(215 - 230 * average(x), 1)


if __name__ == "__main__":
    reached = {s: sum(top(climb(s, seed)) > 0.55 for seed in range(RUNS)) for s in ("best", "gepa")}
    # Show the first seed where each strategy does what it does most often.
    usual = {s: reached[s] > RUNS / 2 for s in reached}
    seed = next(i for i in range(RUNS) if all((top(climb(s, i)) > 0.55) == usual[s] for s in reached))
    out = {
        "line": "M" + " L".join(f"{px(i / 100)} {py(i / 100)}" for i in range(101)),
        "rewrites": REWRITES,
        "runs": RUNS,
        "seed": seed,
        "strategies": [],
    }
    for key, name in (("best", "Always the best"), ("gepa", "GEPA")):
        versions = climb(key, seed)
        out["strategies"].append({
            "key": key,
            "name": name,
            "reached": reached[key],
            "score": round(100 * average(top(versions))),
            "kept": len(versions) - 1,
            "dots": [{"n": v["n"], "x": px(v["x"]), "y": py(v["x"]), "score": round(100 * average(v["x"]))} for v in versions],
        })
    Path(__file__).parent.parent.joinpath("_data/gepa_climb.json").write_text(json.dumps(out, indent=1) + "\n")
    print(seed, [(s["key"], s["reached"], s["score"], s["dots"]) for s in out["strategies"]])
