import { env } from '../../config/env.js';
import {
  CoordinatePoint,
  DeliveryRecord,
  DeliveryZoneCluster,
  MappingServiceStatus,
  OptimizedDeliveryStop,
  RouteOptimizationResult,
  UnclusteredDeliveryStop,
} from './types.js';

export interface MappingDistanceProvider {
  providerName: string;
  computeDistanceKm(origin: CoordinatePoint, destination: CoordinatePoint): Promise<number>;
}

export interface OptimizeDeliveriesInput {
  branchId: string;
  branchName?: string;
  originAddress?: string;
  originPincode?: string;
  originCoordinates?: CoordinatePoint;
  deliveries: DeliveryRecord[];
  coordinatesByDeliveryId?: Record<string, CoordinatePoint>;
  groupRadiusKm?: number;
  mappingProvider?: MappingDistanceProvider;
}

interface ParsedAddress {
  raw: string;
  pincode: string | null;
  locality: string | null;
  city: string | null;
  reliableForGrouping: boolean;
  reasonIfUnreliable?: string;
}

const EARTH_RADIUS_KM = 6371;

export function calculateHaversineKm(a: CoordinatePoint, b: CoordinatePoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  const distance = 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
  return Math.round(distance * 100) / 100;
}

function isValidCoordinate(pt?: CoordinatePoint): pt is CoordinatePoint {
  return (
    !!pt &&
    typeof pt.lat === 'number' &&
    typeof pt.lng === 'number' &&
    Number.isFinite(pt.lat) &&
    Number.isFinite(pt.lng) &&
    pt.lat >= -90 &&
    pt.lat <= 90 &&
    pt.lng >= -180 &&
    pt.lng <= 180
  );
}

/**
 * Extracts postal code and structured locality tokens from real address strings.
 * Marks vague or placeholder strings as unreliable so they are never forced into fake sequences.
 */
export function parseDeliveryAddress(rawAddress: string): ParsedAddress {
  const raw = (rawAddress || '').trim();
  if (raw.length < 8) {
    return {
      raw,
      pincode: null,
      locality: null,
      city: null,
      reliableForGrouping: false,
      reasonIfUnreliable: 'Address is too short or missing locality/pincode details.',
    };
  }

  const pinMatch = raw.match(/\b(\d{6})\b/);
  const pincode = pinMatch ? pinMatch[1] : null;

  const segments = raw
    .split(',')
    .map((s) => s.replace(/\b\d{6}\b/g, '').trim())
    .filter((s) => s.length >= 2);

  const city = segments.length >= 2 ? segments[segments.length - 1] : null;
  const locality =
    segments.length >= 3
      ? segments[segments.length - 2]
      : segments.length === 2
        ? segments[0]
        : segments[0] || null;

  if (!pincode && segments.length < 2) {
    return {
      raw,
      pincode: null,
      locality,
      city,
      reliableForGrouping: false,
      reasonIfUnreliable: 'Insufficient reliable address components (missing pincode and area/city delimiter).',
    };
  }

  return {
    raw,
    pincode,
    locality,
    city,
    reliableForGrouping: true,
  };
}

