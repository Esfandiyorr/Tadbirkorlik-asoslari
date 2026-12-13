import type { Brand } from '@/lib/site-settings';

/** Platforma belgisi: administrator yuklagan logotip yoki belgi + nom (Sayt boshqaruvi → Brending). */
export function BrandMark({ brand, compact = false }: { brand: Brand; compact?: boolean }) {
  if (brand.logo)
    return (
      <img className="ds-brand-logo" data-brand src={brand.logo} alt={brand.name} height={28} />
    );
  return (
    <>
      <img
        className="ds-brand-icon"
        data-brand
        src={brand.icon || '/icon.svg'}
        alt=""
        width={28}
        height={28}
      />
      {!compact && (
        <span className="ds-brand-name" data-brand>
          {brand.name}
        </span>
      )}
    </>
  );
}
