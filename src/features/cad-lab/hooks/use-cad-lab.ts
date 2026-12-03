'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { DEFAULT_MATERIALS, getBoxModelBySlug, getMaterialByCode } from '@/config/app';
import { vectorizeImageElement } from '@/features/studio/lib/raster-vectorizer';
import { parseSvgToNormalizedPaths } from '@/lib/cad/svg-parser';
import type { BoxModelSlug } from '@/lib/cad/types';
import { downloadCadDxf, fetchCadPreview } from '../services/cad-lab-api';
import type { CadLabFormState, CadLabPreviewResponse } from '../types';

const INITIAL_STATE: CadLabFormState = {
  modelSlug: 'tampa-articulada',
  materialCode: 'kraft',
  widthCm: 12,
  depthCm: 9,
  heightCm: 6,
  lidStyle: 'flat',
  qty: 25,
  kerfMm: 0.15,
  creaseMode: 'continuous',
  creaseDashMm: 3,
  creaseGapMm: 2,
  text: 'CAFÉ ARTESANAL\nEdição Especial',
  fontId: 'montserrat',
  face: 'top',
  sizePercent: 85,
  posXPercent: 50,
  posYPercent: 50,
  rotationDeg: 0,
  logo: null,
};

/**
 * Hook de estado e sincronização da bancada técnica `/admin/cad-lab`.
 */
export function useCadLab(initialAuthorized = true) {
  const [isAuthorized] = useState(initialAuthorized);
  const [form, setForm] = useState<CadLabFormState>(INITIAL_STATE);
  const [preview, setPreview] = useState<CadLabPreviewResponse | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadPreview = useCallback(async (currentForm: CadLabFormState) => {
    setIsLoadingPreview(true);
    setErrorMsg(null);
    try {
      const data = await fetchCadPreview(currentForm);
      setPreview(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao atualizar prévia CAD.';
      setErrorMsg(msg);
    } finally {
      setIsLoadingPreview(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthorized) return;
    const timer = setTimeout(() => {
      void loadPreview(form);
    }, 180);
    return () => clearTimeout(timer);
  }, [form, isAuthorized, loadPreview]);

  const handleModelChange = (modelSlug: BoxModelSlug) => {
    const model = getBoxModelBySlug(modelSlug);
    const compatibleMat =
      DEFAULT_MATERIALS.find(
        (m) => m.code === form.materialCode && model.supportedCadTypes.includes(m.cadType),
      ) ?? getMaterialByCode(model.defaultMaterialCode)!;

    setForm((prev) => ({
      ...prev,
      modelSlug,
      materialCode: compatibleMat.code,
      widthCm: model.defaultDimensionsCm.width,
      depthCm: model.defaultDimensionsCm.depth,
      heightCm: model.defaultDimensionsCm.height,
      kerfMm: compatibleMat.kerfMm,
      creaseMode: compatibleMat.creaseMode,
      creaseDashMm: compatibleMat.creaseDashMm,
      creaseGapMm: compatibleMat.creaseGapMm,
      qty: Math.max(compatibleMat.minQty, prev.qty),
    }));
  };

  const handleMaterialChange = (materialCode: string) => {
    const mat = getMaterialByCode(materialCode);
    if (!mat) return;
    setForm((prev) => {
      const currentModel = getBoxModelBySlug(prev.modelSlug);
      const nextModelSlug = currentModel.supportedCadTypes.includes(mat.cadType)
        ? prev.modelSlug
        : mat.cadType === 'finger_joint'
          ? 'rigida-mdf'
          : 'tampa-articulada';
      return {
        ...prev,
        modelSlug: nextModelSlug,
        materialCode: mat.code,
        kerfMm: mat.kerfMm,
        creaseMode: mat.creaseMode,
        creaseDashMm: mat.creaseDashMm,
        creaseGapMm: mat.creaseGapMm,
      };
    });
  };

  const handleExportDxf = async () => {
    setIsExporting(true);
    try {
      const fileName = await downloadCadDxf(form);
      toast.success(`DXF R12 exportado: ${fileName}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha ao exportar DXF.';
      toast.error(msg);
    } finally {
      setIsExporting(false);
    }
  };

  const handleUploadLogo = (file: File) => {
    const isSvg = file.name.toLowerCase().endsWith('.svg') || file.type === 'image/svg+xml';
    if (isSvg) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const parsed = parseSvgToNormalizedPaths(String(ev.target?.result ?? ''));
        setForm((p) => ({
          ...p,
          logo: {
            fileName: file.name,
            paths: parsed.paths,
            aspect: parsed.aspect,
            segCount: parsed.segCount,
            face: p.logo?.face ?? 'front',
            sizePercent: p.logo?.sizePercent ?? 55,
            posXPercent: 50,
            posYPercent: 50,
            rotationDeg: 0,
          },
        }));
      };
      reader.readAsText(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const vec = vectorizeImageElement(img, {
          mode: 'smart',
          threshold: 160,
          smoothEps: 1.2,
          invert: false,
        });
        setForm((p) => ({
          ...p,
          logo: {
            fileName: file.name,
            paths: vec.paths,
            aspect: vec.aspect,
            segCount: vec.segCount,
            face: p.logo?.face ?? 'front',
            sizePercent: p.logo?.sizePercent ?? 55,
            posXPercent: 50,
            posYPercent: 50,
            rotationDeg: 0,
          },
        }));
      };
      img.src = String(ev.target?.result ?? '');
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = () => {
    setForm((p) => ({ ...p, logo: null }));
  };

  return {
    isAuthorized,
    form,
    setForm,
    preview,
    isLoadingPreview,
    isExporting,
    errorMsg,
    handleModelChange,
    handleMaterialChange,
    handleExportDxf,
    handleUploadLogo,
    handleRemoveLogo,
  };
}
