---
name: trigger-vendor-crawls
description: Trigger vendor crawls for vendors with validated plant listing URLs. Use after URL attachment when the user asks to start crawls and report per-vendor crawl start status.
---

# Trigger Vendor Crawls

## Purpose
Start crawl jobs only for vendors that have validated URLs and are ready.

## Required Inputs
- `vendor_urls_ready` records with `vendorId` and at least one accepted URL.
- Explicit human confirmation in the active request to start crawls (for example: "crawl now", "trigger crawl", "start crawling").

## Workflow
1. Gate check: if explicit human crawl approval is not present in the current request, do not call `trigger_crawl`; return `status: "skipped_requires_human_confirmation"` for each candidate.
2. Filter to `readyForCrawl: true`.
3. For each ready vendor, call `trigger_crawl`.
4. If crawl is already in progress (for example HTTP 409), record `already_in_progress` and continue.
5. Record job start status per vendor.

## Output Contract
```json
{
  "crawl_jobs_started": [
    {
      "externalVendorKey": "xerces-123",
      "vendorId": 456,
      "status": "started",
      "error": null
    }
  ],
  "counts": {
    "started": 1,
    "already_in_progress": 0,
    "skipped_requires_human_confirmation": 0,
    "failed": 0
  }
}
```

## Rules
- Continue on failure for individual vendors.
- Do not approve or deny vendors in this skill.
- Treat `already_in_progress` as success-equivalent for pipeline continuity.
- Never trigger crawl from inferred intent; require explicit user instruction in the current turn.
