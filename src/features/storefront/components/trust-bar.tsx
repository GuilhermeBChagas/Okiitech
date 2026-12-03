import { BadgePercent, Clock, PackageCheck, ShieldCheck } from 'lucide-react';

const TRUST_ITEMS = [
  {
    icon: PackageCheck,
    title: 'A partir de 1 unidade',
    desc: '1 un. no MDF e 10 un. no Kraft ou Papelão',
  },
  {
    icon: BadgePercent,
    title: '5% OFF no Pix',
    desc: 'E até -25% de desconto progressivo',
  },
  {
    icon: Clock,
    title: 'Produção em 2 dias úteis',
    desc: 'Corte e gravação direta no laser',
  },
  {
    icon: ShieldCheck,
    title: 'Envio desmontado seguro',
    desc: 'Frete econômico sem risco de amassar',
  },
];

export function TrustBar() {
  return (
    <section
      aria-label="Benefícios da loja"
      className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
    >
      {TRUST_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <div
            key={item.title}
            className="flex items-start gap-3 rounded-2xl border border-border bg-surface px-4 py-3.5"
          >
            <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-kraft-soft text-kraft-deep">
              <Icon className="size-4" />
            </div>
            <div className="min-w-0">
              <strong className="block text-xs font-extrabold text-ink">{item.title}</strong>
              <span className="block text-xs text-muted">{item.desc}</span>
            </div>
          </div>
        );
      })}
    </section>
  );
}
TrustBar.displayName = 'TrustBar';
