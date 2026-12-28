import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Brush,
  Download,
  Flame,
  Grid3X3,
  Hand,
  Layers,
  MessageSquare,
  MousePointer2,
  Plug,
  Redo2,
  RotateCw,
  Sliders,
  Sparkles,
  Swords,
  Type,
  Undo2,
  UserPlus,
  View,
  Zap,
} from 'lucide-react';
import type { LayerType, ToolMode } from '../types';

interface TopBarProps {
  projectName: string;
  aiMode: boolean;
  onToggleAiMode: (enabled: boolean) => void;
  toolMode: ToolMode;
  onToolModeChange: (mode: ToolMode) => void;
  onionSkin: boolean;
  onToggleOnionSkin: () => void;
  onAddLayer: (type: LayerType, extra?: Record<string, unknown>) => void;
  onNewProject: () => void;
  onLoadTemplate: (id: string) => void;
  onImportJson: () => void;
  onExportModal: () => void;
  onAiModal: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  wsConnected: boolean;
  showGrid: boolean;
  onToggleGrid: () => void;
  showSafeGuides: boolean;
  onToggleSafeGuides: () => void;
  showCheckerboard: boolean;
  onToggleCheckerboard: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  projectName,
  aiMode,
  onToggleAiMode,
  toolMode,
  onToolModeChange,
  onionSkin,
  onToggleOnionSkin,
  onAddLayer,
  onNewProject,
  onLoadTemplate,
  onImportJson,
  onExportModal,
  onAiModal,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  wsConnected,
  showGrid,
  onToggleGrid,
  showSafeGuides,
  onToggleSafeGuides,
  showCheckerboard,
  onToggleCheckerboard,
}) => {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, []);

  const runMenuAction = (fn: () => void) => {
    setOpenMenu(null);
    fn();
  };

  return (
    <div ref={barRef}>
      {/* Menu Bar */}
      <div className="ae-menubar" style={{ height: aiMode ? 32 : 26 }}>
        <div className="ae-menubar-left">
          <div className="ae-brand">
            <span className="ae-brand-badge">An</span>
            <span>AIMATOR</span>
          </div>

          {/* Studio vs AI Mode Switch */}
          <div className="ae-mode-switch" style={{ marginRight: 10 }}>
            <button
              className={`ae-mode-btn ${!aiMode ? 'active' : ''}`}
              onClick={() => onToggleAiMode(false)}
              title="Adobe Animate 2D Character Studio (After Effects Flat Dark Style)"
            >
              <Sliders size={11} />
              <span>Studio</span>
            </button>
            <button
              className={`ae-mode-btn ${aiMode ? 'active' : ''}`}
              onClick={() => onToggleAiMode(true)}
              title="Hide all manual tools and animate purely with AI prompts"
            >
              <Bot size={11} />
              <span>AI Mode</span>
            </button>
          </div>

          {!aiMode && (
            <>
              <div className="ae-menu-trigger">
                <button
                  className={`ae-menu-btn ${openMenu === 'file' ? 'open' : ''}`}
                  onClick={() => setOpenMenu(openMenu === 'file' ? null : 'file')}
                >
                  File
                </button>
                {openMenu === 'file' && (
                  <div className="ae-dropdown">
                    <button className="ae-dropdown-item" onClick={() => runMenuAction(onNewProject)}>
                      <span>New Blank 24fps Anime Scene</span>
                      <span className="ae-dropdown-shortcut">Ctrl+N</span>
                    </button>
                    <button className="ae-dropdown-item" onClick={() => runMenuAction(onImportJson)}>
                      <span>Import Project JSON...</span>
                    </button>
                    <div className="ae-dropdown-sep" />
                    <button className="ae-dropdown-item" onClick={() => runMenuAction(onExportModal)}>
                      <span>Export Video / PNG / SVG / JSON...</span>
                      <span className="ae-dropdown-shortcut">Ctrl+E</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="ae-menu-trigger">
                <button
                  className={`ae-menu-btn ${openMenu === 'edit' ? 'open' : ''}`}
                  onClick={() => setOpenMenu(openMenu === 'edit' ? null : 'edit')}
                >
                  Edit
                </button>
                {openMenu === 'edit' && (
                  <div className="ae-dropdown">
                    <button
                      className="ae-dropdown-item"
                      disabled={!canUndo}
                      onClick={() => runMenuAction(onUndo)}
                    >
                      <span>Undo</span>
                      <span className="ae-dropdown-shortcut">Ctrl+Z</span>
                    </button>
                    <button
                      className="ae-dropdown-item"
                      disabled={!canRedo}
                      onClick={() => runMenuAction(onRedo)}
                    >
                      <span>Redo</span>
                      <span className="ae-dropdown-shortcut">Ctrl+Y</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="ae-menu-trigger">
                <button
                  className={`ae-menu-btn ${openMenu === 'cast' ? 'open' : ''}`}
                  onClick={() => setOpenMenu(openMenu === 'cast' ? null : 'cast')}
                >
                  Insert
                </button>
                {openMenu === 'cast' && (
                  <div className="ae-dropdown">
                    <button
                      className="ae-dropdown-item"
                      onClick={() => runMenuAction(() => onAddLayer('character', { archetype: 'pirate' }))}
                    >
                      <span>Pirate Captain (Straw Hat)</span>
                    </button>
                    <button
                      className="ae-dropdown-item"
                      onClick={() => runMenuAction(() => onAddLayer('character', { archetype: 'samurai' }))}
                    >
                      <span>Rival Swordsman (Katana)</span>
                    </button>
                    <button
                      className="ae-dropdown-item"
                      onClick={() => runMenuAction(() => onAddLayer('character', { archetype: 'ninja' }))}
                    >
                      <span>Shadow Shinobi</span>
                    </button>
                    <button
                      className="ae-dropdown-item"
                      onClick={() => runMenuAction(() => onAddLayer('character', { archetype: 'fighter' }))}
                    >
                      <span>Brawler Hero</span>
                    </button>
                    <div className="ae-dropdown-sep" />
                    <button
                      className="ae-dropdown-item"
                      onClick={() => runMenuAction(() => onAddLayer('animeFx', { fxKind: 'speedLines' }))}
                    >
                      <span>FX: Action Speed Lines</span>
                    </button>
                    <button
                      className="ae-dropdown-item"
                      onClick={() => runMenuAction(() => onAddLayer('animeFx', { fxKind: 'impactFlash' }))}
                    >
                      <span>FX: One Piece B&amp;W Impact Frame</span>
                    </button>
                    <button
                      className="ae-dropdown-item"
                      onClick={() => runMenuAction(() => onAddLayer('animeFx', { fxKind: 'sfxText' }))}
                    >
                      <span>FX: Manga SFX (DON!!)</span>
                    </button>
                    <button
                      className="ae-dropdown-item"
                      onClick={() => runMenuAction(() => onAddLayer('animeFx', { fxKind: 'speechBubble' }))}
                    >
                      <span>FX: Manga Speech Bubble</span>
                    </button>
                    <div className="ae-dropdown-sep" />
                    <button
                      className="ae-dropdown-item"
                      onClick={() => runMenuAction(() => onAddLayer('cel'))}
                    >
                      <span>Cel Ink Drawing Layer</span>
                    </button>
                  </div>
                )}
              </div>

            <div className="ae-menu-trigger">
                <button
                  className={`ae-menu-btn ${openMenu === 'scenes' ? 'open' : ''}`}
                  onClick={() => setOpenMenu(openMenu === 'scenes' ? null : 'scenes')}
                >
                  Anime Scenes
                </button>
                {openMenu === 'scenes' && (
                  <div className="ae-dropdown">
                    <button
                      className="ae-dropdown-item"
                      onClick={() => runMenuAction(() => onLoadTemplate('native-60fps-sakuga'))}
                    >
                      <span>★ Stormy Sunset Ronin (60fps 5-Cut)</span>
                    </button>
                    <button
                      className="ae-dropdown-item"
                      onClick={() => runMenuAction(() => onLoadTemplate('toei-sakuga-slash'))}
                    >
                      <span>Genga Sheet Cut (14-Frame)</span>
                    </button>
                    <div className="ae-dropdown-sep" />
                    <button
                      className="ae-dropdown-item"
                      onClick={() => runMenuAction(() => onLoadTemplate('one-piece-punch'))}
                    >
                      <span>Grand Line Clash (Puppet Demo)</span>
                    </button>
                    <button
                      className="ae-dropdown-item"
                      onClick={() => runMenuAction(() => onLoadTemplate('katana-slash'))}
                    >
                      <span>Samurai Flash Slash</span>
                    </button>
                    <button
                      className="ae-dropdown-item"
                      onClick={() => runMenuAction(() => onLoadTemplate('power-up-aura'))}
                    >
                      <span>Shonen Power-Up Charge</span>
                    </button>
                    <button
                      className="ae-dropdown-item"
                      onClick={() => runMenuAction(() => onLoadTemplate('anime-dialogue'))}
                    >
                      <span>Pirate Deck Dialogue (Lip-Sync)</span>
                    </button>
                    <div className="ae-dropdown-sep" />
                    <button
                      className="ae-dropdown-item"
                      onClick={() => runMenuAction(() => onLoadTemplate('blank'))}
                    >
                      <span>Blank 24fps Anime Stage</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="ae-menu-trigger">
                <button className="ae-menu-btn" onClick={onAiModal}>
                  AI / MCP
                </button>
              </div>
            </>
          )}
        </div>

        {aiMode ? (
          <div className="ae-tool-group" style={{ gap: 6 }}>
            <span style={{ color: '#7a7a7a', fontSize: 11, marginRight: 6 }}>
              {projectName} — <span style={{ color: '#4aa8f5' }}>Anime Prompts Only</span>
            </span>
            <button
              className="ae-status-pill"
              onClick={onAiModal}
              title="Connect Claude, Antigravity, Cursor, or any AI via MCP / REST"
            >
              <span className={`ae-dot ${wsConnected ? 'online' : 'offline'}`} />
              <Plug size={12} />
              <span>{wsConnected ? 'MCP Connected' : 'Bridge Offline'}</span>
            </button>
            <button className="ae-tool-btn primary" onClick={onExportModal} title="Export Animation">
              <Download size={13} />
              <span>Export</span>
            </button>
          </div>
        ) : (
          <div style={{ color: '#8c8c8c', fontSize: 11 }}>
            {projectName} — <span style={{ color: '#5e5e5e' }}>2D Anime Puppet &amp; Cel Workspace</span>
          </div>
        )}
      </div>

      {/* Adobe Animate Tools in Flat AE Dark Toolbar — Hidden in AI Mode */}
      {!aiMode && (
        <div className="ae-toolbar">
          <div className="ae-tool-group">
            <button
              className={`ae-tool-btn ${toolMode === 'select' ? 'active' : ''}`}
              onClick={() => onToolModeChange('select')}
              title="Select & Move Character / FX (V)"
            >
              <MousePointer2 size={14} />
            </button>
            <button
              className={`ae-tool-btn ${toolMode === 'hand' ? 'active' : ''}`}
              onClick={() => onToolModeChange('hand')}
              title="Hand / Pan Stage (H)"
            >
              <Hand size={14} />
            </button>
            <button
              className={`ae-tool-btn ${toolMode === 'rotate' ? 'active' : ''}`}
              onClick={() => onToolModeChange('rotate')}
              title="Rotate Layer (W)"
            >
              <RotateCw size={14} />
            </button>
            <button
              className={`ae-tool-btn ${toolMode === 'brush' ? 'active' : ''}`}
              onClick={() => onToolModeChange('brush')}
              title="Cel Ink Brush — Optional frame-by-frame smear drawing (B)"
            >
              <Brush size={14} />
              <span>Ink</span>
            </button>

            <div className="ae-tool-sep" />

            {/* One-Click Anime Cast & Sakuga VFX (No Drawing Needed!) */}
            <button
              className="ae-tool-btn"
              onClick={() => onAddLayer('character', { archetype: 'pirate' })}
              title="Add Pirate Captain Character"
            >
              <UserPlus size={13} />
              <span>Pirate</span>
            </button>
            <button
              className="ae-tool-btn"
              onClick={() => onAddLayer('character', { archetype: 'samurai' })}
              title="Add Swordsman Character"
            >
              <Swords size={13} />
              <span>Samurai</span>
            </button>
            <button
              className="ae-tool-btn"
              onClick={() => onAddLayer('animeFx', { fxKind: 'impactFlash' })}
              title="Add One Piece B&W Impact Frame"
            >
              <Zap size={13} />
              <span>Impact</span>
            </button>
            <button
              className="ae-tool-btn"
              onClick={() => onAddLayer('animeFx', { fxKind: 'auraFlames' })}
              title="Add Power-Up Aura"
            >
              <Flame size={13} />
              <span>Aura</span>
            </button>
            <button
              className="ae-tool-btn"
              onClick={() => onAddLayer('animeFx', { fxKind: 'sfxText' })}
              title="Add Manga SFX (DON!!)"
            >
              <Type size={13} />
              <span>DON!!</span>
            </button>
            <button
              className="ae-tool-btn"
              onClick={() => onAddLayer('animeFx', { fxKind: 'speechBubble' })}
              title="Add Speech Bubble"
            >
              <MessageSquare size={13} />
            </button>

            <div className="ae-tool-sep" />

            <button
              className={`ae-tool-btn ${onionSkin ? 'active' : ''}`}
              onClick={onToggleOnionSkin}
              title="Toggle Adobe Animate Onion Skinning (ghost previous/next frames)"
            >
              <Layers size={13} />
              <span>Onion Skin</span>
            </button>

            <button
              className="ae-tool-btn"
              onClick={onUndo}
              disabled={!canUndo}
              style={{ opacity: canUndo ? 1 : 0.35 }}
              title="Undo (Ctrl+Z)"
            >
              <Undo2 size={14} />
            </button>
            <button
              className="ae-tool-btn"
              onClick={onRedo}
              disabled={!canRedo}
              style={{ opacity: canRedo ? 1 : 0.35 }}
              title="Redo (Ctrl+Y)"
            >
              <Redo2 size={14} />
            </button>

            <div className="ae-tool-sep" />

            <button
              className={`ae-tool-btn ${showSafeGuides ? 'active' : ''}`}
              onClick={onToggleSafeGuides}
              title="Toggle Safe Frame"
            >
              <View size={13} />
            </button>
            <button
              className={`ae-tool-btn ${showGrid ? 'active' : ''}`}
              onClick={onToggleGrid}
              title="Toggle Grid"
            >
              <Grid3X3 size={13} />
            </button>
            <button
              className={`ae-tool-btn ${showCheckerboard ? 'active' : ''}`}
              onClick={onToggleCheckerboard}
              title="Toggle Transparency Grid"
            >
              Alpha
            </button>
          </div>

          <div className="ae-tool-group" style={{ gap: 6 }}>
            <button
              className="ae-status-pill"
              onClick={onAiModal}
              title="Connect Claude, Antigravity, Cursor, or any AI via MCP / REST"
            >
              <span className={`ae-dot ${wsConnected ? 'online' : 'offline'}`} />
              <Plug size={12} />
              <span>{wsConnected ? 'AI Bridge (29 MCP Tools)' : 'Bridge Offline'}</span>
            </button>

            <button className="ae-tool-btn primary" onClick={onExportModal} title="Export Anime Video">
              <Sparkles size={13} />
              <span>Export</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
