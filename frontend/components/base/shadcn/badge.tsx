import * as React from 'react';
import { XIcon } from 'lucide-react';
import { tv, type VariantProps } from 'tailwind-variants';

import { useI18n } from '@/components/hooks/i18n';
import { cn } from '@/components/lib/utils';

import { Separator } from './separator';

const badgeVariants = tv({
  slots: {
    base: 'inline-flex items-center rounded-md transition-colors px-1.5 py-0.5 text-xs [&_svg]:size-3 gap-1 outline-none font-medium cursor-default',
    closeIcon: '',
    countSeparator: '',
  },
  variants: {
    clickable: {
      true: {
        base: 'hover:cursor-pointer focus-visible:outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]',
      },
    },
    showCount: {
      true: {
        base: '',
        countSeparator: 'h-3.5 w-px opacity-65',
      },
    },
    iconOnly: {
      true: {
        base: 'size-5 p-0 items-center justify-center',
      },
    },
    closable: {
      true: {
        base: '',
        closeIcon: 'opacity-65 hover:opacity-100',
      },
    },
    variant: {
      default: {
        base: 'bg-primary text-primary-foreground',
        countSeparator: 'bg-primary-foreground/65',
      },
      secondary: {
        base: 'bg-secondary text-secondary-foreground',
        countSeparator: 'bg-secondary-foreground/65',
      },
      destructive: {
        base: 'bg-destructive text-destructive-foreground',
        countSeparator: 'bg-destructive-foreground/65',
      },
      outline: {
        base: 'text-foreground border',
        countSeparator: 'bg-foreground/65',
      },
      amber: {
        base: 'bg-badge-amber text-badge-amber-foreground',
        countSeparator: 'bg-badge-amber-foreground/65',
      },
      red: {
        base: 'bg-badge-red text-badge-red-foreground',
        countSeparator: 'bg-badge-red-foreground/65',
      },
      orange: {
        base: 'bg-badge-orange text-badge-orange-foreground',
        countSeparator: 'bg-badge-orange-foreground/65',
      },
      yellow: {
        base: 'bg-badge-yellow text-badge-yellow-foreground',
        countSeparator: 'bg-badge-yellow-foreground/65',
      },
      lime: {
        base: 'bg-badge-lime text-badge-lime-foreground',
        countSeparator: 'bg-badge-lime-foreground/65',
      },
      green: {
        base: 'bg-badge-green text-badge-green-foreground',
        countSeparator: 'bg-badge-green-foreground/65',
      },
      cyan: {
        base: 'bg-badge-cyan text-badge-cyan-foreground',
        countSeparator: 'bg-badge-cyan-foreground/65',
      },
      blue: {
        base: 'bg-badge-blue text-badge-blue-foreground',
        countSeparator: 'bg-badge-blue-foreground/65',
      },
      violet: {
        base: 'bg-badge-violet text-badge-violet-foreground',
        countSeparator: 'bg-badge-violet-foreground/65',
      },
      fuchsia: {
        base: 'bg-badge-fuchsia text-badge-fuchsia-foreground',
        countSeparator: 'bg-badge-fuchsia-foreground/65',
      },
      neutral: {
        base: 'bg-badge-neutral text-badge-neutral-foreground',
        countSeparator: 'bg-badge-neutral-foreground/65',
      },
    },
    size: {
      default: {
        base: '',
      },
      lg: {
        base: 'px-3 py-1.5 text-sm',
      },
    },
  },
  compoundVariants: [
    {
      clickable: true,
      variant: 'default',
      className: 'hover:bg-primary/90',
    },
    {
      clickable: true,
      variant: 'secondary',
      className: 'hover:bg-secondary/80',
    },
    {
      clickable: true,
      variant: 'destructive',
      className: 'hover:bg-destructive/90',
    },
    {
      clickable: true,
      variant: 'outline',
      className: 'hover:bg-accent',
    },
    {
      clickable: true,
      variant: 'amber',
      className: 'hover:bg-badge-amber/75',
    },
    {
      clickable: true,
      variant: 'red',
      className: 'hover:bg-badge-red/75',
    },
    {
      clickable: true,
      variant: 'orange',
      className: 'hover:bg-badge-orange/75',
    },
    {
      clickable: true,
      variant: 'yellow',
      className: 'hover:bg-badge-yellow/75',
    },
    {
      clickable: true,
      variant: 'lime',
      className: 'hover:bg-badge-lime/75',
    },
    {
      clickable: true,
      variant: 'green',
      className: 'hover:bg-badge-green/75',
    },
    {
      clickable: true,
      variant: 'cyan',
      className: 'hover:bg-badge-cyan/75',
    },
    {
      clickable: true,
      variant: 'blue',
      className: 'hover:bg-badge-blue/75',
    },
    {
      clickable: true,
      variant: 'violet',
      className: 'hover:bg-badge-violet/75',
    },
    {
      clickable: true,
      variant: 'fuchsia',
      className: 'hover:bg-badge-fuchsia/75',
    },
    {
      clickable: true,
      variant: 'neutral',
      className: 'hover:bg-badge-neutral/75',
    },
  ],
  defaultVariants: {
    variant: 'default',
    size: 'default',
  },
});

export interface BadgeProps
  extends
    React.HTMLAttributes<HTMLDivElement>,
    Omit<VariantProps<typeof badgeVariants>, 'showCount' | 'clickable' | 'closable'> {
  onClose?: () => void;
  count?: number;
  /** Hover state and pointer cursor; explicit because a Radix trigger also passes an onClick */
  clickable?: boolean;
}

function Badge({ className, variant, children, iconOnly, size, count, clickable = false, ...props }: BadgeProps) {
  const { t } = useI18n();
  const showCount = count !== undefined;
  const styles = badgeVariants({
    variant,
    closable: !!props.onClose,
    clickable,
    showCount,
    iconOnly,
    size,
  });

  return (
    <div className={cn(styles.base({ className }))} {...props}>
      {children}
      {showCount && (
        <>
          <Separator orientation="vertical" className={styles.countSeparator()} />
          <span>{count}</span>
        </>
      )}
      {props.onClose && (
        <button className="hover:cursor-pointer" aria-label={t('a11y.badge.remove')} onClick={props.onClose}>
          <XIcon className={styles.closeIcon()} />
        </button>
      )}
    </div>
  );
}

export { Badge, badgeVariants };
