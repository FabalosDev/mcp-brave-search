const { Server } = require("@modelcontextprotocol/sdk/server/index.js");
const { SSEServerTransport } = require("@modelcontextprotocol/sdk/server/sse.js");
const { ListToolsRequestSchema, CallToolRequestSchema } = require("@modelcontextprotocol/sdk/types.js");
const express = require("express");

const app = express();

// Network Logger - This will print every incoming request to Railway logs
app.use((req, res, next) => {
    console.log(`[NETWORK] ${req.method} request to ${req.url}`);
    next();
});

const server = new Server({
    name: "frank-tracer-bus",
    version: "1.0.0",
}, {
    capabilities: { tools: {} }
});

server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [{
        name: "ping_test",
        description: "A simple tool to test the connection",
        inputSchema: { type: "object", properties: {} }
    }]
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
    return { content: [{ type: "text", text: "Pong! The system bus is alive." }] };
});

let transport;

app.get("/sse", async (req, res) => {
    console.log("[SSE] Connection request received");
    try {
        transport = new SSEServerTransport("/messages", res);
        await server.connect(transport);
        console.log("[SSE] Transport connected successfully");
    } catch (error) {
        console.error("[SSE ERROR]", error);
        res.status(500).send("Handshake failed");
    }
});

app.post("/messages", async (req, res) => {
    console.log("[MESSAGE] Tool execution requested");
    try {
        if (transport) {
            await transport.handlePostMessage(req, res);
        } else {
            console.log("[MESSAGE] No transport found");
            res.status(400).send("No active connection");
        }
    } catch (error) {
        console.error("[MESSAGE ERROR]", error);
        res.status(500).send("Failed to process message");
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, "0.0.0.0", () => {
    console.log(`System Bus is LIVE on port ${PORT}`);
});