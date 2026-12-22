import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
export const cn = (...v: Parameters<typeof clsx>) => twMerge(clsx(v));
const variants = cva(
  'inline-flex max-w-full shrink-0 items-center justify-center gap-2 whitespace-normal rounded-xl px-4 py-2.5 text-center text-sm font-semibold transition active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violet-500 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-violet-600 text-white hover:bg-violet-700 shadow-sm',
        // qaytarib bo'lmaydigan amal (o'chirish, bekor qilish)
        danger: 'bg-red-700 text-white hover:bg-red-800 shadow-sm',
        secondary:
          'bg-violet-50 text-violet-700 hover:bg-violet-100 dark:bg-violet-950 dark:text-violet-200',
        outline:
          'border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] shadow-[0_1px_2px_#2e10650a] hover:border-[var(--line-strong)] hover:bg-[var(--surface-soft)] hover:text-[var(--text)]',
        ghost: 'text-[var(--muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--text)]',
      },
      size: {
        default: 'min-h-11',
        sm: 'min-h-9 px-3 text-xs',
        lg: 'min-h-12 px-5 text-base',
        icon: 'h-11 w-11 p-0',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);
export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<'button'> & VariantProps<typeof variants> & { asChild?: boolean }) {
  const C = asChild ? Slot : 'button';
  // 🎨 10.3: yaratilgan dizayn (app/cms-theme.css) tugma shakli va rangini shu sinflar orqali o'zgartiradi
  const look = [
    'ui-btn',
    'is-' + (variant || 'default'),
    size && size !== 'default' && 'is-' + size,
  ];
  return <C className={cn(look, variants({ variant, size, className }))} {...props} />;
}
