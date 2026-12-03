'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { MaterialSpec } from '@/lib/cad/types';
import {
  createFaceCanvasBundle,
  type FaceCanvasBundle,
  paintFaceLayers,
} from '../lib/face-texture';
import type { CameraFocusKey, StudioState } from '../types';

export interface BoxViewer3DHandle {
  captureThumbnail: () => string | null;
}

export interface BoxViewer3DProps {
  studio: StudioState;
  material: MaterialSpec;
  activeCamera: CameraFocusKey;
  isScaleRefVisible?: boolean;
}

function getCameraCoordinates(
  focus: CameraFocusKey,
  wMm: number,
  dMm: number,
  hMm: number,
): readonly [number, number, number] {
  const diag = Math.hypot(wMm, dMm, hMm);
  const dist = Math.max(210, diag * 1.65);
  const map: Record<CameraFocusKey, readonly [number, number, number]> = {
    iso: [dist * 0.68, dist * 0.54, dist * 0.82],
    top: [0, dist, 14],
    front: [0, 12, dist],
    back: [0, 12, -dist],
    right: [dist, 12, 0],
    left: [-dist, 12, 0],
  };
  return map[focus];
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.08,
      size / 2,
      size / 2,
      size * 0.48,
    );
    grad.addColorStop(0, 'rgba(28, 25, 23, 0.24)');
    grad.addColorStop(0.55, 'rgba(28, 25, 23, 0.09)');
    grad.addColorStop(1, 'rgba(28, 25, 23, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createMaterialBumpTexture(isWood: boolean): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    let seed = isWood ? 419 : 137;
    const nextRand = () => {
      seed = (1664525 * seed + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const count = isWood ? 520 : 380;
    for (let i = 0; i < count; i++) {
      const shade = nextRand() > 0.5 ? 148 : 108;
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(nextRand() * size, nextRand() * size, nextRand() * 26 + 4, isWood ? 1.5 : 1.1);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function disposeObjectGroup(scene: THREE.Scene, obj: THREE.Object3D | null) {
  if (!obj) return;
  scene.remove(obj);
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
      child.geometry.dispose();
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshBasicMaterial) {
          m.map?.dispose();
        }
        m.dispose();
      }
    }
  });
}

function buildFaceSignature(faceKey: string, studio: StudioState): string {
  if (faceKey === 'bottom') return 'bottom';
  const selectedLayer = studio.layers.find((l) => l.id === studio.selectedLayerId);
  const showZone =
    studio.showSafeZone &&
    (studio.layers.some((l) => l.face === faceKey) || selectedLayer?.face === faceKey);
  const faceLayers = studio.layers.filter((l) => l.face === faceKey);
  return JSON.stringify({ showZone, layers: faceLayers });
}

