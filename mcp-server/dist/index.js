#!/usr/bin/env node
/**
 * PlantAgents MCP Server (stdio) – for Cursor, Claude Code, and other local MCP clients.
 * For streamable HTTP (Render, Claude Managed Agents), run `npm run start:http`.
 */
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createPlantAgentsMcpServer } from "./createServer.js";
const server = createPlantAgentsMcpServer();
const transport = new StdioServerTransport();
server.connect(transport).catch((err) => {
    console.error("MCP server connection error", err);
    process.exit(1);
});
