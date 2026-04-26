---
name: sync-xerces-vendors
description: Compare Xerces vendors to PlantAgents vendors and produce a create-ready gap list. Use when the user asks to find vendors missing from PlantAgents or to diff Xerces against PlantAgents before vendor creation.
---

# Sync Xerces Vendors

## Purpose
Create a deterministic list of vendors that exist in Xerces but not in PlantAgents.

## Required Inputs
- Xerces vendor records with at least: `externalVendorKey`, `name`, `state`, `plantListingUrls`.
- Current/default Xerces source file: `.cursor/skills/sync-xerces-vendors/xerces-native-plant-nursery-and-seed-directory.csv` (contains the Xerces vendor list).
- PlantAgents vendor list from `mcp_vendors_list`.

## Source Contract
- Do not assume Xerces data is available implicitly.
- Before matching, identify and state the Xerces source used for this run (for example: MCP tool, local file, or provided JSON payload). Unless the user provides another source, use `.cursor/skills/sync-xerces-vendors/xerces-native-plant-nursery-and-seed-directory.csv`.
- If no Xerces source is available, stop and request/derive one before continuing.

## Workflow
1. Fetch PlantAgents vendors using `mcp_vendors_list` (paginate if needed).
2. Normalize both sources:
   - lowercase and trim vendor names
   - normalize domains from URLs
   - uppercase 2-letter state where present
3. Match in this order:
   - exact `externalVendorKey` mapping (if available)
   - exact normalized URL domain match
   - exact normalized vendor name + state
4. Mark each Xerces vendor as one of:
   - `missing` (candidate to create)
   - `matched` (already exists)
   - `ambiguous` (needs user review)
5. Output `vendors_to_create` for all `missing` rows only.

## Small-Batch Mode (One Vendor)
- When the user asks for "one vendor" (or equivalent), still run full matching but return exactly one `missing` record.
- Skip all `ambiguous` rows.
- Deterministic selection order for the single record:
  1. highest `matchConfidence`
  2. vendor with at least one `plantListingUrl`
  3. lexical order of normalized `name`

## Output Contract
Return JSON-like markdown sections:

```json
{
  "vendors_to_create": [
    {
      "externalVendorKey": "xerces-123",
      "name": "Example Nursery",
      "state": "CA",
      "plantListingUrls": ["https://example.com/plants"],
      "matchConfidence": "high",
      "notes": "No PlantAgents name/domain match"
    }
  ],
  "ambiguous_matches": [],
  "matched_count": 0,
  "missing_count": 1
}
```

## Rules
- Do not create or update vendors in this skill.
- Preserve `externalVendorKey` on every output record.
- If more than one PlantAgents vendor is a plausible match, mark `ambiguous`.
