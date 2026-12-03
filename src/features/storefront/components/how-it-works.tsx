import { Box, PackageCheck, Ruler } from 'lucide-react';

const STEPS = [
  {
    num: 1,
    icon: Ruler,
    title: 'Defina as medidas exatas',
    desc: 'Informe largura, profundidade e altura em centímetros. O sistema valida na hora e calcula o preço conforme a quantidade.',
  },
  {
    num: 2,
    icon: Box,
    title: 'Personalize texto e logo em 3D',
    desc: 'Escreva sua mensagem ou envie sua logo (.SVG, .PNG ou .JPG) e gire a caixa em 3D gratuitamente nas 5 faces.',
  },
  {
    num: 3,
    icon: PackageCheck,
    title: 'Corte a laser e envio desmontado',
    desc: 'Produzimos na máquina a laser e enviamos desmontadas para baratear o frete. A montagem é rápida e sem cola.',
  },
];

export function HowItWorks() {
  return (
    <section id="como-funciona" className="mt-12">
      <h2 className="text-2xl font-extrabold tracking-tight text-ink">Como funciona em 3 passos</h2>
      <p className="mt-1 text-sm text-muted">
        Do seu rascunho até a caixa pronta para montagem rápida em segundos.
      </p>

      <div className="mt-5 grid gap-4 md:grid-cols-3">
        {STEPS.map((step) => {
          const Icon = step.icon;
          return (
            <div key={step.num} className="rounded-2xl border border-border bg-surface p-5">
              <div className="flex items-center justify-between">
                <div className="grid size-8 place-items-center rounded-lg bg-kraft-soft text-sm font-extrabold text-kraft-deep">
                  {step.num}
                </div>
                <Icon className="size-5 text-kraft" />
              </div>
              <h3 className="mt-3 text-base font-bold text-ink">{step.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{step.desc}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
HowItWorks.displayName = 'HowItWorks';
