const { Server } = require("@modelcontextprotocol/sdk/server/index.js");
const { SSEServerTransport } = require("@modelcontextprotocol/sdk/server/sse.js");
const { ListToolsRequestSchema, CallToolRequestSchema } = require("@modelcontextprotocol/sdk/types.js");
const express = require("express");
const fetch = require("node-fetch");
require('dotenv').config();

const app = express();

app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Headers", "*");
    next();
});

const server = new Server({
    name: "frank-brave-search",
    version: "1.0.0",
}, {
    capabilities: { tools: {} }
});

server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [{
        name: "search_solution",
        description: "Search Brave for technical solutions",
        inputSchema: {
            type: "object",
            properties: { query: { type: "string" } },
            required: ["query"]
        }
    }]
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
    if (request.params.name === "search_solution") {
        const query = request.params.arguments.query;
        const response = await fetch(`https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}`, {
            headers: { 'X-Subscription-Token': process.env.BRAVE_API_KEY, 'Accept': 'application/json' }
        });
        const data = await response.json();
        const results = data.web?.results?.slice(0, 3).map(r => `${r.title}: ${r.description}`).join('\n');
        return { content: [{ type: "text", text: results || "No results found." }] };
    }
});

let transport;

app.get("/sse", async (req, res) => {
    transport = new SSEServerTransport("/messages", res);
    await server.connect(transport);
});

// CRITICAL FIX: Removed express.json() here.
// The SDK needs to read the raw stream directly.
app.post("/messages", async (req, res) => {
    if (transport) {
        await transport.handlePostMessage(req, res);
    } else {
        res.status(400).send("No active connection");
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, "0.0.0.0", () => {
    console.log(`MCP Server running on port ${PORT}`);
});