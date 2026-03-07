const { Server } = require("@modelcontextprotocol/sdk/server/index.js");
const { SSEServerTransport } = require("@modelcontextprotocol/sdk/server/sse.js");
const { ListToolsRequestSchema, CallToolRequestSchema } = require("@modelcontextprotocol/sdk/types.js");
const express = require("express");
const fetch = require("node-fetch");
require('dotenv').config();

const app = express();

// 1. Initialize MCP Server
const server = new Server({
    name: "frank-brave-search",
    version: "1.0.0",
}, {
    capabilities: { tools: {} }
});

// 2. Define your tool
server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [{
        name: "search_solution",
        description: "Search Brave for technical solutions to support tickets",
        inputSchema: {
            type: "object",
            properties: {
                query: { type: "string", description: "Search query" }
            },
            required: ["query"]
        }
    }]
}));

// 3. Handle the tool logic
server.setRequestHandler(CallToolRequestSchema, async (request) => {
    if (request.params.name === "search_solution") {
        const query = request.params.arguments.query;
        const response = await fetch(`https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}`, {
            headers: { 'X-Subscription-Token': process.env.BRAVE_API_KEY, 'Accept': 'application/json' }
        });
        const data = await response.json();
        const results = data.web?.results?.slice(0, 3).map(r => `${r.title}: ${r.description} (${r.url})`).join('\n') || "No results.";

        return { content: [{ type: "text", text: results }] };
    }
});

// 4. SSE Endpoints for Make.com
let transport;
app.get("/sse", async (req, res) => {
    transport = new SSEServerTransport("/messages", res);
    await server.connect(transport);
});

app.post("/messages", express.json(), async (req, res) => {
    await transport.handlePostMessage(req, res);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, "0.0.0.0", () => {
    console.log(`MCP Server running on port ${PORT}`);
});