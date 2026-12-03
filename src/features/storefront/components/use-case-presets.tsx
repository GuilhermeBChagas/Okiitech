import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { BOX_USE_CASE_PRESETS, getBoxModelBySlug } from '@/config/app';

export function UseCasePresets() {
  return (
    <section className="mt-12">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-ink">
            Comece por um tamanho pronto
          </h2>
          <p className="mt-1 text-sm text-muted">
            Medidas mais pedidas já ajustadas — você pode alterar qualquer centímetro no Estúdio.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {BOX_USE_CASE_PRESETS.map((preset) => {
          const model = getBoxModelBySlug(preset.modelSlug);
          return (
            <Link
              key={preset.id}
              href={`/estudio/${preset.modelSlug}?w=${preset.widthCm}&d=${preset.depthCm}&h=${preset.heightCm}&mat=${preset.materialCode}`}
              className="group flex flex-col justify-between rounded-2xl border border-border bg-surface p-4 transition-[border-color,box-shadow,transform] duration-150 hover:border-kraft hover:shadow-sm active:scale-[0.98]"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-kraft">
                    {preset.widthCm}×{preset.depthCm}×{preset.heightCm} cm
                  </span>
                  <ArrowUpRight className="size-4 text-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink" />
                </div>
                <h3 className="mt-1.5 text-sm font-extrabold text-ink">{preset.label}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">{preset.useCase}</p>
              </div>
              <div className="mt-3 border-t border-border pt-2 text-[11px] font-bold text-ink">
                {model.name.replace('Caixa ', '')}
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
UseCasePresets.displayName = 'UseCasePresets';
