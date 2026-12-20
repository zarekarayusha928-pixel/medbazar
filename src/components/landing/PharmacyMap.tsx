import React, { useState } from 'react';
import { clsx } from 'clsx';
import { MapPharmacyItem, GeoPoint, formatDistance } from '@/utils/mapGeometry';

/**
 * MapView abstraction — swap this SVG implementation for Leaflet/Mapbox later
 * without changing LandingHero or PortalLauncherPage.
 */
export interface MapViewProps {
  pharmacies: MapPharmacyItem[];
  userLocation: GeoPoint;
  userLabel: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
  className?: string;
}

const USER_MAP_POS = { x: 64, y: 34 };

export const PharmacyMap: React.FC<MapViewProps> = ({
  pharmacies,
  userLabel,
  selectedId,
  onSelect,
  className,
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const selected = pharmacies.find((p) => p.branch.id === selectedId) || null;

  // Curved quadratic bezier path between selected pharmacy and user marker
  const routePath = (() => {
    if (!selected) return '';
    const x1 = selected.mapX;
    const y1 = selected.mapY;
    const x2 = USER_MAP_POS.x;
    const y2 = USER_MAP_POS.y;
    const mx = (x1 + x2) / 2;
    const my = Math.min(y1, y2) - Math.max(5, Math.abs(x2 - x1) * 0.16);
    return `M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`;
  })();

  return (
    <div
      className={clsx('relative w-full h-full overflow-hidden bg-map-bg select-none', className)}
      aria-label="Interactive nearby pharmacy map"
    >
      {/* Stylised City Map SVG (blocks, parks, river, roads, route) */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        {/* River sweeping across bottom */}
        <path
          d="M -5 72 Q 18 68 38 78 T 78 92 L 105 95 L 105 105 L -5 105 Z"
          fill="var(--mb-map-water)"
        />
        <path
          d="M 18 105 Q 32 82 54 78 Q 76 74 105 80 L 105 105 Z"
          fill="var(--mb-map-water)"
          opacity="0.7"
        />

        {/* City Blocks */}
        <rect x="42" y="5" width="12" height="16" rx="1.6" fill="var(--mb-map-block)" />
        <rect x="57" y="7" width="11" height="10" rx="1.6" fill="var(--mb-map-block)" />
        <rect x="72" y="4" width="13" height="19" rx="1.6" fill="var(--mb-map-block)" />
        <rect x="88" y="8" width="10" height="13" rx="1.6" fill="var(--mb-map-block)" />
        <rect x="42" y="34" width="11" height="16" rx="1.6" fill="var(--mb-map-block)" />
        <rect x="72" y="34" width="12" height="14" rx="1.6" fill="var(--mb-map-block)" />
        <rect x="87" y="32" width="11" height="18" rx="1.6" fill="var(--mb-map-block)" />
        <rect x="57" y="52" width="11" height="13" rx="1.6" fill="var(--mb-map-block)" />
        <rect x="84" y="54" width="14" height="12" rx="1.6" fill="var(--mb-map-block)" />

        {/* Park patches */}
        <rect x="57" y="21" width="11" height="7" rx="2.2" fill="var(--mb-map-park)" />
        <rect x="42" y="55" width="10" height="9" rx="2" fill="var(--mb-map-park)" />

        {/* Orthogonal & Diagonal Roads */}
        <g stroke="var(--mb-map-road)" fill="none" strokeLinecap="round">
          <line x1="0" y1="30" x2="100" y2="30" strokeWidth="1.2" />
          <line x1="0" y1="51" x2="100" y2="51" strokeWidth="0.9" />
          <line x1="36" y1="0" x2="36" y2="100" strokeWidth="0.9" />
          <line x1="55" y1="0" x2="55" y2="100" strokeWidth="0.9" />
          <line x1="70" y1="0" x2="70" y2="100" strokeWidth="1.2" />
          <line x1="85" y1="0" x2="85" y2="100" strokeWidth="0.8" />
          {/* Diagonal arteries */}
          <path d="M 38 26 L 100 58" strokeWidth="1.2" />
          <path d="M 48 69 L 100 26" strokeWidth="1.1" />
          <path d="M 38 80 L 66 56" strokeWidth="0.7" />
        </g>

        {/* Animated Dashed Route Path from Selected Pharmacy to User */}
        {routePath && (
          <path
            d={routePath}
            fill="none"
            stroke="var(--mb-map-pin)"
            strokeWidth="0.75"
            strokeDasharray="1.8 1.5"
            strokeLinecap="round"
            className="mb-map-route"
          />
        )}
      </svg>

      {/* Top-Right Map Legend */}
      <div className="absolute top-4 right-4 z-20 flex items-center gap-2 pointer-events-none">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface border border-line text-label font-medium text-ink">
          <span className="w-2 h-2 rounded-full bg-map-pin" aria-hidden="true" />
          Pharmacy
        </span>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface border border-map-you/40 text-label font-medium text-map-you">
          <span className="w-2 h-2 rounded-full bg-map-you" aria-hidden="true" />
          You
        </span>
      </div>

      {/* User Marker ("You · <city>") */}
      <div
        className="absolute z-10 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center"
        style={{ left: `${USER_MAP_POS.x}%`, top: `${USER_MAP_POS.y}%` }}
      >
        <div className="relative flex items-center justify-center">
          <span className="absolute w-7 h-7 rounded-full bg-map-you/25" />
          <span className="relative w-4 h-4 rounded-full bg-surface border-2 border-map-you flex items-center justify-center">
            <span className="w-2 h-2 rounded-full bg-map-you" />
          </span>
        </div>
        <span className="mt-1.5 px-2 py-0.5 rounded-full bg-surface/90 border border-line text-[11px] font-semibold text-map-you whitespace-nowrap">
          You · {userLabel}
        </span>
      </div>

      {/* Pharmacy Pin Buttons */}
      {pharmacies.map((item) => {
        const isSelected = item.branch.id === selectedId;
        const isHovered = item.branch.id === hoveredId;
        const showLabel = isSelected || isHovered;
        const pinColor = item.isOpen ? 'var(--mb-map-pin)' : 'var(--mb-map-pin-closed)';

        return (
          <div
            key={item.branch.id}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${item.mapX}%`,
              top: `${item.mapY}%`,
              zIndex: isSelected ? 20 : isHovered ? 18 : 12,
            }}
          >
            {/* Floating label chip on hover or selection */}
            {showLabel && (
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2.5 py-1 rounded-md bg-surface border border-line text-label font-medium text-ink whitespace-nowrap pointer-events-none shadow-card">
                {item.name}
              </div>
            )}

            {/* Selected pulsing ring */}
            {isSelected && (
              <span
                className="mb-pin-pulse-ring absolute left-1/2 top-1/2 w-8 h-8 rounded-full pointer-events-none"
                style={{ backgroundColor: pinColor, opacity: 0.3 }}
                aria-hidden="true"
              />
            )}

            <button
              type="button"
              onClick={() => onSelect(item.branch.id)}
              onMouseEnter={() => setHoveredId(item.branch.id)}
              onMouseLeave={() => setHoveredId(null)}
              onFocus={() => setHoveredId(item.branch.id)}
              onBlur={() => setHoveredId(null)}
              aria-label={`Select ${item.name}, ${formatDistance(item.distanceKm, item.distanceIsEstimated)}, ${item.isOpen ? 'Open' : 'Closed'}`}
              aria-pressed={isSelected}
              className="relative flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-accent transition-transform duration-150 hover:scale-110"
              style={{
                width: isSelected ? 26 : 18,
                height: isSelected ? 26 : 18,
                backgroundColor: isSelected ? 'var(--mb-surface)' : 'transparent',
                border: isSelected ? `2px solid ${pinColor}` : 'none',
              }}
            >
              <span
                className="w-3.5 h-3.5 rounded-full flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--mb-surface)',
                  boxShadow: `0 0 0 2px ${pinColor}`,
                }}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: pinColor }}
                />
              </span>
            </button>
          </div>
        );
      })}
    </div>
  );
};
