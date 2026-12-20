import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { LocateFixed, MapPin, Search, X } from 'lucide-react';
import { clsx } from 'clsx';
import { pharmacyApi } from '@/services/api/pharmacyApi';
import { inventoryApi } from '@/services/api/inventoryApi';
import { isMockMode } from '@/services/api/client';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ErrorState';
import { Branch, Inventory } from '@/types';
import {
  DEFAULT_USER_LOCATION,
  GeoPoint,
  MapPharmacyItem,
  estimateEtaMinutes,
  isBranchOpenNow,
  projectBranchesToMap,
  shortBranchName,
} from '@/utils/mapGeometry';
import { PharmacyMap } from './PharmacyMap';
import { PharmacyList } from './PharmacyList';
import { SelectedPharmacyCard } from './SelectedPharmacyCard';

export const LandingHero: React.FC = () => {
  const navigate = useNavigate();
  const { setSelectedBranch } = useCart();
  const { showToast } = useToast();

  const [branches, setBranches] = useState<Branch[]>([]);
  const [inventory, setInventory] = useState<Inventory[]>([]);
  const [mockFlag, setMockFlag] = useState<boolean>(isMockMode());
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [rawQuery, setRawQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [openNowOnly, setOpenNowOnly] = useState(false);
  const [deliveryOnly, setDeliveryOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [userLocation, setUserLocation] = useState<GeoPoint>({
    lat: DEFAULT_USER_LOCATION.lat,
    lng: DEFAULT_USER_LOCATION.lng,
  });
  const [userLabel, setUserLabel] = useState<string>(DEFAULT_USER_LOCATION.label);
  const [locating, setLocating] = useState(false);

  // 250ms search debounce
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(rawQuery.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [rawQuery]);

  const loadNetworkData = useCallback(async () => {
    setLoading(true);
    setError(null);
    setMockFlag(isMockMode());
    try {
      const [branchList, invList] = await Promise.all([
        pharmacyApi.getBranches(),
        inventoryApi.getInventory().catch(() => [] as Inventory[]),
      ]);
      const safeBranches = Array.isArray(branchList) ? branchList : [];
      setBranches(safeBranches);
      setInventory(Array.isArray(invList) ? invList : []);
      if (safeBranches.length > 0) {
        setSelectedId((prev) =>
          prev && safeBranches.some((b) => b.id === prev) ? prev : safeBranches[0].id
        );
      } else {
        setSelectedId(null);
      }
    } catch (err: any) {
      setBranches([]);
      setInventory([]);
      setError(
        err?.message ||
          'Unable to load nearby pharmacies. Please verify your connection or switch data source mode.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNetworkData();
    const onModeChange = () => {
      loadNetworkData();
    };
    window.addEventListener('medbazar:mock-mode-changed', onModeChange);
    return () => window.removeEventListener('medbazar:mock-mode-changed', onModeChange);
  }, [loadNetworkData]);

  // Build projected MapPharmacyItems enriched with real in-stock inventory
  const allMapItems: MapPharmacyItem[] = useMemo(() => {
    const projected = projectBranchesToMap(branches, userLocation);
    const invByBranch = new Map<string, string[]>();

    inventory.forEach((inv) => {
      if ((inv.quantity ?? 0) <= 0) return;
      const medName = inv.medicine?.name;
      if (!medName) return;
      const list = invByBranch.get(inv.branchId) || [];
      if (!list.includes(medName)) list.push(medName);
      invByBranch.set(inv.branchId, list);
    });

    const q = debouncedQuery.toLowerCase();

    return projected
      .map(({ branch, mapX, mapY, distanceKm, distanceIsEstimated }) => {
        const meds = invByBranch.get(branch.id) || [];
        const matchedMeds = q
          ? meds.filter((m) => m.toLowerCase().includes(q))
          : [];

        return {
          branch,
          name: shortBranchName(branch),
          address: branch.address,
          city: branch.city,
          isOpen: isBranchOpenNow(branch.operatingHours, branch.status),
          supportsDelivery: branch.supportsDelivery !== false,
          distanceKm,
          distanceIsEstimated,
          etaMinutes: estimateEtaMinutes(distanceKm),
          mapX,
          mapY,
          inStockMedicines: meds,
          matchedMedicines: matchedMeds,
        };
      })
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [branches, inventory, userLocation, debouncedQuery]);

  // Apply search & filter chips
  const filteredItems = useMemo(() => {
    const q = debouncedQuery.toLowerCase();
    return allMapItems.filter((item) => {
      if (openNowOnly && !item.isOpen) return false;
      if (deliveryOnly && !item.supportsDelivery) return false;
      if (!q) return true;
      const matchesName =
        item.name.toLowerCase().includes(q) ||
        item.branch.name.toLowerCase().includes(q) ||
        (item.city || '').toLowerCase().includes(q) ||
        (item.address || '').toLowerCase().includes(q);
      const matchesMed = item.matchedMedicines.length > 0;
      return matchesName || matchesMed;
    });
  }, [allMapItems, openNowOnly, deliveryOnly, debouncedQuery]);

  // Keep selectedId pointing to a visible pharmacy when filters change
  useEffect(() => {
    if (filteredItems.length === 0) return;
    if (!selectedId || !filteredItems.some((i) => i.branch.id === selectedId)) {
      setSelectedId(filteredItems[0].branch.id);
    }
  }, [filteredItems, selectedId]);

  const selectedPharmacy =
    filteredItems.find((i) => i.branch.id === selectedId) || filteredItems[0] || null;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setDebouncedQuery(rawQuery.trim());
  };

  const handleUseMyLocation = () => {
    if (!('geolocation' in navigator)) {
      showToast('Location unavailable', 'Browser geolocation is not supported on this device.', 'warning');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setUserLabel('Current location');
        setLocating(false);
        showToast('Location updated', 'Distances refreshed using your location.', 'success');
      },
      () => {
        setLocating(false);
        showToast('Location denied', 'Using default city center instead.', 'info');
      },
      { timeout: 6000 }
    );
  };

  const handleOrderFromPharmacy = (item: MapPharmacyItem) => {
    setSelectedBranch(item.branch);
    navigate(`/customer?branch=${encodeURIComponent(item.branch.id)}`);
  };

  return (
    <section
      className="relative rounded-[20px] border border-line bg-map-bg overflow-hidden flex flex-col min-[901px]:block min-[901px]:min-h-[640px]"
      aria-label="Live pharmacy network map"
    >
      {/* Desktop full-bleed map background */}
      <div className="hidden min-[901px]:block absolute inset-0">
        <PharmacyMap
          pharmacies={filteredItems}
          userLocation={userLocation}
          userLabel={userLabel}
          selectedId={selectedPharmacy?.branch.id || null}
          onSelect={setSelectedId}
        />
      </div>

      {/* Left Overlay Card (stacked above map on <= 900px) */}
      <div className="relative z-20 w-full min-[901px]:w-[410px] min-[901px]:m-5 bg-surface/95 backdrop-blur-sm border-b min-[901px]:border border-line min-[901px]:rounded-2xl p-5 sm:p-6 flex flex-col gap-4 shadow-popover">
        {/* Eyebrow Pill */}
        <div className="inline-flex items-center gap-1.5 w-fit px-3 py-1 rounded-full bg-tint-lime-bg border border-accent/40 text-tint-lime-fg text-label font-medium">
          <MapPin className="w-3.5 h-3.5" strokeWidth={1.7} aria-hidden="true" />
          <span>Live pharmacy network</span>
        </div>

        {/* Headline */}
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.025em] leading-[1.12] text-ink">
            Pharmacies near you,{' '}
            <span className="mb-hero-accent">connected.</span>
          </h1>
          <p className="text-body text-ink-muted mt-2 leading-relaxed">
            Search medicines, compare nearby branches and track your order.
          </p>
        </div>

        {/* Search Input + Lime Search Button */}
        <form onSubmit={handleSearchSubmit} role="search" className="relative flex items-center gap-2 rounded-xl border border-line bg-surface-subtle p-1.5 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/25 transition-colors">
          <Search className="w-4 h-4 text-ink-subtle ml-2 shrink-0" strokeWidth={1.7} aria-hidden="true" />
          <label htmlFor="landing-pharmacy-search" className="sr-only">
            Search medicines or pharmacies
          </label>
          <input
            id="landing-pharmacy-search"
            type="text"
            value={rawQuery}
            onChange={(e) => setRawQuery(e.target.value)}
            placeholder="Search medicines or pharmacies"
            className="flex-1 min-w-0 bg-transparent text-body text-ink placeholder:text-ink-subtle focus:outline-none py-1.5"
          />
          {rawQuery && (
            <button
              type="button"
              onClick={() => {
                setRawQuery('');
                setDebouncedQuery('');
              }}
              aria-label="Clear search"
              className="p-1 text-ink-subtle hover:text-ink rounded"
            >
              <X className="w-4 h-4" strokeWidth={1.7} />
            </button>
          )}
          <Button type="submit" size="sm" className="shrink-0">
            Search
          </Button>
        </form>

        {/* Filter Chips + Data Source Label */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-pressed={openNowOnly}
              onClick={() => setOpenNowOnly((v) => !v)}
              className={clsx(
                'px-3 py-1 rounded-full text-label font-medium border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                openNowOnly
                  ? 'bg-accent text-accent-ink border-accent font-semibold'
                  : 'bg-surface text-ink-muted border-line hover:text-ink hover:border-line-strong'
              )}
            >
              Open now
            </button>
            <button
              type="button"
              aria-pressed={deliveryOnly}
              onClick={() => setDeliveryOnly((v) => !v)}
              className={clsx(
                'px-3 py-1 rounded-full text-label font-medium border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                deliveryOnly
                  ? 'bg-accent text-accent-ink border-accent font-semibold'
                  : 'bg-surface text-ink-muted border-line hover:text-ink hover:border-line-strong'
              )}
            >
              Delivery
            </button>
            <button
              type="button"
              onClick={handleUseMyLocation}
              disabled={locating}
              title="Use my current location"
              aria-label="Use my location"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-label font-medium border border-line bg-surface text-ink-muted hover:text-ink hover:border-line-strong disabled:opacity-50"
            >
              <LocateFixed className="w-3 h-3" strokeWidth={1.7} aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">Locate</span>
            </button>
          </div>
          <span className="text-label text-ink-subtle">
            {mockFlag ? 'Sample pharmacies' : 'Live branches'}
          </span>
        </div>

        {/* Scrollable Pharmacy List or Error State */}
        {error ? (
          <ErrorState
            title="Unable to load pharmacies"
            message={error}
            onRetry={loadNetworkData}
          />
        ) : (
          <PharmacyList
            pharmacies={filteredItems}
            selectedId={selectedPharmacy?.branch.id || null}
            searchQuery={debouncedQuery}
            loading={loading}
            onSelect={setSelectedId}
          />
        )}
      </div>

      {/* Desktop Bottom-Right Selected Pharmacy Card */}
      {selectedPharmacy && !error && (
        <div className="hidden min-[901px]:block absolute bottom-5 right-5 z-20">
          <SelectedPharmacyCard
            pharmacy={selectedPharmacy}
            onOrder={handleOrderFromPharmacy}
          />
        </div>
      )}

      {/* Mobile / Tablet Map (~360px tall) + Docked Selected Pharmacy Card */}
      <div className="min-[901px]:hidden flex flex-col">
        <div className="relative h-[360px] w-full">
          <PharmacyMap
            pharmacies={filteredItems}
            userLocation={userLocation}
            userLabel={userLabel}
            selectedId={selectedPharmacy?.branch.id || null}
            onSelect={setSelectedId}
          />
        </div>
        {selectedPharmacy && !error && (
          <div className="p-3 bg-map-bg border-t border-line">
            <SelectedPharmacyCard
              pharmacy={selectedPharmacy}
              onOrder={handleOrderFromPharmacy}
            />
          </div>
        )}
      </div>
    </section>
  );
};
