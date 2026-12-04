import Image from 'next/image';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type { BoxModelDefinition } from '@/config/app';

export interface ModelCardProps {
  model: BoxModelDefinition;
}

const MODEL_IMAGES: Record<BoxModelDefinition['slug'], { src: string; alt: string }> = {
  'tampa-articulada': {
    src: '/images/model-tampa-articulada.jpg',
    alt: 'Caixa Tampa Articulada em Papelão Micro-ondulado Branco com vinco a laser e gravação',
  },
  'presente-cubo': {
    src: '/images/model-presente-cubo.jpg',
    alt: 'Caixa Presente Cubo em Papel Kraft 300g gravada a laser',
  },
  'rigida-mdf': {
    src: '/images/model-rigida-mdf.jpg',
    alt: 'Caixa Rígida Encaixe Laser em MDF 3mm com tampa branca gravada',
  },
};

export function ModelCard({ model }: ModelCardProps) {
  const isMdf = model.supportedCadTypes.includes('finger_joint');
  const thumb = MODEL_IMAGES[model.slug];

  return (
    <Card className="group flex flex-col overflow-hidden transition-shadow hover:shadow-md">
      <div className="relative h-48 w-full overflow-hidden bg-kraft-soft">
        <Image
          src={thumb.src}
          alt={thumb.alt}
          fill
          sizes="(max-width: 768px) 100vw, 33vw"
          className="object-cover transition-transform duration-300 ease-[var(--ease-out)] group-hover:scale-[1.03]"
        />
        <span className="absolute top-3 right-3 rounded-full border border-border bg-surface/92 px-2.5 py-0.5 text-[11px] font-bold text-ink shadow-xs backdrop-blur-xs">
          {isMdf ? 'A partir de 1 un.' : 'A partir de 10 un.'}
        </span>
      </div>
      <CardContent className="flex flex-1 flex-col">
        <span className="text-xs font-extrabold uppercase tracking-wider text-kraft">
          {isMdf ? 'MDF 3mm ou 6mm' : 'Kraft 300g / Papelão Branco'}
        </span>
        <h3 className="mt-1.5 text-lg font-bold text-ink">{model.name}</h3>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{model.description}</p>
        <div className="mt-5 flex items-center justify-between gap-3 border-t border-border pt-4">
          <div className="text-xs text-muted">
            A partir de
            <strong className="block text-base tabular-nums text-ink">
              R$ {model.startingPriceBrl.toFixed(2).replace('.', ',')} / un
            </strong>
            <span className="text-[11px] font-semibold text-cta">Até -25% no atacado</span>
          </div>
          <Link
            href={`/estudio/${model.slug}`}
            className={buttonVariants({ variant: 'dark', size: 'sm' })}
          >
            Personalizar →
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
ModelCard.displayName = 'ModelCard';
