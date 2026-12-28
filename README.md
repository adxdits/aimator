# Aimator

AI-native **2D anime animation studio** styled after Adobe After Effects (flat dark UI, zero gradients) — built for **Claude, Antigravity, Cursor, or any AI** via MCP.

![Aimator Demo](docs/demo.gif)

## Features

- **AI Mode (Prompts Only)** — Hide all tools and direct 2D anime cuts purely with prompts.
- **Hand-Drawn Sakuga Pipeline** — Multi-sheet Genga cel slicer, auto green-screen & white-paper keyer, Foot-Pin alignment, Japanese X-Sheet timing, and AI Video-to-2s (`12fps`/`24fps`) support.
- **29 MCP Tools + REST API** — Connect Claude, Antigravity, Cursor, or any AI agent with live canvas sync and visual frame capture.
- **Export** — WebM video, PNG, SVG, and `.aimator.json`.

## Quick Start

```bash
npm install
npm run build
npm start
```

Open **http://localhost:4321**.

## Connect AI (MCP)

Add to your **Antigravity / Claude Desktop / Cursor** MCP config:

```json
{
  "mcpServers": {
    "aimator": {
      "command": "node",
      "args": ["<path-to-aimator>/mcp/server.js"],
      "env": { "AIMATOR_URL": "http://localhost:4321" }
    }
  }
}
```

Or for **Claude Code**:

```bash
claude mcp add aimator -- node "<path-to-aimator>/mcp/server.js"
```
