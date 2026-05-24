# PlantAgents MCP Server

The PlantAgents MCP (Model Context Protocol) server exposes plants, vendors, crawl, and approval tools so AI assistants (e.g. Cursor) can query and manage vendor and plant data via the existing web API.

## Adding the server to Cursor (mcp.json)

1. **Locate or create MCP config**
   - **macOS:** `~/.cursor/mcp.json`
   - **Windows:** `%USERPROFILE%\.cursor\mcp.json`
   - If the file does not exist, create it with `{}`.

2. **Add the PlantAgents MCP server**

   Add a new entry under the `mcpServers` key. Example with Bearer token for API authorization:

   ```json
   {
     "mcpServers": {
       "plantagents": {
         "command": "node",
         "args": ["/ABSOLUTE/PATH/TO/SavvyCrawler/mcp-server/dist/index.js"],
         "env": {
           "PLANTAGENTS_API_URL": "http://localhost:5000",
           "PLANTAGENTS_BEARER_TOKEN": "YOUR_API_KEY_HERE"
         }
       }
     }
   }
   ```

   Replace:
   - `/ABSOLUTE/PATH/TO/SavvyCrawler` with your actual repo path (e.g. `/Users/me/SavvyCrawler`).
   - `YOUR_API_KEY_HERE` with a valid API key (Bearer token) from your user account. See [Bearer token generation](#bearer-token-generation) below.

3. **Build the MCP server once** (from repo root):

   ```bash
   cd mcp-server && npm install && npm run build
   ```

4. **Restart Cursor** (or reload the window) so it picks up the new MCP config.

## Hosted MCP (Render, ChatGPT, Claude Desktop)

The same tools are available over **MCP streamable HTTP** at **`/mcp`**.

### OAuth (ChatGPT Apps SDK, Claude Desktop) — recommended

1. In **Auth0**: create an **API** whose identifier is your MCP URL (e.g. `https://retail-plant-catalog-mcp.onrender.com/mcp`). Create a **Regular Web Application** for ChatGPT (User-Defined OAuth Client). Add callback `https://chatgpt.com/connector_platform_oauth_redirect`.
2. On **Render**, set:
   - `OAUTH_RESOURCE_SERVER_URL` = `https://<your-service>.onrender.com/mcp`
   - `OAUTH_AUTHORIZATION_SERVER_URL` = `https://<tenant>.us.auth0.com`
   - `PLANTAGENTS_API_URL`, `PLANTAGENTS_BEARER_TOKEN` (service account API key for the .NET API)
   - `MCP_ALLOWED_HOSTS` = `<your-service>.onrender.com`
3. Deploy from `mcp-server/` (`npm ci && npm run build`, start `node dist/http.js`).
4. ChatGPT discovers OAuth via **`GET /.well-known/oauth-protected-resource/mcp`** and validates **RS256** access tokens (same as Auth0’s API quickstart).

| Variable | Description |
|----------|-------------|
| `OAUTH_RESOURCE_SERVER_URL` | Public MCP resource URL (must match Auth0 API identifier). |
| `OAUTH_AUTHORIZATION_SERVER_URL` | Auth0 tenant URL (no trailing slash), e.g. `https://retail-plant-catalog.us.auth0.com`. |
| `OAUTH_AUDIENCE` | Optional; defaults to resource URL. |
| `OAUTH_ISSUER_BASE_URL` | Optional; defaults to authorization server + `/`. |
| `OAUTH_SCOPES_SUPPORTED` | Optional comma-separated scopes in metadata (match Auth0 API permissions). |

### Static bearer (legacy / Anthropic managed agents)

Set **`MCP_HTTP_BEARER`** only (no OAuth env vars). Clients send `Authorization: Bearer <MCP_HTTP_BEARER>` on every `/mcp` request.

You may set **both** OAuth and `MCP_HTTP_BEARER` (JWT or static secret accepted).

**Endpoints:** `GET /health`, `GET /.well-known/oauth-protected-resource/mcp` (when OAuth enabled), **`/mcp`** — POST / GET / DELETE.

| Variable | Description |
|----------|-------------|
| `PLANTAGENTS_API_URL` | PlantAgents web API base URL. |
| `PLANTAGENTS_BEARER_TOKEN` | API key for outbound calls to the web API. |
| `PORT` | HTTP port (Render sets automatically). |
| `MCP_ALLOWED_HOSTS` | Recommended on Render (e.g. `retail-plant-catalog-mcp.onrender.com`). |

**Render:** root directory `mcp-server`, build `npm ci && npm run build`, start `node dist/http.js`. MCP URL: `https://<your-service>.onrender.com/mcp`.

## Bearer token generation

The MCP server calls the web API with **Bearer token** authentication. You must use an API key that the API recognizes.

- **Where it comes from:** In this project, the API key is the `ApiKey` field on the `user` table. It is validated by the web API (e.g. `ApiAuthorize` / `FindByKey`).
- **How to get one:**
  - **Option A:** Your app may expose “Generate API key” (or similar) in the user/admin UI; use that key.
  - **Option B:** If you have DB access, an admin can set or generate a key for a user, e.g. via the repository method that updates `user.ApiKey` (and optionally the user’s “API key” screen if present).
- **Use in mcp.json:** Put that value in `PLANTAGENTS_BEARER_TOKEN` in the server’s `env` block, as in the example above. Do **not** commit this file with real keys; keep it local or in a secure secret store.

For more detail on how the web API uses this token, see the main [README](README.md) and the API/auth docs referenced there (including any section on “Bearer token” or “API key”).

## Environment variables

| Variable | Description |
|----------|-------------|
| `PLANTAGENTS_API_URL` | Base URL of the web API (e.g. `http://localhost:5000`). Defaults to `http://localhost:5000` if unset. |
| `PLANTAGENTS_BEARER_TOKEN` | API key sent as `Authorization: Bearer <token>`. **Required** for authenticated endpoints. |

These are typically set in the `env` block for the server in `mcp.json`, as shown above.

## Tools

### Query

- **mcp_plants_lookup** – Get a single plant by ID.
- **mcp_plants_list** – List plants with optional filters: `name`, `scientificName`, `limit`.
- **mcp_vendors_lookup** – Get a single vendor by ID (with populated URLs and crawl status).
- **mcp_vendors_list** – List vendors with optional filters: `state`, `approved`, `limit`.
- **mcp_plants_by_vendor** – For a vendor: `lookup_plant` (one plant), `lookup_nursery` (vendor details), or `list` (all plants).

### Crawl status

Vendor lookup (**mcp_vendors_lookup** / **FindById**) returns:

- Overall crawl status: `LastCrawlStatus`, `LastCrawled`, `CrawlErrors`, `CrawlInProgress`.
- Per-URL status in `PlantListingUris`: `LastStatus`, `PlantCount`, `CrawlInProgress`.

### Populate / no-duplicates

- **create_vendor** – Create a vendor (validates duplicate URLs); returns created vendor with populated URLs.
- **update_vendor** – Update by ID; validates duplicate URLs in the list; returns updated vendor.
- **add_vendor_plant_list_urls** – Add URLs for a vendor; checks duplicates and tests each URL; returns added URLs with status.
- **test_vendor_url** – Test a single URL for a vendor (status and plant count preview).
- **trigger_crawl** – Run crawl for a vendor; optional `urlId` to crawl a single URL; errors if a crawl is already in progress.
- **approval_vendor** – Approve or deny a vendor (sends email); optional `denialReason`; caller must be Admin.

## Implementation notes

- The MCP server is a small Node.js app in `mcp-server/` that talks to the existing web API over HTTP.
- All authenticated requests use the Bearer token from `PLANTAGENTS_BEARER_TOKEN`.
- Duplicate URL checks, TestUrl, and approval email behavior are implemented in the web API; the MCP layer only invokes the corresponding endpoints.
