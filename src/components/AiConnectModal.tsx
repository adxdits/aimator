import React, { useState } from 'react';
import { Check, Copy, Plug, X } from 'lucide-react';
import type { ServerInfo } from '../types';

interface AiConnectModalProps {
  serverInfo: ServerInfo | null;
  wsConnected: boolean;
  onClose: () => void;
}

type ClientTab = 'antigravity' | 'claude' | 'claude-code' | 'http';

export const AiConnectModal: React.FC<AiConnectModalProps> = ({
  serverInfo,
  wsConnected,
  onClose,
}) => {
  const [tab, setTab] = useState<ClientTab>('antigravity');
  const [copied, setCopied] = useState(false);

  const mcpPath = (serverInfo?.mcpServerPath || 'C:/Users/adama/Desktop/aimator/mcp/server.js').replace(
    /\\/g,
    '/'
  );
  const apiUrl = serverInfo?.apiUrl || 'http://localhost:4321';

  const mcpJsonConfig = JSON.stringify(
    {
      mcpServers: {
        aimator: {
          command: 'node',
          args: [mcpPath],
          env: {
            AIMATOR_URL: apiUrl,
          },
        },
      },
    },
    null,
    2
  );

  const claudeCodeCmd = `claude mcp add aimator -- node "${mcpPath}"`;

  const curlSnippet = `# 1. Inspect available tools, presets, and coordinate system:
curl ${apiUrl}/api/capabilities

# 2. Create a 2D animation in one batch call (works from ANY AI or script):
curl -X POST ${apiUrl}/api/op ^
  -H "Content-Type: application/json" ^
  -d "{\\"op\\":\\"batch\\",\\"operations\\":[{\\"op\\":\\"new_project\\",\\"name\\":\\"AI Demo\\",\\"backgroundColor\\":\\"#121317\\"},{\\"op\\":\\"add_layer\\",\\"id\\":\\"t1\\",\\"layerType\\":\\"text\\",\\"text\\":\\"HELLO AI\\",\\"x\\":960,\\"y\\":540,\\"fontSize\\":120,\\"fill\\":\\"#ffffff\\"},{\\"op\\":\\"apply_preset\\",\\"layer\\":\\"t1\\",\\"preset\\":\\"popIn\\",\\"startTime\\":0.2,\\"duration\\":0.6}]}"`;

  const activeSnippet =
    tab === 'claude-code' ? claudeCodeCmd : tab === 'http' ? curlSnippet : mcpJsonConfig;

  const copyText = async (txt: string) => {
    try {
      await navigator.clipboard.writeText(txt);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback
    }
  };

  return (
    <div className="ae-modal-backdrop" onMouseDown={onClose}>
      <div className="ae-modal" onMouseDown={(e) => e.stopPropagation()}>
        <div className="ae-modal-header">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Plug size={13} color="#4aa8f5" />
            Connect Claude, Antigravity, or Any AI to Aimator
          </span>
          <button className="ae-icon-btn" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="ae-modal-body">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '8px 10px',
              background: '#161616',
              border: '1px solid #303030',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className={`ae-dot ${wsConnected ? 'online' : 'offline'}`} />
              <span>
                Live Sync Server:{' '}
                <strong style={{ color: '#f0f0f0', fontFamily: 'var(--font-mono)' }}>
                  {apiUrl}
                </strong>
              </span>
            </div>
            <span style={{ color: '#8c8c8c', fontSize: 10 }}>
              29 AI-friendly MCP Tools • Hand-Drawn Genga &amp; X-Sheet • Frame Vision
            </span>
          </div>

          {/* Client Tabs */}
          <div style={{ display: 'flex', gap: 4 }}>
            {(
              [
                ['antigravity', 'Antigravity / Cursor'],
                ['claude', 'Claude Desktop'],
                ['claude-code', 'Claude Code CLI'],
                ['http', 'REST API (Any AI)'],
              ] as [ClientTab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                className={`ae-btn ${tab === id ? 'primary' : ''}`}
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            ))}
          </div>

          <div style={{ color: '#b8b8b8', fontSize: 11 }}>
            {tab === 'antigravity' && (
              <>
                Add this entry to your Antigravity or Cursor MCP config (<code>mcp_config.json</code>{' '}
                / <code>.cursor/mcp.json</code>). Antigravity will immediately get all 29{' '}
                <code>aimator_*</code> tools and can visually inspect frames with{' '}
                <code>aimator_capture_frame</code>.
              </>
            )}
            {tab === 'claude' && (
              <>
                Paste this into your Claude Desktop configuration file (
                <code>%APPDATA%\Claude\claude_desktop_config.json</code> on Windows) and restart
                Claude Desktop.
              </>
            )}
            {tab === 'claude-code' && (
              <>Run this single command in your terminal to register Aimator in Claude Code:</>
            )}
            {tab === 'http' && (
              <>
                Any AI (OpenAI, Gemini, local LLMs, Python scripts) can drive Aimator directly via
                simple JSON over HTTP:
              </>
            )}
          </div>

          <div style={{ position: 'relative' }}>
            <pre className="ae-code-block">{activeSnippet}</pre>
            <button
              className="ae-btn primary"
              style={{ position: 'absolute', top: 8, right: 8 }}
              onClick={() => copyText(activeSnippet)}
            >
              {copied ? <Check size={12} /> : <Copy size={12} />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          {/* Built-in AI Tools Reference */}
          <div style={{ borderTop: '1px solid #2e2e2e', paddingTop: 10 }}>
            <div style={{ fontWeight: 700, color: '#e6e6e6', marginBottom: 6 }}>
              Included MCP Tools (Designed to be effortless for AI):
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 5,
                fontFamily: 'var(--font-mono)',
                fontSize: 10,
                color: '#9fc5e8',
              }}
            >
              <div>• aimator_batch (build full scene in 1 call)</div>
              <div>• aimator_add_layer (rect, ellipse, text, path...)</div>
              <div>• aimator_animate (from → to + easing)</div>
              <div>• aimator_apply_preset (popIn, drawStroke...)</div>
              <div>• aimator_set_keyframes (exact timing &amp; curves)</div>
              <div>• aimator_capture_frame (PNG / contact strip)</div>
              <div>• aimator_get_scene (compact scene JSON)</div>
              <div>• aimator_playback (play / pause / seek)</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
