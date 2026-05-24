/**
 * PlantAgents MCP over streamable HTTP (MCP spec) — for Render, ChatGPT, Claude Desktop, etc.
 *
 * Auth modes (inbound /mcp):
 * - OAuth (recommended): set OAUTH_RESOURCE_SERVER_URL + OAUTH_AUTHORIZATION_SERVER_URL (Auth0).
 * - Static bearer (legacy): set MCP_HTTP_BEARER only.
 * - Both: JWT from Auth0 or MCP_HTTP_BEARER accepted.
 */
import { randomUUID } from "node:crypto";
import type { IncomingMessage } from "node:http";
import express from "express";
import type { Request, Response, NextFunction } from "express";
import { auth } from "express-oauth2-jwt-bearer";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { StreamableHTTPServerTransportOptions } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { isInitializeRequest } from "@modelcontextprotocol/sdk/types.js";
import { createPlantAgentsMcpServer } from "./createServer.js";
import {
  loadOAuthConfig,
  protectedResourceMetadataDocument,
  wwwAuthenticateChallenge,
  type OAuthConfig,
} from "./oauthConfig.js";

const transports = new Map<string, StreamableHTTPServerTransport>();
const oauthConfig = loadOAuthConfig();
const mcpHttpBearer = process.env.MCP_HTTP_BEARER?.trim();

if (!oauthConfig && !mcpHttpBearer) {
  console.error(
    "HTTP MCP requires OAuth or MCP_HTTP_BEARER. Set OAUTH_RESOURCE_SERVER_URL + OAUTH_AUTHORIZATION_SERVER_URL (Auth0), and/or MCP_HTTP_BEARER."
  );
  process.exit(1);
}

function streamableTransportOptions(): StreamableHTTPServerTransportOptions {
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

function bodyHasInitialize(body: unknown): boolean {
  if (Array.isArray(body)) {
    return body.some((m) => isInitializeRequest(m));
  }
  return isInitializeRequest(body);
}

function jsonRpcError(res: Response, status: number, message: string) {
  if (res.headersSent) return;
  res.status(status).json({
    jsonrpc: "2.0",
    error: { code: -32000, message },
    id: null,
  });
}

function sendUnauthorized(res: Response, description: string) {
  if (oauthConfig) {
    res.setHeader("WWW-Authenticate", wwwAuthenticateChallenge(oauthConfig, description));
  }
  res.status(401).json({ error: "Unauthorized", error_description: description });
}

function registerProtectedResourceRoutes(app: express.Express, config: OAuthConfig) {
  const serveMetadata = (_req: Request, res: Response) => {
    res.json(protectedResourceMetadataDocument(config));
  };

  app.options(config.protectedResourceMetadataPath, (_req, res) => {
    res.status(204).end();
  });
  app.get(config.protectedResourceMetadataPath, serveMetadata);

  // Some clients probe the root well-known path when the resource path is /mcp
  if (config.protectedResourceMetadataPath !== "/.well-known/oauth-protected-resource") {
    app.options("/.well-known/oauth-protected-resource", (_req, res) => {
      res.status(204).end();
    });
    app.get("/.well-known/oauth-protected-resource", serveMetadata);
  }
}

function asMcpRequest(req: Request): IncomingMessage {
  return req as unknown as IncomingMessage;
}

function inboundAuth(oauth: OAuthConfig | null, staticBearer: string | undefined) {
  const jwtCheck = oauth
    ? auth({
        audience: oauth.audience,
        issuerBaseURL: oauth.issuerBaseUrl,
        tokenSigningAlg: "RS256",
      })
    : null;

  return (req: Request, res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (staticBearer && header === `Bearer ${staticBearer}`) {
      next();
      return;
    }
    if (!jwtCheck) {
      sendUnauthorized(res, "No access token was provided");
      return;
    }
    jwtCheck(req, res, (err?: unknown) => {
      if (err) {
        const message =
          err && typeof err === "object" && "message" in err && typeof err.message === "string"
            ? err.message
            : "Invalid or expired access token";
        sendUnauthorized(res, message);
        return;
      }
      next();
    });
  };
}

const app = express();
app.disable("x-powered-by");

if (oauthConfig) {
  registerProtectedResourceRoutes(app, oauthConfig);
  console.error(`OAuth protected resource metadata: ${oauthConfig.protectedResourceMetadataUrl}`);
}

app.get("/health", (_req, res) => {
  res.status(200).json({ ok: true, oauth: Boolean(oauthConfig) });
});

app.use("/mcp", express.json({ limit: "4mb" }));
app.all("/mcp", inboundAuth(oauthConfig, mcpHttpBearer), async (req: Request, res: Response) => {
  const method = req.method;

  if (method === "POST") {
    const sessionHeader = (req.headers["mcp-session-id"] as string | undefined)?.trim();

    try {
      if (sessionHeader && transports.has(sessionHeader)) {
        await transports.get(sessionHeader)!.handleRequest(asMcpRequest(req), res, req.body);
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
          if (sid) transports.delete(sid);
          await mcp.close().catch(() => undefined);
        };
        await mcp.connect(transport);
        await transport.handleRequest(asMcpRequest(req), res, req.body);
        return;
      }

      jsonRpcError(res, 400, "Bad Request: unknown MCP session or missing initialize");
    } catch (e) {
      console.error("MCP POST error", e);
      jsonRpcError(res, 500, e instanceof Error ? e.message : "Internal server error");
    }
    return;
  }

  if (method === "GET" || method === "DELETE") {
    const sessionHeader = (req.headers["mcp-session-id"] as string | undefined)?.trim();
    if (!sessionHeader || !transports.has(sessionHeader)) {
      jsonRpcError(res, 400, "Bad Request: Mcp-Session-Id required");
      return;
    }
    try {
      await transports.get(sessionHeader)!.handleRequest(asMcpRequest(req), res);
    } catch (e) {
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
  const modes = [oauthConfig ? "oauth" : null, mcpHttpBearer ? "static-bearer" : null].filter(Boolean).join(", ");
  console.error(`PlantAgents MCP HTTP on 0.0.0.0:${port} (/mcp) auth: ${modes}`);
});
