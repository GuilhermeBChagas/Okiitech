'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { DEFAULT_MATERIALS, getBoxModelBySlug, getMaterialByCode } from '@/config/app';
import type { BoxModelSlug } from '@/lib/cad/types';
import { downloadCadDxf, fetchCadPreview, logoutAdminDevSession } from '../services/cad-lab-api';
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
};

/**
 * Hook de estado e sincronização da bancada técnica `/admin/cad-lab`.
 */
export function useCadLab(initialAuthorized: boolean) {
  const [isAuthorized, setIsAuthorized] = useState(initialAuthorized);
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

  const handleLogout = async () => {
    await logoutAdminDevSession();
    setIsAuthorized(false);
    setPreview(null);
  };

  return {
    isAuthorized,
    setIsAuthorized,
    form,
    setForm,
    preview,
    isLoadingPreview,
    isExporting,
    errorMsg,
    handleModelChange,
    handleMaterialChange,
    handleExportDxf,
    handleLogout,
  };
}
