import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
export const cn = (...v: Parameters<typeof clsx>) => twMerge(clsx(v));
/* Tugmalar dizayn tizimi ranglaridan foydalanadi (app/theme.css): asosiy rang administrator «Brending»ida o'zgaradi. */
const variants = cva(
  'inline-flex max-w-full shrink-0 items-center justify-center gap-2 whitespace-normal rounded-[10px] px-4 py-2 text-center text-sm font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--accent-hover)]',
        secondary:
          'bg-[var(--accent-soft)] text-[var(--accent-text)] hover:bg-[color-mix(in_srgb,var(--accent)_16%,var(--surface))]',
        outline:
          'border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-2)]',
        ghost: 'text-[var(--text-2)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]',
      },
      size: {
        default: 'min-h-11',
        sm: 'min-h-9 px-3 text-[13px]',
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
  return <C className={cn(variants({ variant, size, className }))} {...props} />;
}
