import { ArrowRight, Box, Flame, Sparkles, Truck } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { BOX_USE_CASE_PRESETS } from '@/config/app';

const SHORT_PRESET_LABELS: Record<string, string> = {
  vela: 'Vela',
  caneca: 'E-commerce',
  cafe: 'Café & Doces',
};

export function HeroSection() {
  const quickPresets = BOX_USE_CASE_PRESETS.slice(0, 3);

  return (
    <section className="grid gap-8 rounded-3xl border border-border bg-surface p-6 sm:p-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
      <div>
        <Badge variant="kraft">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="size-3.5" />
            Corte & Gravação a Laser Sob Medida
          </span>
        </Badge>

        <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-ink sm:text-4xl lg:text-[2.65rem]">
          Embalagens personalizadas com a sua marca — no tamanho exato.
        </h1>

        <p className="mt-4 text-base leading-relaxed text-muted">
          Escolha entre{' '}
          <strong>Papel Kraft 300g, Papelão Micro-ondulado Branco ou MDF (3mm/6mm)</strong>, defina
          as medidas em centímetros, adicione sua frase ou logo e visualize em{' '}
          <strong>3D em tempo real</strong> antes de comprar.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            href="/estudio/tampa-articulada"
            className={buttonVariants({ variant: 'primary', size: 'lg' })}
          >
            <span>Personalizar Minha Caixa</span>
            <ArrowRight className="size-4" />
          </Link>
          <Link href="/#modelos" className={buttonVariants({ variant: 'outline', size: 'lg' })}>
            Ver Modelos
          </Link>
        </div>

        <div className="mt-5">
          <span className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-muted">
            Comece rápido
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {quickPresets.map((preset) => (
              <Link
                key={preset.id}
                href={`/estudio/${preset.modelSlug}?w=${preset.widthCm}&d=${preset.depthCm}&h=${preset.heightCm}&mat=${preset.materialCode}`}
                className="inline-flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-surface-subtle px-3 text-[11px] font-bold text-ink transition-colors hover:border-kraft hover:bg-kraft-soft/50"
              >
                <span>{SHORT_PRESET_LABELS[preset.id] ?? preset.label}</span>
                <span className="font-semibold text-muted">
                  {preset.widthCm}×{preset.depthCm}×{preset.heightCm} cm
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-col justify-between gap-3 rounded-2xl bg-gradient-to-br from-kraft-soft to-[#E6D5C1] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-bold text-ink shadow-sm">
            <Box className="size-3.5 text-kraft" />
            Prévia 3D em tempo real
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-bold text-ink shadow-sm">
            <Flame className="size-3.5 text-kraft" />
            Gravação a Laser Nítida
          </span>
        </div>

        <div className="overflow-hidden rounded-xl border border-border/70 bg-surface shadow-sm">
          <Image
            src="/images/hero-boxes.jpg"
            alt="Embalagens sob medida em Papelão Micro-ondulado Branco, Papel Kraft e MDF gravadas a laser"
            width={640}
            height={480}
            priority
            className="h-auto w-full object-cover"
          />
        </div>

        <p className="inline-flex items-center justify-center gap-1.5 text-center text-xs font-bold text-kraft-deep">
          <Truck className="size-3.5" />
          Enviadas desmontadas • Frete econômico p/ todo Brasil
        </p>
      </div>
    </section>
  );
}
HeroSection.displayName = 'HeroSection';