export const BoxViewer3D = forwardRef<BoxViewer3DHandle, BoxViewer3DProps>(
  ({ studio, material, activeCamera, isScaleRefVisible = false }, ref) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const controlsRef = useRef<OrbitControls | null>(null);
    const meshRef = useRef<THREE.Mesh | null>(null);
    const shadowPlaneRef = useRef<THREE.Mesh | null>(null);
    const scaleRefGroupRef = useRef<THREE.Group | null>(null);
    const bumpCacheRef = useRef<{
      fold: THREE.CanvasTexture | null;
      wood: THREE.CanvasTexture | null;
    }>({
      fold: null,
      wood: null,
    });
    const studioRef = useRef(studio);
    studioRef.current = studio;
    const materialRef = useRef(material);
    materialRef.current = material;
    const faceBundlesRef = useRef<FaceCanvasBundle[]>([]);
    const faceSignaturesRef = useRef<Record<string, string>>({});

    useImperativeHandle(ref, () => ({
      captureThumbnail: () => {
        const renderer = rendererRef.current;
        const scene = sceneRef.current;
        const camera = cameraRef.current;
        if (!renderer || !scene || !camera) return null;
        renderer.render(scene, camera);
        return renderer.domElement.toDataURL('image/png');
      },
    }));

    // Inicializa cena Three.js uma única vez no cliente
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(36, 1, 1, 3000);
      camera.position.set(175, 135, 205);

      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      container.appendChild(renderer.domElement);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.minDistance = 90;
      controls.maxDistance = 900;

      // Iluminação de estúdio em 3 pontos (key + hemisphere + rim)
      scene.add(new THREE.AmbientLight(0xffffff, 0.72));
      scene.add(new THREE.HemisphereLight(0xfffaf5, 0xd6c7b2, 0.35));

      const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.05);
      keyLight.position.set(160, 260, 190);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0xfef3c7, 0.35);
      rimLight.position.set(-150, 90, -180);
      scene.add(rimLight);

      sceneRef.current = scene;
      cameraRef.current = camera;
      rendererRef.current = renderer;
      controlsRef.current = controls;

      const updateSize = () => {
        const rect = container.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          camera.aspect = rect.width / rect.height;
          camera.updateProjectionMatrix();
          renderer.setSize(rect.width, rect.height);
        }
      };

      updateSize();
      const observer = new ResizeObserver(updateSize);
      observer.observe(container);

      let frameId = 0;
      const animate = () => {
        frameId = requestAnimationFrame(animate);
        controls.update();
        renderer.render(scene, camera);
      };
      animate();

      // Garante repintura quando as fontes .TTF terminarem de carregar pela primeira vez
      void document.fonts.ready.then(() => {
        for (const bundle of faceBundlesRef.current) {
          if (bundle.faceKey !== 'bottom') {
            paintFaceLayers(bundle, materialRef.current, studioRef.current);
          }
        }
      });

      return () => {
        cancelAnimationFrame(frameId);
        observer.disconnect();
        disposeObjectGroup(scene, meshRef.current);
        meshRef.current = null;
        faceBundlesRef.current = [];
        faceSignaturesRef.current = {};
        disposeObjectGroup(scene, shadowPlaneRef.current);
        shadowPlaneRef.current = null;
        disposeObjectGroup(scene, scaleRefGroupRef.current);
        scaleRefGroupRef.current = null;
        bumpCacheRef.current.fold?.dispose();
        bumpCacheRef.current.wood?.dispose();
        bumpCacheRef.current = { fold: null, wood: null };
        controls.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    }, []);

    // Effect 1: Reconstrói geometria e fundos apenas quando dimensões, material ou escala mudam
    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene) return;

      disposeObjectGroup(scene, meshRef.current);
      meshRef.current = null;
      faceBundlesRef.current = [];
      faceSignaturesRef.current = {};
      disposeObjectGroup(scene, shadowPlaneRef.current);
      shadowPlaneRef.current = null;
      disposeObjectGroup(scene, scaleRefGroupRef.current);
      scaleRefGroupRef.current = null;

      const wMm = studio.widthCm * 10;
      const dMm = studio.depthCm * 10;
      const hMm = studio.heightCm * 10;

      const isWood = material.cadType === 'finger_joint';
      const bumpKey = isWood ? 'wood' : 'fold';
      if (!bumpCacheRef.current[bumpKey]) {
        bumpCacheRef.current[bumpKey] = createMaterialBumpTexture(isWood);
      }
      const bumpMap = bumpCacheRef.current[bumpKey];

      // Ordem de faces BoxGeometry: +X (right), -X (left), +Y (top), -Y (bottom), +Z (front), -Z (back)
      const faceSpecs = [
        { faceKey: 'right' as const, w: dMm, h: hMm },
        { faceKey: 'left' as const, w: dMm, h: hMm },
        { faceKey: 'top' as const, w: wMm, h: dMm },
        { faceKey: 'bottom' as const, w: wMm, h: dMm },
        { faceKey: 'front' as const, w: wMm, h: hMm },
        { faceKey: 'back' as const, w: wMm, h: hMm },
      ];

      const maxAnisotropy = rendererRef.current?.capabilities.getMaxAnisotropy() ?? 8;
      const bundles = faceSpecs.map((spec) =>
        createFaceCanvasBundle({
          faceKey: spec.faceKey,
          faceWidthMm: spec.w,
          faceHeightMm: spec.h,
          material,
          maxAnisotropy,
        }),
      );

      for (const bundle of bundles) {
        paintFaceLayers(bundle, material, studioRef.current);
        faceSignaturesRef.current[bundle.faceKey] = buildFaceSignature(
          bundle.faceKey,
          studioRef.current,
        );
      }
      faceBundlesRef.current = bundles;

      const materials = bundles.map(
        (bundle) =>
          new THREE.MeshStandardMaterial({
            map: bundle.texture,
            bumpMap,
            bumpScale: isWood ? 0.45 : 0.28,
            roughness: isWood ? 0.78 : 0.88,
          }),
      );

      const geometry = new THREE.BoxGeometry(wMm, hMm, dMm);
      const mesh = new THREE.Mesh(geometry, materials);
      scene.add(mesh);
      meshRef.current = mesh;

      // Sombra suave de contato no chão
      const shadowGeo = new THREE.PlaneGeometry(wMm * 1.45, dMm * 1.45);
      const shadowMat = new THREE.MeshBasicMaterial({
        map: createContactShadowTexture(),
        transparent: true,
        depthWrite: false,
      });
      const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
      shadowMesh.rotation.x = -Math.PI / 2;
      shadowMesh.position.y = -hMm / 2 - 0.8;
      scene.add(shadowMesh);
      shadowPlaneRef.current = shadowMesh;

      // Silhueta opcional de smartphone (7,5 x 15 cm) para noção real de escala
      if (isScaleRefVisible) {
        const phoneGroup = new THREE.Group();
        const phoneGeo = new THREE.BoxGeometry(75, 150, 8);
        const phoneMat = new THREE.MeshStandardMaterial({
          color: 0x1c1917,
          transparent: true,
          opacity: 0.18,
          roughness: 0.4,
        });
        const phoneMesh = new THREE.Mesh(phoneGeo, phoneMat);
        const edgeGeo = new THREE.EdgesGeometry(phoneGeo);
        const edgeMat = new THREE.LineBasicMaterial({
          color: 0x1c1917,
          transparent: true,
          opacity: 0.45,
        });
        const phoneEdges = new THREE.LineSegments(edgeGeo, edgeMat);
        phoneGroup.add(phoneMesh);
        phoneGroup.add(phoneEdges);
        phoneGroup.position.set(wMm / 2 + 54, -hMm / 2 + 75, 0);
        scene.add(phoneGroup);
        scaleRefGroupRef.current = phoneGroup;
      }
    }, [studio.widthCm, studio.depthCm, studio.heightCm, material, isScaleRefVisible]);

    // Effect 2: Repinta apenas a(s) face(s) modificada(s) durante arraste ou edição de texto/logo
    useEffect(() => {
      for (const bundle of faceBundlesRef.current) {
        if (bundle.faceKey === 'bottom') continue;
        const nextSig = buildFaceSignature(bundle.faceKey, studio);
        if (faceSignaturesRef.current[bundle.faceKey] !== nextSig) {
          faceSignaturesRef.current[bundle.faceKey] = nextSig;
          paintFaceLayers(bundle, material, studio);
        }
      }
    }, [studio, material]);

    // Move câmera nos atalhos rápidos
    useEffect(() => {
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (!camera || !controls) return;

      const [x, y, z] = getCameraCoordinates(
        activeCamera,
        studio.widthCm * 10,
        studio.depthCm * 10,
        studio.heightCm * 10,
      );
      camera.position.set(x, y, z);
      controls.target.set(0, 0, 0);
      controls.update();
    }, [activeCamera, studio.widthCm, studio.depthCm, studio.heightCm]);

    return (
      <div
        ref={containerRef}
        role="img"
        className="h-full w-full touch-none"
        aria-label="Visualizador 3D interativo da embalagem"
      />
    );
  },
);
BoxViewer3D.displayName = 'BoxViewer3D';
