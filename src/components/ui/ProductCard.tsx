import React from 'react';
import { Link } from 'react-router-dom';
import { Pill, Plus } from 'lucide-react';
import { clsx } from 'clsx';
import { StatusPill } from './StatusPill';

export interface ProductCardProps {
  id: string;
  title: string;
  subtitle?: string;
  price: number;
  mrp?: number;
  imageUrl?: string;
  href?: string;
  badgeText?: string;
  rxRequired?: boolean;
  outOfStock?: boolean;
  currency?: string;
  addLabel?: string;
  onAdd?: () => void;
  className?: string;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  title,
  subtitle,
  price,
  mrp,
  imageUrl,
  href,
  badgeText,
  rxRequired = false,
  outOfStock = false,
  currency = '₹',
  addLabel = 'Add',
  onAdd,
  className,
}) => {
  const formattedPrice = `${currency}${price.toLocaleString('en-IN')}`;
  const showDiscount = mrp !== undefined && mrp > price;

  const media = (
    <div className="relative h-36 sm:h-40 w-full rounded-lg bg-surface-sage flex items-center justify-center overflow-hidden">
      {imageUrl ? (
        <img
          src={imageUrl}
          alt={title}
          className="w-full h-full object-contain p-4"
          loading="lazy"
        />
      ) : (
        <div className="flex flex-col items-center gap-1.5 text-ink-muted/70">
          <Pill className="w-7 h-7" strokeWidth={1.5} aria-hidden="true" />
          <span className="text-label">Product image</span>
        </div>
      )}
      {(rxRequired || badgeText) && (
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
          {rxRequired && <StatusPill variant="warning" label="Rx" />}
          {badgeText && <StatusPill variant="neutral" label={badgeText} />}
        </div>
      )}
    </div>
  );

  return (
    <article
      className={clsx(
        'mb-card-glow bg-surface rounded-card border border-line p-4 flex flex-col gap-3 transition-colors duration-150 hover:border-line-strong',
        className
      )}
    >
      {href ? (
        <Link to={href} className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-sidebar rounded-lg">
          {media}
        </Link>
      ) : (
        media
      )}

      <div className="min-w-0 flex-1">
        {href ? (
          <Link to={href} className="block group focus:outline-none">
            <h3 className="text-body font-semibold text-ink truncate group-hover:text-sidebar dark:group-hover:text-accent">
              {title}
            </h3>
          </Link>
        ) : (
          <h3 className="text-body font-semibold text-ink truncate">{title}</h3>
        )}
        {subtitle && (
          <p className="text-label-md text-ink-muted truncate mt-0.5">{subtitle}</p>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 pt-1">
        <div className="flex items-baseline gap-1.5 min-w-0">
          <span className="text-[15px] font-semibold text-ink tabular-nums">{formattedPrice}</span>
          {showDiscount && (
            <span className="text-label text-ink-subtle line-through tabular-nums">
              {currency}{mrp!.toLocaleString('en-IN')}
            </span>
          )}
        </div>

        {onAdd && (
          <button
            type="button"
            disabled={outOfStock}
            onClick={onAdd}
            className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-accent text-accent-ink text-label-md font-semibold hover:bg-accent-hover transition-colors duration-150 disabled:opacity-45 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-sidebar"
          >
            {outOfStock ? (
              'Out'
            ) : (
              <>
                {addLabel === 'Add' ? null : <Plus className="w-3.5 h-3.5" strokeWidth={1.7} aria-hidden="true" />}
                <span>{addLabel}</span>
              </>
            )}
          </button>
        )}
      </div>
    </article>
  );
};
