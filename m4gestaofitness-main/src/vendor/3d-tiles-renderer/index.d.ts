// Tipos mínimos do que o M4 usa de 3d-tiles-renderer 0.3.46 (ver index.js).
import type * as THREE from "three";

export class TilesRenderer {
  constructor(url?: string);
  group: THREE.Group;
  errorTarget: number;
  stats: { parsing: number; downloading: number; failed: number };
  setCamera(camera: THREE.Camera): boolean;
  setResolutionFromRenderer(camera: THREE.Camera, renderer: THREE.WebGLRenderer): boolean;
  setResolution(camera: THREE.Camera, x: number, y: number): boolean;
  setLatLonToYUp(lat: number, lon: number): void;
  update(): void;
  dispose(): void;
  registerPlugin(plugin: unknown): void;
  getAttributions(target?: { type: string; value: unknown }[]): { type: string; value: unknown }[];
  addEventListener(type: string, listener: (e: { scene?: THREE.Object3D; [k: string]: unknown }) => void): void;
}

export class GoogleCloudAuthPlugin {
  constructor(opts: { apiToken: string; autoRefreshToken?: boolean; logoUrl?: string | null; useRecommendedSettings?: boolean });
}
