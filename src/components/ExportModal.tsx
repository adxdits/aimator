import React, { useState } from 'react';
import { Download, Film, FileCode, FileJson, Image, X } from 'lucide-react';
import { renderProjectToSvg } from '../../shared/svgRenderer.js';
import { captureProjectToPng, renderComposition } from '../renderer/canvasRenderer';
import type { Project } from '../types';

interface ExportModalProps {
  project: Project;
  currentTime: number;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  project,
  currentTime,
  onClose,
}) => {
  const [rendering, setRendering] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');

  const safeName = (project.name || 'aimator_export').replace(/[^a-zA-Z0-9_-]/g, '_');

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    triggerDownload(blob, `${safeName}.aimator.json`);
    setStatus('Exported project JSON.');
  };

  const exportPng = () => {
    const { dataUrl } = captureProjectToPng(project, {
      time: currentTime,
      width: project.composition.width,
      height: project.composition.height,
    });
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${safeName}_t${currentTime.toFixed(2)}s.png`;
    a.click();
    setStatus(`Exported PNG frame at ${currentTime.toFixed(2)}s.`);
  };

  const exportSvg = () => {
    const svg = renderProjectToSvg(project, currentTime);
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    triggerDownload(blob, `${safeName}_t${currentTime.toFixed(2)}s.svg`);
    setStatus(`Exported lossless SVG frame at ${currentTime.toFixed(2)}s.`);
  };

  const exportWebm = async () => {
    if (rendering) return;
    if (typeof MediaRecorder === 'undefined') {
      setStatus('MediaRecorder is not supported in this browser.');
      return;
    }
    setRendering(true);
    setProgress(0);
    setStatus('Rendering animation to WebM video...');

    try {
      const comp = project.composition;
      const canvas = document.createElement('canvas');
      canvas.width = comp.width;
      canvas.height = comp.height;
      const ctx = canvas.getContext('2d')!;

      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const stream = canvas.captureStream(comp.fps);
      const recorder = new MediaRecorder(stream, {
        mimeType: mime,
        videoBitsPerSecond: 8_000_000,
      });

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      const done = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
      });

      recorder.start();
      const totalFrames = Math.max(1, Math.ceil(comp.duration * comp.fps));
      const frameMs = 1000 / comp.fps;

      for (let f = 0; f <= totalFrames; f++) {
        const t = Math.min(comp.duration, f / comp.fps);
        renderComposition(ctx, project, t, { showOverlays: false });
        setProgress(Math.round((f / totalFrames) * 100));
        await new Promise((r) => setTimeout(r, frameMs));
      }

      recorder.stop();
      const videoBlob = await done;
      triggerDownload(videoBlob, `${safeName}.webm`);
      setStatus(`Exported ${comp.width}x${comp.height} WebM video (${comp.duration}s @ ${comp.fps}fps).`);
    } catch (err) {
      setStatus(`Export failed: ${(err as Error).message}`);
    } finally {
      setRendering(false);
    }
  };

  return (
    <div className="ae-modal-backdrop" onMouseDown={onClose}>
      <div className="ae-modal" style={{ width: 520 }} onMouseDown={(e) => e.stopPropagation()}>
        <div className="ae-modal-header">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Download size={13} color="#4aa8f5" />
            Render Queue / Export
          </span>
          <button className="ae-icon-btn" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="ae-modal-body">
          <div style={{ color: '#a0a0a0' }}>
            Composition: <strong style={{ color: '#f0f0f0' }}>{project.composition.name}</strong> (
            {project.composition.width}×{project.composition.height}, {project.composition.fps} fps,{' '}
            {project.composition.duration}s)
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <button
              className="ae-btn primary"
              style={{ height: 32, justifyContent: 'space-between', padding: '0 12px' }}
              onClick={exportWebm}
              disabled={rendering}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Film size={14} />
                <span>{rendering ? `Rendering WebM... ${progress}%` : 'Render Full Video (.webm)'}</span>
              </span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10 }}>VP9 / 8Mbps</span>
            </button>

            <button
              className="ae-btn"
              style={{ height: 30, justifyContent: 'space-between', padding: '0 12px' }}
              onClick={exportPng}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Image size={14} />
                <span>Export Current Frame (.png)</span>
              </span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10 }}>
                t = {currentTime.toFixed(2)}s
              </span>
            </button>

            <button
              className="ae-btn"
              style={{ height: 30, justifyContent: 'space-between', padding: '0 12px' }}
              onClick={exportSvg}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <FileCode size={14} />
                <span>Export Current Frame Vector (.svg)</span>
              </span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10 }}>Lossless</span>
            </button>

            <button
              className="ae-btn"
              style={{ height: 30, justifyContent: 'space-between', padding: '0 12px' }}
              onClick={exportJson}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <FileJson size={14} />
                <span>Save Aimator Project (.aimator.json)</span>
              </span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10 }}>AI-Readable</span>
            </button>
          </div>

          {rendering && (
            <div style={{ height: 6, background: '#121212', border: '1px solid #333' }}>
              <div style={{ width: `${progress}%`, height: '100%', background: '#2d8ceb' }} />
            </div>
          )}

          {status && (
            <div
              style={{
                padding: '6px 8px',
                background: '#161616',
                border: '1px solid #303030',
                color: '#9ad4ff',
                fontSize: 11,
              }}
            >
              {status}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
