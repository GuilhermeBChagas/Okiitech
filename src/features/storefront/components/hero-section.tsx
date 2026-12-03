import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export function HeroSection() {
  return (
    <section className="grid gap-8 rounded-3xl border border-border bg-surface p-6 sm:p-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
      <div>
        <Badge variant="kraft">✨ Corte & Gravação a Laser Sob Medida</Badge>
        <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-ink sm:text-4xl lg:text-[2.65rem]">
          Embalagens personalizadas com a sua marca — no tamanho exato.
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted">
          Escolha entre <strong>Papel Kraft 300g, Papelão Micro-ondulado ou MDF (3mm/6mm)</strong>,
          defina as medidas em centímetros, adicione sua frase ou logo e visualize em{' '}
          <strong>3D em tempo real</strong> antes de comprar.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link href="/estudio/tampa-articulada">
            <Button variant="primary" size="lg">
              🎨 Personalizar Minha Caixa →
            </Button>
          </Link>
          <Link href="/#modelos">
            <Button variant="outline" size="lg">
              Ver Modelos
            </Button>
          </Link>
        </div>
      </div>

      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-gradient-to-br from-kraft-soft to-[#E6D5C1] p-5 sm:p-6">
        <div className="flex justify-start">
          <span className="rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-bold shadow-sm">
            🧊 Prévia 3D em tempo real
          </span>
        </div>

        <div className="flex items-center justify-center py-1">
          <svg
            className="h-auto w-full max-w-[200px]"
            viewBox="24 20 192 160"
            fill="none"
            aria-hidden="true"
          >
            <polygon
              points="120,25 210,65 120,105 30,65"
              fill="#D4A97A"
              stroke="#7A4E24"
              strokeWidth="2"
            />
            <polygon
              points="30,65 120,105 120,175 30,135"
              fill="#B88652"
              stroke="#7A4E24"
              strokeWidth="2"
            />
            <polygon
              points="210,65 120,105 120,175 210,135"
              fill="#9E6E3E"
              stroke="#7A4E24"
              strokeWidth="2"
            />
            <text
              x="0"
              y="0"
              textAnchor="middle"
              dominantBaseline="central"
              fill="#3D220B"
              fontSize="8.5"
              fontWeight="800"
              letterSpacing="0.02em"
              transform="matrix(0.9138 -0.4061 0.9138 0.4061 120 65)"
            >
              SUA MARCA AQUI
            </text>
          </svg>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex justify-end">
            <span className="rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-bold shadow-sm">
              ⚡ Produção direto no Laser
            </span>
          </div>
          <p className="text-center text-xs font-bold text-kraft-deep">
            Enviadas desmontadas • Frete econômico p/ todo Brasil
          </p>
        </div>
      </div>
    </section>
  );
}
HeroSection.displayName = 'HeroSection';
