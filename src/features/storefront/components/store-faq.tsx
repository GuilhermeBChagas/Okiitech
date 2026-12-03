import { ChevronDown } from 'lucide-react';

const FAQ_ITEMS = [
  {
    q: 'As caixas chegam montadas ou desmontadas? Precisa de cola?',
    a: 'Enviamos todas as embalagens desmontadas (planificadas) para reduzir o valor do frete e evitar amassados no transporte. Os vincos do Kraft/Papelão e os encaixes do MDF permitem montagem rápida em segundos, sem necessidade de cola.',
  },
  {
    q: 'Quais arquivos de logo posso enviar para gravação a laser?',
    a: 'Você pode enviar arquivos .SVG (vetorial), .PNG ou .JPG em fundo limpo. Caso sua logo tenha degradês ou sombras 3D, nosso Estúdio possui o botão "Limpar Brasão para Laser (IA)" para deixá-la nítida na hora.',
  },
  {
    q: 'A gravação sai exatamente como vejo na prévia 3D?',
    a: 'Sim. A prévia 3D usa a proporção física real em centímetros da sua embalagem. Posicionamento, tamanho, fonte e face escolhida são reproduzidos fielmente na máquina a laser.',
  },
  {
    q: 'Qual é o pedido mínimo e como funcionam os descontos?',
    a: 'Para caixas em MDF (3mm ou 6mm) o pedido mínimo é de apenas 1 unidade. Para Papel Kraft 300g e Papelão Micro-ondulado o mínimo é de 10 unidades. Pedidos a partir de 25, 50 e 100 unidades recebem até 25% de desconto progressivo + 5% OFF no Pix.',
  },
  {
    q: 'Qual o prazo de produção?',
    a: 'Após a confirmação do pagamento, suas caixas personalizadas são cortadas e gravadas em até 2 dias úteis e despachadas com código de rastreio acompanhável em Meus Pedidos.',
  },
];

export function StoreFaq() {
  return (
    <section id="duvidas" className="mt-12">
      <h2 className="text-2xl font-extrabold tracking-tight text-ink">Dúvidas frequentes</h2>
      <p className="mt-1 text-sm text-muted">
        Tudo o que você precisa saber sobre medidas, gravação a laser, montagem e envio.
      </p>

      <div className="mt-5 space-y-2.5">
        {FAQ_ITEMS.map((item) => (
          <details
            key={item.q}
            className="group rounded-2xl border border-border bg-surface px-5 py-4"
          >
            <summary className="flex min-h-7 cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-ink">
              <span>{item.q}</span>
              <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
            </summary>
            <p className="mt-2.5 border-t border-border pt-2.5 text-sm leading-relaxed text-muted">
              {item.a}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
StoreFaq.displayName = 'StoreFaq';
