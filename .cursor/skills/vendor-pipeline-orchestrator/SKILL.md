---
name: vendor-pipeline-orchestrator
description: Orchestrate a four-stage vendor sync pipeline (diff, create, URL attach, crawl trigger) for Xerces to PlantAgents workflows. Use when the user asks to run vendor population end-to-end with stepwise outputs and resumable state.
---

# Vendor Pipeline Orchestrator

## Purpose
Run a predictable end-to-end pipeline:
1. sync Xerces vendors
2. create missing vendors
3. attach plant URLs
4. optionally trigger crawls (human-gated)

## Stage Skills
- `sync-xerces-vendors`
- `create-missing-vendors`
- `attach-plant-urls`
- `trigger-vendor-crawls`

## Orchestration Workflow
1. Validate run inputs and define `runId`.
2. Execute `sync-xerces-vendors`.
3. If no missing vendors, stop and return report.
4. Execute `create-missing-vendors`.
5. Execute `attach-plant-urls`.
6. Crawl gate:
   - If the user explicitly requests crawling in the current turn, execute `trigger-vendor-crawls`.
   - Otherwise skip crawl stage and record `crawl_stage: "skipped_requires_human_confirmation"`.
7. Return final summary with all stage counts and actionable failures.

## Final Crawl Status Taxonomy
- `started`: crawl trigger accepted in this run.
- `already_in_progress`: crawl was already running; treated as success-equivalent.
- `failed`: trigger attempt failed and crawl is not running.

## Failure Strategy
- Treat each vendor independently.
- Retry only transient transport/server errors once.
- Do not retry validation or duplicate-data errors.
- Continue processing remaining vendors after per-vendor failure.

## Final Output
```json
{
  "runId": "2026-04-26T08:00:00Z-xerces-sync",
  "totals": {
    "xerces_seen": 0,
    "missing_found": 0,
    "created": 0,
    "updated": 0,
    "urls_added": 0,
    "crawls_started": 0,
    "crawls_already_in_progress": 0,
    "failed": 0
  },
  "failures": [],
  "next_actions": []
}
```

## Rules
- Keep outputs concise and machine-readable.
- Always preserve `externalVendorKey` across all stages.
- Do not expose tokens, headers, or raw secret values in logs.
- Never auto-trigger crawls in end-to-end runs unless the user explicitly asks for crawl execution in the current request.
