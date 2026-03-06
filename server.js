const express = require('express');
const fetch = require('node-fetch');
require('dotenv').config();

const app = express();
app.use(express.json());

// MCP Tool: Search for solutions
app.post('/search-solution', async (req, res) => {
  try {
    const { query } = req.body;

    const response = await fetch(`https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}`, {
      headers: {
        'X-Subscription-Token': process.env.BRAVE_API_KEY,
        'Accept': 'application/json'
      }
    });

    const data = await response.json();

    // Return top 3 results
    const results = data.web?.results?.slice(0, 3).map(result => ({
      title: result.title,
      description: result.description,
      url: result.url
    })) || [];

    res.json({
      success: true,
      query: query,
      results: results,
      found: results.length > 0
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`MCP Server running on port ${PORT}`);
});