---
name: export-vendor-curl
description: Export a nurseries/vendor list to CSV using curl against PlantAgents endpoints with environment-based base URL and auth token. Use when the user asks to export vendors, download nurseries.csv, or run nurseries export in stage/prod.
disable-model-invocation: true
---

# Export Vendors via curl

## Purpose
Export nursery/vendor data to a local `vendor.csv` file using `curl` and environment variables for API URL and bearer token.

## Required Environment Variables
- `PLANTAGENTS_API_URL` (production base URL is expected in `.env`)
- `PLANTAGENTS_BEARER_TOKEN`

## Command (production via env)
Run from repo root:

```bash
curl -sS -X GET "${PLANTAGENTS_API_URL}/Export/Nurseries" \
  -H "accept: */*" \
  -H "Authorization: ${PLANTAGENTS_BEARER_TOKEN}" \
  -o vendor.csv
```

## PowerShell variant
```powershell
curl.exe -sS -X GET "$env:PLANTAGENTS_API_URL/Export/Nurseries" `
  -H "accept: */*" `
  -H "Authorization: $env:PLANTAGENTS_BEARER_TOKEN" `
  -o vendor.csv
```

## Stage Example (reference only)
This is the stage endpoint pattern provided by the user:

```bash
curl -X 'GET' 'https://pac-stage.savvyotter.com/Export/Nurseries' \
  -H 'accept: */*' \
  -H 'Authorization: <stage-token>' > vendor.csv
```

## Validation
After export, verify the file exists and is non-empty:

```bash
test -s vendor.csv && echo "vendor.csv created"
```

PowerShell:

```powershell
if ((Test-Path vendor.csv) -and ((Get-Item vendor.csv).Length -gt 0)) { "vendor.csv created" }
```

## Rules
- Default to production by reading URL/token from environment variables.
- Do not print or echo token values in output.
- If export fails with 401/403, confirm env token is set and valid before retrying.
- If export fails with 404, confirm the base URL does not include a trailing slash typo.
