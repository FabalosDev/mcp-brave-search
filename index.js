const { Server } = require("@modelcontextprotocol/sdk/server/index.js");
const { SSEServerTransport } = require("@modelcontextprotocol/sdk/server/sse.js");
const { ListToolsRequestSchema, CallToolRequestSchema } = require("@modelcontextprotocol/sdk/types.js");
const express = require("express");
const fetch = require("node-fetch");
require('dotenv').config();

const app = express();

// Payagan si Make.com na pumasok nang walang restrictions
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

// Ito 'yung lalabas sa dropdown sa Make!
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

// Ang logic ng Brave Search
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
    console.log("[CONNECT] Make.com is connecting to SSE...");
    transport = new SSEServerTransport("/messages", res);
    await server.connect(transport);
});

app.post("/messages", async (req, res) => {
    console.log("[COMMAND] Make.com sent a message!");
    if (transport) {
        try {
            await transport.handlePostMessage(req, res);
        } catch (error) {
            console.error("[ERROR]", error);
            // CRITICAL FIX: Huwag mag-send ng error kung nakasagot na tayo
            if (!res.headersSent) {
                res.status(500).send("Message error");
            }
        }
    } else {
        if (!res.headersSent) res.status(400).send("No transport");
    }
});

// Pang-salu sa weird Make.com pings
app.post("/sse", (req, res) => {
    if (!res.headersSent) res.status(200).send("OK");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, "0.0.0.0", () => {
    console.log(`System Bus is LIVE on port ${PORT}`);
});