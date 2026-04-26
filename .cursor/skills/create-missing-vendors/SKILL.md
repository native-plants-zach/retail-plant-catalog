---
name: create-missing-vendors
description: Create or upsert missing vendors in PlantAgents from a prepared gap list. Use after a Xerces-to-PlantAgents diff when the user asks to create vendors safely with idempotent behavior.
---

# Create Missing Vendors

## Purpose
Create vendors from `vendors_to_create` with safe retry and clear status tracking.

## Required Inputs
- `vendors_to_create` array from the sync step.

## Workflow
1. For each vendor candidate, first run `mcp_vendors_list` with targeted filters to sanity-check existence.
2. If an exact existing match is found, mark as `skipped_existing`.
3. If not found, call `create_vendor` with normalized payload.
4. If partial match exists and user asked for upsert behavior, call `update_vendor` instead.
5. Collect one result row per input vendor.

## Required Field Normalization
- `State` must be uppercase 2-letter code.
- `PublicPhone` must match `(###) ###-####` before calling `create_vendor`/`update_vendor`.
- Trim whitespace on all string fields and normalize URL fields to valid absolute URIs.

## Output Contract
```json
{
  "created_vendors": [
    {
      "externalVendorKey": "xerces-123",
      "vendorId": 456,
      "status": "created",
      "name": "Example Nursery",
      "state": "CA",
      "error": null
    }
  ],
  "counts": {
    "created": 1,
    "updated": 0,
    "skipped_existing": 0,
    "failed": 0
  }
}
```

## Rules
- Never fail the full run because one vendor fails.
- Do not include secrets or auth values in output.
- Keep vendor names and states normalized before submission.
- If create payload already includes `PlantListingUrls`, record that URL attachment may be a no-op in the next stage.