function normalizeZoneToken(value?: string | null): string {
  return (value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export class DeliveryRouteOptimizerService {
  /**
   * Truthfully evaluates whether external mapping / distance estimation is configured.
   */
  getMappingServiceStatus(customProvider?: MappingDistanceProvider): MappingServiceStatus {
    if (customProvider) {
      return {
        configured: true,
        provider: customProvider.providerName,
        distanceEstimationAvailable: true,
        liveTrackingAvailable: false,
        etaGenerated: false,
        reason: `Mapping distance estimator active via configured provider (${customProvider.providerName}).`,
      };
    }

    const provider = env.MAP_SERVICE_PROVIDER;
    const hasEndpointOrKey =
      provider === 'osrm'
        ? Boolean(env.MAP_SERVICE_BASE_URL)
        : provider !== 'none' && Boolean(env.MAP_SERVICE_API_KEY);

    if (provider !== 'none' && hasEndpointOrKey) {
      return {
        configured: true,
        provider: provider.toUpperCase(),
        distanceEstimationAvailable: true,
        liveTrackingAvailable: false,
        etaGenerated: false,
        reason: `Configured external mapping service: ${provider.toUpperCase()}.`,
      };
    }

    return {
      configured: false,
      provider: provider === 'none' ? 'NONE' : provider.toUpperCase(),
      distanceEstimationAvailable: false,
      liveTrackingAvailable: false,
      etaGenerated: false,
      reason:
        'External mapping service is not configured (set MAP_SERVICE_PROVIDER and credentials). No distances, live GPS locations, or delivery ETAs are fabricated.',
    };
  }

  private async estimateDistanceKm(
    from: CoordinatePoint,
    to: CoordinatePoint,
    customProvider?: MappingDistanceProvider
  ): Promise<number> {
    if (customProvider) {
      const dist = await customProvider.computeDistanceKm(from, to);
      return Math.round(dist * 100) / 100;
    }

    if (
      env.MAP_SERVICE_PROVIDER === 'osrm' &&
      env.MAP_SERVICE_BASE_URL
    ) {
      try {
        const base = env.MAP_SERVICE_BASE_URL.replace(/\/+$/, '');
        const url = `${base}/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=false`;
        const response = await fetch(url);
        if (response.ok) {
          const data: any = await response.json();
          const meters = data?.routes?.[0]?.distance;
          if (typeof meters === 'number' && Number.isFinite(meters)) {
            return Math.round((meters / 1000) * 100) / 100;
          }
        }
      } catch {
        // Fallback to exact geometric Haversine between verified coordinates
      }
    }

    return calculateHaversineKm(from, to);
  }

  /**
   * Optimizes sequence and groups nearby deliveries using only reliable address/coordinate data.
   * Never invents live rider coordinates or delivery ETA estimates.
   */
  async optimize(input: OptimizeDeliveriesInput): Promise<RouteOptimizationResult> {
    const groupRadiusKm = input.groupRadiusKm && input.groupRadiusKm > 0 ? input.groupRadiusKm : 3;
    const mappingStatus = this.getMappingServiceStatus(input.mappingProvider);
    const coordsMap = input.coordinatesByDeliveryId || {};
    const hasOriginCoord = isValidCoordinate(input.originCoordinates);

    const parsedStops = input.deliveries.map((del) => {
      const parsed = parseDeliveryAddress(del.deliveryAddress);
      const coord = coordsMap[del.id];
      return {
        delivery: del,
        parsed,
        coord: isValidCoordinate(coord) ? coord : undefined,
      };
    });

    const unclusteredStops: UnclusteredDeliveryStop[] = [];
    const eligibleStops = parsedStops.filter((item) => {
      if (!item.parsed.reliableForGrouping && !item.coord) {
        unclusteredStops.push({
          deliveryId: item.delivery.id,
          orderId: item.delivery.orderId,
          orderNumber: item.delivery.orderNumber,
          deliveryAddress: item.delivery.deliveryAddress,
          reason:
            item.parsed.reasonIfUnreliable ||
            'Insufficient reliable address or map coordinate data.',
        });
        return false;
      }
      return true;
    });

    const allHaveCoords =
      hasOriginCoord && eligibleStops.length > 0 && eligibleStops.every((s) => Boolean(s.coord));

    // Distance matrix optimization when a configured mapping provider OR verified coordinate set exists
    if (allHaveCoords && (mappingStatus.configured || hasOriginCoord)) {
      const effectiveMappingStatus: MappingServiceStatus = mappingStatus.configured
        ? mappingStatus
        : {
            ...mappingStatus,
            distanceEstimationAvailable: true,
            reason:
              'Estimated straight-line route distances computed from verified delivery & branch coordinates. No live GPS telemetry or ETAs are invented.',
          };

      const remaining = [...eligibleStops];
      const ordered: OptimizedDeliveryStop[] = [];
      let currentCoord = input.originCoordinates!;
      let cumulativeKm = 0;

      while (remaining.length > 0) {
        let bestIdx = 0;
        let bestDist = Infinity;

        for (let i = 0; i < remaining.length; i++) {
          const dist = await this.estimateDistanceKm(
            currentCoord,
            remaining[i].coord!,
            input.mappingProvider
          );
          if (dist < bestDist) {
            bestDist = dist;
            bestIdx = i;
          }
        }

        const chosen = remaining.splice(bestIdx, 1)[0];
        cumulativeKm = Math.round((cumulativeKm + bestDist) * 100) / 100;
        currentCoord = chosen.coord!;

        ordered.push({
          sequence: ordered.length + 1,
          deliveryId: chosen.delivery.id,
          orderId: chosen.delivery.orderId,
          orderNumber: chosen.delivery.orderNumber,
          customerName: chosen.delivery.customerName,
          deliveryAddress: chosen.delivery.deliveryAddress,
          status: chosen.delivery.status,
          pincode: chosen.parsed.pincode,
          locality: chosen.parsed.locality,
          clusterId: '',
          distanceFromPreviousKm: bestDist,
          cumulativeDistanceKm: cumulativeKm,
          estimatedEtaMinutes: null,
        });
      }

      // Group consecutive stops within groupRadiusKm or shared pincode
      const clusters: DeliveryZoneCluster[] = [];
      for (const stop of ordered) {
        const lastCluster = clusters[clusters.length - 1];
        const canMerge =
          lastCluster &&
          ((stop.distanceFromPreviousKm !== null && stop.distanceFromPreviousKm <= groupRadiusKm) ||
            (lastCluster.pincode && stop.pincode && lastCluster.pincode === stop.pincode));

        if (canMerge) {
          stop.clusterId = lastCluster.clusterId;
          lastCluster.stops.push(stop);
          lastCluster.stopCount = lastCluster.stops.length;
        } else {
          const clusterId = `zone_${clusters.length + 1}`;
          stop.clusterId = clusterId;
          const labelParts = [stop.locality || 'Nearby Sector', stop.pincode].filter(Boolean);
          clusters.push({
            clusterId,
            label: labelParts.join(' • ') || `Delivery Zone ${clusters.length + 1}`,
            pincode: stop.pincode,
            stopCount: 1,
            stops: [stop],
          });
        }
      }

      return {
        branchId: input.branchId,
        branchName: input.branchName,
        originAddress: input.originAddress,
        generatedAt: new Date().toISOString(),
        mappingService: effectiveMappingStatus,
        etaPolicy:
          'Live rider GPS locations and delivery ETAs are not invented. Distances are computed strictly from verified coordinates or configured mapping services.',
        totalStopsConsidered: input.deliveries.length,
        optimizedCount: ordered.length,
        totalEstimatedDistanceKm: cumulativeKm,
        clusters,
        optimizedSequence: ordered,
        unclusteredStops,
      };
    }

    // Reliable Postal-Zone & Locality Clustering (when mapping coordinates/API are unavailable)
    const originPin =
      input.originPincode ||
      (input.originAddress ? parseDeliveryAddress(input.originAddress).pincode : null);

    const clusterMap = new Map<string, DeliveryZoneCluster>();

    for (const item of eligibleStops) {
      const pin = item.parsed.pincode;
      const zoneKey = pin
        ? `pin:${pin}`
        : `area:${normalizeZoneToken(item.parsed.city || item.parsed.locality || 'general')}`;

      if (!clusterMap.has(zoneKey)) {
        const label = pin
          ? `${item.parsed.locality ? `${item.parsed.locality} (${pin})` : `PIN ${pin}`}`
          : item.parsed.locality || item.parsed.city || 'Area Cluster';
        clusterMap.set(zoneKey, {
          clusterId: zoneKey,
          label,
          pincode: pin,
          stopCount: 0,
          stops: [],
        });
      }

      const cluster = clusterMap.get(zoneKey)!;
      cluster.stops.push({
        sequence: 0,
        deliveryId: item.delivery.id,
        orderId: item.delivery.orderId,
        orderNumber: item.delivery.orderNumber,
        customerName: item.delivery.customerName,
        deliveryAddress: item.delivery.deliveryAddress,
        status: item.delivery.status,
        pincode: pin,
        locality: item.parsed.locality,
        clusterId: zoneKey,
        distanceFromPreviousKm: null,
        cumulativeDistanceKm: null,
        estimatedEtaMinutes: null,
      });
      cluster.stopCount = cluster.stops.length;
    }

    // Order clusters: branch's own pincode first, then ascending numerical proximity of pincode, then named areas
    const clusters = Array.from(clusterMap.values()).sort((a, b) => {
      if (originPin && a.pincode === originPin && b.pincode !== originPin) return -1;
      if (originPin && b.pincode === originPin && a.pincode !== originPin) return 1;
      if (originPin && a.pincode && b.pincode) {
        return Math.abs(Number(a.pincode) - Number(originPin)) - Math.abs(Number(b.pincode) - Number(originPin));
      }
      if (a.pincode && !b.pincode) return -1;
      if (!a.pincode && b.pincode) return 1;
      return a.label.localeCompare(b.label);
    });

    const optimizedSequence: OptimizedDeliveryStop[] = [];
    for (const cluster of clusters) {
      cluster.stops.sort((a, b) =>
        normalizeZoneToken(a.deliveryAddress).localeCompare(normalizeZoneToken(b.deliveryAddress))
      );
      for (const stop of cluster.stops) {
        stop.sequence = optimizedSequence.length + 1;
        optimizedSequence.push(stop);
      }
    }

    return {
      branchId: input.branchId,
      branchName: input.branchName,
      originAddress: input.originAddress,
      generatedAt: new Date().toISOString(),
      mappingService: mappingStatus,
      etaPolicy:
        'Live rider GPS locations and delivery ETAs are not invented. Route distances remain null until a mapping service is configured or verified coordinates are available.',
      totalStopsConsidered: input.deliveries.length,
      optimizedCount: optimizedSequence.length,
      totalEstimatedDistanceKm: null,
      clusters,
      optimizedSequence,
      unclusteredStops,
    };
  }
}

export const deliveryRouteOptimizerService = new DeliveryRouteOptimizerService();
