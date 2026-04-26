/**
 * PlantAgents MCP over streamable HTTP (MCP spec) — for Render, Claude Managed Agents, etc.
 * Env: PLANTAGENTS_API_URL, PLANTAGENTS_BEARER_TOKEN, MCP_HTTP_BEARER (required); PORT; optional MCP_ALLOWED_HOSTS.
 */
import { randomUUID } from "node:crypto";
import express from "express";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { isInitializeRequest } from "@modelcontextprotocol/sdk/types.js";
import { createPlantAgentsMcpServer } from "./createServer.js";
const transports = new Map();
function streamableTransportOptions() {
    const hosts = process.env.MCP_ALLOWED_HOSTS?.split(",").map((s) => s.trim()).filter(Boolean);
    if (hosts?.length) {
        return {
            sessionIdGenerator: () => randomUUID(),
            enableDnsRebindingProtection: true,
            allowedHosts: hosts,
        };
    }
    return { sessionIdGenerator: () => randomUUID() };
}
function bodyHasInitialize(body) {
    if (Array.isArray(body)) {
        return body.some((m) => isInitializeRequest(m));
    }
    return isInitializeRequest(body);
}
function jsonRpcError(res, status, message) {
    if (res.headersSent)
        return;
    res.status(status).json({
        jsonrpc: "2.0",
        error: { code: -32000, message },
        id: null,
    });
}
const mcpHttpBearer = process.env.MCP_HTTP_BEARER?.trim();
if (!mcpHttpBearer) {
    console.error("MCP_HTTP_BEARER is required for the HTTP MCP server. Set it to a long random secret (e.g. openssl rand -base64 32).");
    process.exit(1);
}
function inboundBearerAuth(req, res, next) {
    const auth = req.headers.authorization;
    if (auth !== `Bearer ${mcpHttpBearer}`) {
        res.status(401).json({ error: "Unauthorized" });
        return;
    }
    next();
}
const app = express();
app.disable("x-powered-by");
app.get("/health", (_req, res) => {
    res.status(200).json({ ok: true });
});
app.use("/mcp", express.json({ limit: "4mb" }));
app.all("/mcp", inboundBearerAuth, async (req, res) => {
    const method = req.method;
    if (method === "POST") {
        const sessionHeader = req.headers["mcp-session-id"]?.trim();
        try {
            if (sessionHeader && transports.has(sessionHeader)) {
                await transports.get(sessionHeader).handleRequest(req, res, req.body);
                return;
            }
            if (!sessionHeader && bodyHasInitialize(req.body)) {
                const mcp = createPlantAgentsMcpServer();
                const transport = new StreamableHTTPServerTransport({
                    ...streamableTransportOptions(),
                    onsessioninitialized: (sid) => {
                        transports.set(sid, transport);
                    },
                });
                transport.onclose = async () => {
                    const sid = transport.sessionId;
                    if (sid)
                        transports.delete(sid);
                    await mcp.close().catch(() => undefined);
                };
                await mcp.connect(transport);
                await transport.handleRequest(req, res, req.body);
                return;
            }
            jsonRpcError(res, 400, "Bad Request: unknown MCP session or missing initialize");
        }
        catch (e) {
            console.error("MCP POST error", e);
            jsonRpcError(res, 500, e instanceof Error ? e.message : "Internal server error");
        }
        return;
    }
    if (method === "GET" || method === "DELETE") {
        const sessionHeader = req.headers["mcp-session-id"]?.trim();
        if (!sessionHeader || !transports.has(sessionHeader)) {
            jsonRpcError(res, 400, "Bad Request: Mcp-Session-Id required");
            return;
        }
        try {
            await transports.get(sessionHeader).handleRequest(req, res);
        }
        catch (e) {
            console.error(`MCP ${method} error`, e);
            jsonRpcError(res, 500, e instanceof Error ? e.message : "Internal server error");
        }
        return;
    }
    res.setHeader("Allow", "GET, POST, DELETE");
    jsonRpcError(res, 405, "Method not allowed");
});
const port = Number(process.env.PORT) || 8787;
app.listen(port, "0.0.0.0", () => {
    console.error(`PlantAgents MCP streamable HTTP listening on 0.0.0.0:${port} (path /mcp)`);
});
