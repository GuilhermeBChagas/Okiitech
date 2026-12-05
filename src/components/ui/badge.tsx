import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold',
  {
    variants: {
      variant: {
        neutral: 'border border-border bg-surface text-ink',
        kraft: 'border border-brand/15 bg-brand-soft text-brand-deep',
        ok: 'bg-status-ok-bg text-status-ok-fg',
        warn: 'bg-status-warn-bg text-status-warn-fg',
        err: 'bg-status-err-bg text-status-err-fg',
        info: 'border border-cad-crease/20 bg-cad-crease/10 text-cad-crease',
      },
    },
    defaultVariants: {
      variant: 'neutral',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant, ...props }, ref) => (
    <span ref={ref} className={cn(badgeVariants({ variant }), className)} {...props} />
  ),
);
Badge.displayName = 'Badge';
