#!/usr/bin/env python3
"""Rewrite legacy `@/` imports to `@mg/worker-flow-*` package paths."""
from __future__ import annotations

import json
import re
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PKG = {
    "core": "@mg/worker-flow-core",
    "dsl": "@mg/worker-flow-dsl",
    "forms": "@mg/worker-flow-forms",
    "nodes": "@mg/worker-flow-nodes",
    "editor": "@mg/worker-flow-editor",
}

RULES: list[tuple[str, str, str]] = [
    ("@/composables/useWorkflowCanvas", "editor", "canvas/composables/useCanvas"),
    ("@/composables/useCanvas", "editor", "canvas/composables/useCanvas"),
    ("@/composables", "editor", "composables"),
    ("@/components/workflow/panels/PanelShell.vue", "forms", "components/PanelShell.vue"),
    ("@/components/workflow/panels/NodeInspector.vue", "forms", "components/NodeInspector.vue"),
    ("@/components/workflow/panels/FormRenderer.vue", "forms", "components/FormRenderer.vue"),
    ("@/components/workflow/panels", "forms", ""),
    ("@/components/workflow/WorkflowEditor.vue", "editor", "canvas/components/WorkflowCanvas.vue"),
    ("@/components/workflow/edges/CustomEdge.vue", "editor", "canvas/components/WorkflowEdge.vue"),
    ("@/components/workflow/edges", "editor", "canvas/components"),
    ("@/nodes/shells", "nodes", "base"),
    ("@/components/workflow/note-editor", "nodes", "note-editor"),
    ("@/components/workflow", "editor", "components/workflow"),
    ("@/components/common", "editor", "components/common"),
    ("@/domain", "core", "domain"),
    ("@/types", "core", "types"),
    ("@/utils", "core", "utils"),
    ("@/constants", "core", "constants"),
    ("@/test", "core", "test"),
    ("@/dsl", "dsl", ""),
    ("@/nodes", "nodes", ""),
    ("@/stores", "editor", "stores"),
    ("@/lib", "editor", "lib"),
    ("@/host", "editor", "host"),
]
RULES.sort(key=lambda r: -len(r[0]))

QUOTE_RE = re.compile(r"(['\"])(@/[^'\"]+)\1")
SCAN_DIRS = [ROOT / "packages" / "worker-flow", ROOT / "apps" / "playground"]
EXTS = {".ts", ".tsx", ".vue", ".js", ".mjs", ".cjs"}


def rewrite_spec(spec: str) -> tuple[str, str] | None:
    for pref, pkg_key, dest in RULES:
        if spec == pref or spec.startswith(pref + "/"):
            rest = spec[len(pref) :].lstrip("/")
            if dest.endswith((".vue", ".ts", ".js")):
                sub = dest
            elif dest == "":
                sub = rest
            elif rest:
                sub = f"{dest}/{rest}"
            else:
                sub = dest
            name = PKG[pkg_key]
            return (name if not sub else f"{name}/{sub}"), pkg_key
    return None


def package_of(path: Path) -> str | None:
    try:
        return path.relative_to(ROOT / "packages" / "worker-flow").parts[0]
    except ValueError:
        return None


def main() -> None:
    files_changed = 0
    replacements = 0
    edges: dict[str, set[str]] = defaultdict(set)
    failures: list[str] = []

    for scan in SCAN_DIRS:
        for path in scan.rglob("*"):
            if "node_modules" in path.parts or path.suffix not in EXTS:
                continue
            text = path.read_text(encoding="utf-8")
            if "@/" not in text:
                continue

            pkgs_hit: list[str] = []

            def repl(m: re.Match[str]) -> str:
                q, spec = m.group(1), m.group(2)
                mapped = rewrite_spec(spec)
                if not mapped:
                    failures.append(f"{path.relative_to(ROOT)}: {spec}")
                    return m.group(0)
                new, pkg = mapped
                pkgs_hit.append(pkg)
                return f"{q}{new}{q}"

            new = QUOTE_RE.sub(repl, text)
            if new == text:
                continue
            path.write_text(new, encoding="utf-8")
            files_changed += 1
            replacements += len(pkgs_hit)
            from_pkg = package_of(path)
            if from_pkg:
                for to in pkgs_hit:
                    if to != from_pkg:
                        edges[from_pkg].add(to)

    print(f"files={files_changed} replacements={replacements}")
    if failures:
        print("FAILURES:")
        for f in failures[:50]:
            print(" ", f)
        raise SystemExit(1)

    print("cross edges:")
    for a, targets in sorted(edges.items()):
        print(f"  {a} -> {sorted(targets)}")

    for from_pkg, targets in edges.items():
        pj = ROOT / "packages" / "worker-flow" / from_pkg / "package.json"
        data = json.loads(pj.read_text(encoding="utf-8"))
        deps = data.setdefault("dependencies", {})
        changed = False
        for t in sorted(targets):
            name = PKG[t]
            if name not in deps:
                deps[name] = "workspace:*"
                changed = True
                print(f"  +dep {from_pkg}: {name}")
        if changed:
            data["dependencies"] = dict(sorted(deps.items()))
            pj.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
