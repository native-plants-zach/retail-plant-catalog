---
name: export-plants-curl
description: Export a plants list to CSV using curl against PlantAgents endpoints with environment-based base URL and auth token. Use when the user asks to export plants, download plants.csv, or run plant export in stage/prod.
disable-model-invocation: true
---

# Export Plants via curl

## Purpose
Export plant data to a local `plants.csv` file using `curl` and environment variables for API URL and bearer token.

## Required Environment Variables
- `PLANTAGENTS_API_URL` (production base URL is expected in `.env`)
- `PLANTAGENTS_BEARER_TOKEN`

## Command (production via env)
Run from repo root:

```bash
curl -sS -X GET "${PLANTAGENTS_API_URL}/Export/Plants" \
  -H "accept: */*" \
  -H "Authorization: ${PLANTAGENTS_BEARER_TOKEN}" \
  -o plants.csv
```

## PowerShell variant
```powershell
curl.exe -sS -X GET "$env:PLANTAGENTS_API_URL/Export/Plants" `
  -H "accept: */*" `
  -H "Authorization: $env:PLANTAGENTS_BEARER_TOKEN" `
  -o plants.csv
```

## Stage Example (reference only)
This is the stage endpoint pattern provided by the user:

```bash
curl -X 'GET' 'https://pac-stage.savvyotter.com/Export/Plants' \
  -H 'accept: */*' \
  -H 'Authorization: <stage-token>' > plants.csv
```

## Validation
After export, verify the file exists and is non-empty:

```bash
test -s plants.csv && echo "plants.csv created"
```

PowerShell:

```powershell
if ((Test-Path plants.csv) -and ((Get-Item plants.csv).Length -gt 0)) { "plants.csv created" }
```

## Rules
- Default to production by reading URL/token from environment variables.
- Do not print or echo token values in output.
- If export fails with 401/403, confirm env token is set and valid before retrying.
- If export fails with 404, confirm the base URL does not include a trailing slash typo.
