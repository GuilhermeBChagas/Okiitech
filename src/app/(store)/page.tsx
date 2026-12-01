import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { BOX_MODELS } from '@/config/app';

export default function StoreHomePage() {
  return (
    <div className="min-h-dvh bg-bg text-ink">
      <header className="sticky top-0 z-40 border-b border-border bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5">
          <div className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight">
            <span className="grid size-8 place-items-center rounded-lg bg-ink text-sm text-white">
              ▣
            </span>
            <span>CaixaLab</span>
          </div>
          <Badge variant="kraft">Fase 1 • Motor CAD & SmartCarve Ativo</Badge>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-10">
        <section className="grid gap-8 rounded-3xl border border-border bg-surface p-7 sm:p-11 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <div>
            <Badge variant="kraft">✨ Corte & Gravação a Laser Sob Medida</Badge>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Embalagens personalizadas com a sua mensagem — no tamanho exato.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-muted">
              Escolha entre{' '}
              <strong>Papel Kraft 300g, Papelão Micro-ondulado ou MDF (3mm/6mm)</strong>, defina as
              medidas em centímetros e personalize com gravação a laser em linhas finas.
            </p>
            <p className="mt-5 inline-flex items-center rounded-xl bg-kraft-soft px-4 py-2.5 text-sm font-bold text-kraft-deep">
              Estúdio 3D interativo e carrinho em construção na Fase 2.
            </p>
          </div>
          <div className="flex min-h-60 flex-col items-center justify-center rounded-2xl bg-kraft-soft p-6 text-center">
            <div className="text-4xl">📦</div>
            <p className="mt-3 text-sm font-bold text-kraft-deep">
              Enviadas desmontadas (flat-pack) • Frete econômico para todo o Brasil
            </p>
          </div>
        </section>

        <section className="mt-10">
          <h2 className="text-2xl font-extrabold tracking-tight">Modelos do Catálogo MVP</h2>
          <p className="mt-1 text-sm text-muted">
            Medidas livres em centímetros com validação automática de área útil.
          </p>

          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {BOX_MODELS.map((model) => (
              <Card key={model.slug}>
                <CardContent className="flex h-full flex-col">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-kraft">
                    {model.supportedCadTypes.includes('finger_joint')
                      ? 'MDF 3mm ou 6mm'
                      : 'Kraft 300g / Papelão'}
                  </span>
                  <h3 className="mt-2 text-lg font-bold">{model.name}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">
                    {model.description}
                  </p>
                  <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
                    <div className="text-xs text-muted">
                      A partir de{' '}
                      <strong className="block text-base text-ink">
                        R$ {model.startingPriceBrl.toFixed(2).replace('.', ',')} / un
                      </strong>
                    </div>
                    <Badge variant="neutral">
                      {model.defaultDimensionsCm.width}×{model.defaultDimensionsCm.depth}×
                      {model.defaultDimensionsCm.height} cm
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
