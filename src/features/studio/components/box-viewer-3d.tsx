'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { MaterialSpec } from '@/lib/cad/types';
import { createFaceCanvasTexture } from '../lib/face-texture';
import type { CameraFocusKey, StudioState } from '../types';

export interface BoxViewer3DHandle {
  captureThumbnail: () => string | null;
}

export interface BoxViewer3DProps {
  studio: StudioState;
  material: MaterialSpec;
  activeCamera: CameraFocusKey;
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

export const BoxViewer3D = forwardRef<BoxViewer3DHandle, BoxViewer3DProps>(
  ({ studio, material, activeCamera }, ref) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const controlsRef = useRef<OrbitControls | null>(null);
    const meshRef = useRef<THREE.Mesh | null>(null);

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

      scene.add(new THREE.AmbientLight(0xffffff, 0.88));
      const keyLight = new THREE.DirectionalLight(0xfff7ed, 0.92);
      keyLight.position.set(160, 260, 190);
      scene.add(keyLight);

      const fillLight = new THREE.DirectionalLight(0xffffff, 0.3);
      fillLight.position.set(-140, -80, -160);
      scene.add(fillLight);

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

      return () => {
        cancelAnimationFrame(frameId);
        observer.disconnect();
        if (meshRef.current) {
          const mats = Array.isArray(meshRef.current.material)
            ? meshRef.current.material
            : [meshRef.current.material];
          for (const m of mats) {
            if (m instanceof THREE.MeshStandardMaterial) {
              m.map?.dispose();
            }
            m.dispose();
          }
          meshRef.current.geometry.dispose();
          meshRef.current = null;
        }
        controls.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    }, []);

    // Atualiza geometria e texturas em proporção física real (e libera recursos anteriores)
    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene) return;

      let cancelled = false;
      const rebuild = () => {
        if (cancelled) return;

        if (meshRef.current) {
          scene.remove(meshRef.current);
          const oldMats = Array.isArray(meshRef.current.material)
            ? meshRef.current.material
            : [meshRef.current.material];
          for (const m of oldMats) {
            if (m instanceof THREE.MeshStandardMaterial) {
              m.map?.dispose();
            }
            m.dispose();
          }
          meshRef.current.geometry.dispose();
          meshRef.current = null;
        }

        const wMm = studio.widthCm * 10;
        const dMm = studio.depthCm * 10;
        const hMm = studio.heightCm * 10;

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
        const materials = faceSpecs.map(
          (spec) =>
            new THREE.MeshStandardMaterial({
              map: createFaceCanvasTexture({
                faceKey: spec.faceKey,
                faceWidthMm: spec.w,
                faceHeightMm: spec.h,
                material,
                studio,
                maxAnisotropy,
              }),
              roughness: 0.85,
            }),
        );

        const geometry = new THREE.BoxGeometry(wMm, hMm, dMm);
        const mesh = new THREE.Mesh(geometry, materials);
        scene.add(mesh);
        meshRef.current = mesh;
      };

      void document.fonts.ready.then(rebuild);
      return () => {
        cancelled = true;
      };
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
