import React from 'react';
import { ArrowRight, Store, Truck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { MapPharmacyItem, formatDistance } from '@/utils/mapGeometry';

export interface SelectedPharmacyCardProps {
  pharmacy: MapPharmacyItem | null;
  onOrder: (pharmacy: MapPharmacyItem) => void;
}

export const SelectedPharmacyCard: React.FC<SelectedPharmacyCardProps> = ({
  pharmacy,
  onOrder,
}) => {
  if (!pharmacy) return null;

  const hoursLabel = pharmacy.branch.operatingHours || (pharmacy.isOpen ? 'Open now' : 'Hours unavailable');

  return (
    <div
      className="bg-surface/95 backdrop-blur-sm border border-line rounded-2xl p-4 space-y-3 shadow-popover w-full min-[901px]:w-[340px]"
      aria-live="polite"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-tint-lime-bg text-tint-lime-fg flex items-center justify-center shrink-0">
            <Store className="w-[18px] h-[18px]" strokeWidth={1.7} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="text-card-title text-ink truncate">{pharmacy.name}</h3>
            <p className="text-label text-ink-muted leading-snug mt-0.5 line-clamp-2">
              {pharmacy.address || pharmacy.city} · {formatDistance(pharmacy.distanceKm, pharmacy.distanceIsEstimated)} · {hoursLabel}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-status-success-bg text-status-success text-[11px] font-medium shrink-0 tabular-nums">
          <Truck className="w-3 h-3" strokeWidth={1.7} aria-hidden="true" />
          ~{pharmacy.etaMinutes} min
        </span>
      </div>

      {pharmacy.inStockMedicines.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {pharmacy.inStockMedicines.slice(0, 4).map((name) => (
            <span
              key={name}
              className="px-2.5 py-1 rounded-md bg-surface-subtle border border-line text-label text-ink-muted truncate max-w-[160px]"
            >
              {name}
            </span>
          ))}
        </div>
      )}

      <Button
        size="md"
        className="w-full"
        onClick={() => onOrder(pharmacy)}
        rightIcon={<ArrowRight className="w-4 h-4" strokeWidth={1.7} />}
      >
        Order from this pharmacy
      </Button>
    </div>
  );
};
