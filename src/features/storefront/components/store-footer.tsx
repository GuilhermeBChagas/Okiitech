import Image from 'next/image';

export function StoreFooter() {
  return (
    <footer className="mt-16 border-t border-border bg-surface py-8 text-xs text-muted">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-2 font-bold text-ink">
          <Image
            src="/images/okiitech-icon.png"
            alt=""
            width={22}
            height={22}
            className="size-5 object-contain"
          />
          <span>Okiitech — Embalagens Sob Medida a Laser</span>
        </div>
        <div>Kraft 300g • Papelão Micro-ondulado Branco • MDF 3mm e 6mm</div>
      </div>
    </footer>
  );
}
StoreFooter.displayName = 'StoreFooter';
