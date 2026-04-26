---
name: attach-plant-urls
description: Attach and validate plant listing URLs for vendors before crawling. Use after vendor creation when the user asks to add vendor plant URLs with duplicate checks and URL health feedback.
---

# Attach Plant URLs

## Purpose
Add vendor plant listing URLs in a clean, deduplicated way and capture URL-level readiness for crawling.

## Required Inputs
- `created_vendors` with `vendorId`.
- URL source data from Xerces (`plantListingUrls`).
- Optional vendor homepage URL (`storeUrl`) to help derive listing/categorical pages when the Xerces URL is generic.

## Workflow
1. For each vendor, normalize URLs:
   - trim whitespace
   - remove trailing slash-only differences
   - dedupe within vendor
2. Classify each normalized URL as `listing_candidate` or `likely_homepage`:
   - `listing_candidate` if path/query suggests catalog/listing intent (for example: `plants`, `nativeplants`, `shop`, `catalog`, `products`, `inventory`, `collections`, `viewall`).
   - `likely_homepage` if URL is root-only (`/`) and lacks listing-oriented path/query.
3. If all input URLs are `likely_homepage`, derive likely listing variants before submission:
   - Try common variants under the same host such as `/plants`, `/nativeplants`, `/shop`, `/catalog`, `/products`, and include useful query variants like `?viewall=1` when known.
   - Keep all derivations deterministic and host-preserving (never switch domains).
4. Support paginated category/listing URLs when detected or provided:
   - If a URL contains explicit category paths (for example `/shopping/products/c39-native-plants/`), treat it as a high-confidence listing root.
   - When pagination is present (`?page=N`), include page 1 root plus pages 2..N for the known range.
   - If final page count is unknown, probe sequentially and stop on first consistent non-listing signal (or user-provided max page).
   - Deduplicate page variants and preserve stable lexical order for deterministic runs.
5. Preflight every candidate URL with `test_vendor_url` (do not skip preflight for uncertain URLs).
6. Keep only URLs with positive crawl/listing signals from preflight as `validated_listing_urls`.
7. Call `add_vendor_plant_list_urls` using `validated_listing_urls` only.
8. Capture accepted vs rejected URLs and reasons.
9. Emit only crawl-ready vendors for the next stage.

## Listing URL Heuristics
- Prefer URLs that clearly expose browseable plant inventory or category pages over marketing/about/home pages.
- Reject URLs that repeatedly preflight with no crawlable listing signal unless no better candidate exists and user explicitly approves fallback behavior.
- Treat a generic homepage as insufficient by default when a more specific catalog/listing URL is known.
- Example: for Agrecol, prefer `https://www.agrecol.com/nativeplants?viewall=1` over `https://www.agrecol.com/`.
- For e-commerce category sites, prefer category listing + pagination URLs over site root (for example `/shopping/products/c39-native-plants/` and `?page=2..N`).

## Idempotency Behavior
- Treat duplicate URL responses (for example: "already registered for this vendor") as expected no-op outcomes.
- If a vendor already has at least one valid listing URL from create/upsert stage, consider it eligible for crawl even when this stage adds zero new URLs.
- Report these cases distinctly from hard validation failures.
- If the only existing URL is a known `likely_homepage` and no validated listing URL exists, mark `readyForCrawl: false` and report `needs_listing_url_upgrade`.
- If `test_vendor_url` or `add_vendor_plant_list_urls` returns infrastructure/runtime errors (for example `OutOfMemoryException`), mark `readyForCrawl: false` and report `crawler_runtime_error` with the failing URLs.

## Output Contract
```json
{
  "vendor_urls_ready": [
    {
      "externalVendorKey": "xerces-123",
      "vendorId": 456,
      "acceptedUrls": [
        {
          "urlId": 999,
          "url": "https://example.com/plants"
        }
      ],
      "rejectedUrls": [],
      "errorCode": null,
      "readyForCrawl": true
    }
  ]
}
```

## Rules
- Do not trigger crawl in this skill.
- If all URLs fail for a vendor, mark `readyForCrawl: false` and include reasons.
- If all URLs are duplicates but already attached and valid, mark `readyForCrawl: true`.
- Always prefer validated listing/catalog URLs over root/homepage URLs when both are available.
- Never silently downgrade from a known listing URL to homepage-only URLs.
