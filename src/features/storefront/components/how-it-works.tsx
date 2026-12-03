const STEPS = [
  {
    num: 1,
    title: 'Defina as medidas exatas',
    desc: 'Informe largura, profundidade e altura em centímetros. O sistema valida o aproveitamento e calcula o preço na hora.',
  },
  {
    num: 2,
    title: 'Personalize texto e logo em 3D',
    desc: 'Escreva sua mensagem ou envie sua logo/brasão (.SVG, .PNG ou .JPG) e gire a caixa em 3D gratuitamente nas 5 faces.',
  },
  {
    num: 3,
    title: 'Corte a laser e envio desmontado',
    desc: 'Produzimos direto na máquina a laser e enviamos desmontadas (flat-pack) para baratear o frete e evitar amassados.',
  },
];

export function HowItWorks() {
  return (
    <section id="como-funciona" className="mt-12">
      <h2 className="text-2xl font-extrabold tracking-tight text-ink">Como funciona em 3 passos</h2>
      <p className="mt-1 text-sm text-muted">
        Do seu rascunho até a caixa pronta para montagem rápida.
      </p>

      <div className="mt-5 grid gap-4 md:grid-cols-3">
        {STEPS.map((step) => (
          <div key={step.num} className="rounded-2xl border border-border bg-surface p-5">
            <div className="grid size-8 place-items-center rounded-lg bg-kraft-soft text-sm font-extrabold text-kraft-deep">
              {step.num}
            </div>
            <h3 className="mt-3 text-base font-bold text-ink">{step.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">{step.desc}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
HowItWorks.displayName = 'HowItWorks';
