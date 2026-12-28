export type LayerType =
  | 'sakugaCut'
  | 'celSequence'
  | 'video'
  | 'image'
  | 'cel'
  | 'animeFx'
  | 'character'
  | 'backdrop'
  | 'text'
  | 'rect'
  | 'ellipse'
  | 'polygon'
  | 'star'
  | 'line'
  | 'path'
  | 'null';

export type EasingValue = string | [number, number, number, number];

export interface Keyframe {
  id: string;
  time: number;
  value: number | string;
  easing: EasingValue;
}

export interface CelStroke {
  color: string;
  width: number;
  points: { x: number; y: number }[];
}

export interface LayerProps {
  x: number;
  y: number;
  anchorX: number;
  anchorY: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  opacity: number;
  fill: string;
  stroke: string;
  strokeWidth: number;
  strokeCap: 'butt' | 'round' | 'square';
  strokeJoin: 'miter' | 'round' | 'bevel';
  width: number;
  height: number;
  cornerRadius: number;
  points: number;
  innerRadius: number;
  x2: number;
  y2: number;
  d: string;
  trimStart: number;
  trimEnd: number;
  trimOffset: number;
  text: string;
  fontSize: number;
  fontFamily: string;
  fontWeight: string;
  textAlign: 'left' | 'center' | 'right';
  letterSpacing: number;
  lineHeight: number;
  textReveal: number;
  [key: string]: number | string;
}

export interface XSheetEntry {
  celIndex: number;
  hold: number;
  label?: string;
}

export interface CelImageFrame {
  src: string;
  label?: string;
}

export interface GengaSheetDef {
  src: string;
  cols: number;
  rows: number;
}

export interface Layer {
  id: string;
  name: string;
  type: LayerType;
  labelColor: string;
  visible: boolean;
  solo: boolean;
  locked: boolean;
  parentId: string | null;
  inTime: number;
  outTime: number;
  props: LayerProps;
  keyframes: Record<string, Keyframe[]>;
  celFrames?: Record<string, CelStroke[]>;
  sheets?: GengaSheetDef[];
  celImages?: CelImageFrame[];
  xsheet?: XSheetEntry[];
}

export interface Composition {
  name: string;
  width: number;
  height: number;
  fps: number;
  duration: number;
  backgroundColor: string;
}

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
  rotation: number;
  shake: number;
  keyframes: Record<string, Keyframe[]>;
}

export interface Project {
  version: string;
  name: string;
  composition: Composition;
  camera?: CameraState;
  layers: Layer[];
}

export interface PlaybackState {
  time: number;
  playing: boolean;
  loop: boolean;
}

export interface AiLogEntry {
  id: string;
  timestamp: string;
  source: string;
  op: string;
  message: string;
}

export interface ServerInfo {
  port: number;
  apiUrl: string;
  wsUrl: string;
  mcpServerPath: string;
  projectDir: string;
  rootDir: string;
}

export type ToolMode = 'select' | 'hand' | 'rotate' | 'anchor' | 'brush';

export interface SelectedKeyframeRef {
  layerId: string;
  prop: string;
  keyframeId: string;
}

export type PromptMode = 'instant' | 'llm' | 'mcp';

export interface PromptEntry {
  id: string;
  timestamp: string;
  prompt: string;
  mode: PromptMode;
  status: 'pending' | 'done' | 'error';
  reply: string;
  operationsCount: number;
}

export interface LlmConfig {
  provider: 'anthropic' | 'gemini' | 'openai' | 'custom';
  model: string;
  apiKey: string;
  baseUrl: string;
}
