import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';

const MATERIAL_GROUPS = [
  {
    name: 'Papel Kraft 300g',
    swatch: '#B98B5A',
    rigidity: 'Leve e flexível',
    minQty: 'Mín. 10 un.',
    idealFor: 'Velas, doces, cosméticos leves e lembrancinhas',
    href: '/estudio/tampa-articulada?mat=kraft',
  },
  {
    name: 'Papelão Micro-ondulado Branco',
    swatch: '#F9F8F6',
    rigidity: 'Firme para envio',
    minQty: 'Mín. 10 un.',
    idealFor: 'Canecas, e-commerce, kits gourmet e produtos médios',
    href: '/estudio/tampa-articulada?mat=papelao',
  },
  {
    name: 'MDF 3mm (Cru ou Branco)',
    swatch: '#EFECE6',
    rigidity: 'Madeira rígida',
    minQty: 'Mín. 1 un.',
    idealFor: 'Estojos de joias, presentes premium e brindes corporativos',
    href: '/estudio/rigida-mdf?mat=mdf-3-branco',
  },
  {
    name: 'MDF 6mm (Cru ou Branco)',
    swatch: '#C8A377',
    rigidity: 'Ultra resistente',
    minQty: 'Mín. 1 un.',
    idealFor: 'Garrafas, kits pesados, troféus e caixas estruturadas',
    href: '/estudio/rigida-mdf?mat=mdf-6-cru',
  },
];

export function MaterialComparison() {
  return (
    <section className="mt-12">
      <h2 className="text-2xl font-extrabold tracking-tight text-ink">Qual material escolher?</h2>
      <p className="mt-1 text-sm text-muted">
        Compare resistência, pedido mínimo e indicação de uso antes de personalizar.
      </p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {MATERIAL_GROUPS.map((mat) => (
          <div
            key={mat.name}
            className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5"
          >
            <div>
              <div className="flex items-center gap-2.5">
                <span
                  className="size-6 shrink-0 rounded-md border border-black/15"
                  style={{ backgroundColor: mat.swatch }}
                />
                <h3 className="text-sm font-extrabold text-ink">{mat.name}</h3>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-bold">
                <span className="rounded-full bg-kraft-soft px-2.5 py-0.5 text-kraft-deep">
                  {mat.rigidity}
                </span>
                <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-ink">
                  {mat.minQty}
                </span>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-muted">{mat.idealFor}</p>
            </div>

            <Link
              href={mat.href}
              className={buttonVariants({
                variant: 'outline',
                size: 'sm',
                className: 'mt-4 w-full',
              })}
            >
              Testar este material →
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}
MaterialComparison.displayName = 'MaterialComparison';
