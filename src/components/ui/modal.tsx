'use client';

import { X } from 'lucide-react';
import { type ReactNode, useEffect } from 'react';
import { cn } from '@/lib/utils';

export interface BaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  maxWidthClass?: string;
}

function useModalEscape(isOpen: boolean, onClose: () => void) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);
}

/**
 * Modal de consulta/detalhe (bottom-sheet no mobile, centralizado no desktop).
 */
export function DetailModal({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidthClass = 'sm:max-w-2xl',
}: BaseModalProps) {
  useModalEscape(isOpen, onClose);
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/55 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        aria-label="Fechar janela"
        onClick={onClose}
        className="fixed inset-0 cursor-default"
      />
      <div
        className={cn(
          'relative z-10 flex w-full max-h-[92dvh] flex-col overflow-hidden rounded-t-3xl border border-border bg-surface shadow-2xl sm:max-h-[90vh] sm:rounded-3xl',
          maxWidthClass,
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-extrabold text-ink sm:text-lg">{title}</h2>
            {subtitle ? <p className="mt-0.5 text-xs text-muted">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="grid min-h-11 min-w-11 shrink-0 place-items-center rounded-xl border border-border bg-bg text-ink transition-colors hover:border-ink cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer ? <div className="border-t border-border bg-bg px-5 py-3.5">{footer}</div> : null}
      </div>
    </div>
  );
}
DetailModal.displayName = 'DetailModal';

/**
 * Modal de cadastro/edição (tela cheia no mobile para ergonomia com teclado virtual).
 */
export function FormModal({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidthClass = 'md:max-w-2xl',
}: BaseModalProps) {
  useModalEscape(isOpen, onClose);
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 backdrop-blur-xs md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        aria-label="Fechar janela"
        onClick={onClose}
        className="fixed inset-0 cursor-default"
      />
      <div
        className={cn(
          'relative z-10 flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden rounded-none border-0 bg-surface shadow-2xl md:h-auto md:max-h-[95vh] md:rounded-3xl md:border md:border-border',
          maxWidthClass,
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-extrabold text-ink md:text-lg">{title}</h2>
            {subtitle ? <p className="mt-0.5 text-xs text-muted">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="grid min-h-11 min-w-11 shrink-0 place-items-center rounded-xl border border-border bg-bg text-ink transition-colors hover:border-ink cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer ? <div className="border-t border-border bg-bg px-5 py-3.5">{footer}</div> : null}
      </div>
    </div>
  );
}
FormModal.displayName = 'FormModal';
