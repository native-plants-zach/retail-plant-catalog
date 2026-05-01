---
name: export-plantnursery-curl
description: Export plant-to-vendor pairs to CSV using curl against PlantAgents Export/PlantNursery with environment-based base URL and auth token. Use when the user asks to export plant nursery pairs, vendor_plant mappings, or PlantNursery CSV in stage/prod.
disable-model-invocation: true
---

# Export PlantNursery Pairs via curl

## Purpose
Export plant-to-vendor pair data to a local `plantnursery.csv` file using `curl` and environment variables for API URL and bearer token.

## Required Environment Variables
- `PLANTAGENTS_API_URL` (production base URL is expected in `.env`)
- `PLANTAGENTS_BEARER_TOKEN`

## Command (production via env)
Run from repo root:

```bash
curl -sS -X GET "${PLANTAGENTS_API_URL}/Export/PlantNursery" \
  -H "accept: */*" \
  -H "Authorization: ${PLANTAGENTS_BEARER_TOKEN}" \
  -o plantnursery.csv
```

## PowerShell variant
```powershell
curl.exe -sS -X GET "$env:PLANTAGENTS_API_URL/Export/PlantNursery" `
  -H "accept: */*" `
  -H "Authorization: $env:PLANTAGENTS_BEARER_TOKEN" `
  -o plantnursery.csv
```

## Optional filters
Endpoint supports optional `state` and `approved` query parameters:

```bash
curl -sS -X GET "${PLANTAGENTS_API_URL}/Export/PlantNursery?state=NC&approved=true" \
  -H "accept: */*" \
  -H "Authorization: ${PLANTAGENTS_BEARER_TOKEN}" \
  -o plantnursery.csv
```

PowerShell:

```powershell
curl.exe -sS -X GET "$env:PLANTAGENTS_API_URL/Export/PlantNursery?state=NC&approved=true" `
  -H "accept: */*" `
  -H "Authorization: $env:PLANTAGENTS_BEARER_TOKEN" `
  -o plantnursery.csv
```

## Stage Example (reference only)
This is the stage endpoint pattern provided by the user:

```bash
curl -X 'GET' 'https://pac-stage.savvyotter.com/Export/PlantNursery' \
  -H 'accept: */*' \
  -H 'Authorization: <stage-token>' > plantnursery.csv
```

## Validation
After export, verify the file exists and is non-empty:

```bash
test -s plantnursery.csv && echo "plantnursery.csv created"
```

PowerShell:

```powershell
if ((Test-Path plantnursery.csv) -and ((Get-Item plantnursery.csv).Length -gt 0)) { "plantnursery.csv created" }
```

## Rules
- Default to production by reading URL/token from environment variables.
- Do not print or echo token values in output.
- If export fails with 401/403, confirm env token is set and valid before retrying.
- If export fails with 404, confirm the base URL does not include a trailing slash typo.
