import React, { useRef } from 'react';
import { Store } from 'lucide-react';
import { clsx } from 'clsx';
import { StatusPill } from '@/components/ui/StatusPill';
import { Skeleton } from '@/components/ui/Skeleton';
import { MapPharmacyItem, formatDistance } from '@/utils/mapGeometry';

export interface PharmacyListProps {
  pharmacies: MapPharmacyItem[];
  selectedId: string | null;
  searchQuery: string;
  loading?: boolean;
  onSelect: (id: string) => void;
}

export const PharmacyList: React.FC<PharmacyListProps> = ({
  pharmacies,
  selectedId,
  searchQuery,
  loading = false,
  onSelect,
}) => {
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const hasQuery = searchQuery.trim().length > 0;

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = Math.min(pharmacies.length - 1, idx + 1);
      itemRefs.current[next]?.focus();
      if (pharmacies[next]) onSelect(pharmacies[next].branch.id);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = Math.max(0, idx - 1);
      itemRefs.current[prev]?.focus();
      if (pharmacies[prev]) onSelect(pharmacies[prev].branch.id);
    }
  };

  if (loading) {
    return (
      <div className="space-y-2.5" aria-busy="true" aria-label="Loading pharmacies">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="p-3 rounded-xl border border-line bg-surface-subtle flex items-center gap-3">
            <Skeleton className="w-9 h-9 rounded-lg shrink-0" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-2/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
            <Skeleton className="h-5 w-12 rounded-full" />
          </div>
        ))}
      </div>
    );
  }

  if (pharmacies.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-line bg-surface-subtle px-4 py-8 text-center">
        <p className="text-body font-medium text-ink">No matching pharmacies</p>
        <p className="text-label text-ink-muted mt-1">
          Try clearing your search or turning off a filter chip.
        </p>
      </div>
    );
  }

  return (
    <div
      className="space-y-2 max-h-[260px] lg:max-h-[290px] overflow-y-auto pr-1"
      role="listbox"
      aria-label="Nearby pharmacies"
    >
      {pharmacies.map((item, idx) => {
        const isSelected = item.branch.id === selectedId;
        const primaryMeta = hasQuery && item.matchedMedicines.length > 0
          ? `${formatDistance(item.distanceKm, item.distanceIsEstimated)} · In stock: ${item.matchedMedicines[0]}`
          : `${formatDistance(item.distanceKm, item.distanceIsEstimated)} · ~${item.etaMinutes} min delivery`;

        return (
          <button
            key={item.branch.id}
            ref={(el) => {
              itemRefs.current[idx] = el;
            }}
            type="button"
            role="option"
            aria-selected={isSelected}
            aria-pressed={isSelected}
            onClick={() => onSelect(item.branch.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={clsx(
              'w-full text-left p-3 rounded-xl border flex items-center gap-3 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent',
              isSelected
                ? 'bg-tint-lime-bg border-accent'
                : 'bg-surface border-transparent hover:bg-surface-subtle hover:border-line'
            )}
          >
            <div
              className={clsx(
                'w-9 h-9 rounded-lg flex items-center justify-center shrink-0',
                isSelected ? 'bg-accent/20 text-tint-lime-fg' : 'bg-surface-subtle text-tint-lime-fg border border-line'
              )}
              aria-hidden="true"
            >
              <Store className="w-4 h-4" strokeWidth={1.7} />
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-body font-medium text-ink truncate leading-tight">
                {item.name}
              </p>
              <p className="text-label text-ink-muted truncate mt-0.5 tabular-nums">
                {primaryMeta}
              </p>
            </div>

            <StatusPill
              variant={item.isOpen ? 'success' : 'warning'}
              label={item.isOpen ? 'Open' : 'Closed'}
              className="shrink-0"
            />
          </button>
        );
      })}
    </div>
  );
};
