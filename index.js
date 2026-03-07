const { Server } = require("@modelcontextprotocol/sdk/server/index.js");
const { SSEServerTransport } = require("@modelcontextprotocol/sdk/server/sse.js");
const { ListToolsRequestSchema, CallToolRequestSchema } = require("@modelcontextprotocol/sdk/types.js");
const express = require("express");
const fetch = require("node-fetch");
require('dotenv').config();

const app = express();

// Accept all headers from Make to prevent crashes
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
    try {
        // Give Make the absolute URL so it does not get lost
        const absoluteMessageUrl = `https://${req.headers.host}/messages`;
        transport = new SSEServerTransport(absoluteMessageUrl, res);
        await server.connect(transport);
    } catch (error) {
        console.error("SSE Error:", error);
        res.status(500).send("SSE Setup Failed");
    }
});

app.post("/messages", express.json(), async (req, res) => {
    try {
        if (transport) {
            await transport.handlePostMessage(req, res);
        } else {
            res.status(400).send("No active connection");
        }
    } catch (error) {
        console.error("Message Error:", error);
        res.status(500).send("Message Handling Failed");
    }
});

// Catch rogue Make.com requests
app.post("/sse", (req, res) => {
    res.status(200).send("OK");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, "0.0.0.0", () => {
    console.log(`MCP Server running on port ${PORT}`);
});