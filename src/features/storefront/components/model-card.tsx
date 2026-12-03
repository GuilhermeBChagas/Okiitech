import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type { BoxModelDefinition } from '@/config/app';

export interface ModelCardProps {
  model: BoxModelDefinition;
}

function ModelThumb({ slug }: { slug: BoxModelDefinition['slug'] }) {
  if (slug === 'rigida-mdf') {
    return (
      <div className="grid h-44 place-items-center bg-gradient-to-br from-[#F5EFE6] to-[#DFC9AD]">
        <svg width="130" height="110" viewBox="0 0 130 110" aria-hidden="true">
          <polygon
            points="65,14 116,38 65,62 14,38"
            fill="#E0C39E"
            stroke="#5E3A17"
            strokeWidth="2.2"
          />
          <polygon
            points="14,38 65,62 65,98 14,74"
            fill="#CCA87C"
            stroke="#5E3A17"
            strokeWidth="2.2"
          />
          <polygon
            points="116,38 65,62 65,98 116,74"
            fill="#B58E61"
            stroke="#5E3A17"
            strokeWidth="2.2"
          />
        </svg>
      </div>
    );
  }

  if (slug === 'presente-cubo') {
    return (
      <div className="grid h-44 place-items-center bg-gradient-to-br from-[#F2EBE1] to-[#E5D7C6]">
        <svg width="120" height="110" viewBox="0 0 120 110" aria-hidden="true">
          <polygon
            points="60,18 102,42 60,66 18,42"
            fill="#BE8F5F"
            stroke="#6B441E"
            strokeWidth="1.8"
          />
          <polygon
            points="18,42 60,66 60,100 18,76"
            fill="#A57748"
            stroke="#6B441E"
            strokeWidth="1.8"
          />
          <polygon
            points="102,42 60,66 60,100 102,76"
            fill="#8C5F34"
            stroke="#6B441E"
            strokeWidth="1.8"
          />
        </svg>
      </div>
    );
  }

  return (
    <div className="grid h-44 place-items-center bg-gradient-to-br from-[#F7F1E8] to-[#EDE1D1]">
      <svg width="130" height="110" viewBox="0 0 130 110" aria-hidden="true">
        <polygon
          points="65,12 115,36 65,60 15,36"
          fill="#C99A6B"
          stroke="#784C22"
          strokeWidth="1.8"
        />
        <polygon
          points="15,36 65,60 65,98 15,74"
          fill="#AE7E4E"
          stroke="#784C22"
          strokeWidth="1.8"
        />
        <polygon
          points="115,36 65,60 65,98 115,74"
          fill="#95673B"
          stroke="#784C22"
          strokeWidth="1.8"
        />
      </svg>
    </div>
  );
}

export function ModelCard({ model }: ModelCardProps) {
  return (
    <Card className="overflow-hidden transition-shadow hover:shadow-md">
      <ModelThumb slug={model.slug} />
      <CardContent className="flex h-[calc(100%-11rem)] flex-col">
        <span className="text-xs font-extrabold uppercase tracking-wider text-kraft">
          {model.supportedCadTypes.includes('finger_joint')
            ? 'MDF 3mm ou 6mm'
            : 'Kraft 300g / Papelão Micro'}
        </span>
        <h3 className="mt-1.5 text-lg font-bold text-ink">{model.name}</h3>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{model.description}</p>
        <div className="mt-5 flex items-center justify-between gap-3 border-t border-border pt-4">
          <div className="text-xs text-muted">
            A partir de
            <strong className="block text-base text-ink">
              R$ {model.startingPriceBrl.toFixed(2).replace('.', ',')} / un
            </strong>
          </div>
          <Link href={`/estudio/${model.slug}`}>
            <Button variant="dark" size="sm">
              Personalizar →
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
ModelCard.displayName = 'ModelCard';
