/// <reference types="google.maps" />
import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  InfoWindow,
  useMap,
  useApiLoadingStatus,
  APILoadingStatus,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import {
  MapPin,
  Navigation,
  ShieldCheck,
  ExternalLink,
  Maximize2,
  AlertTriangle,
  Zap,
  Tag,
} from 'lucide-react';
import { Deal, Store as StoreType } from '../types';
import { playSound } from '../utils/sound';

const GOOGLE_MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

export const REGION_CENTERS: Record<string, { lat: number; lng: number; zoom: number }> = {
  'Barcha viloyatlar': { lat: 41.0, lng: 66.5, zoom: 6 },
  'Toshkent shahri': { lat: 41.3111, lng: 69.2797, zoom: 12 },
  'Toshkent viloyati': { lat: 41.25, lng: 69.5, zoom: 10 },
  Samarqand: { lat: 39.6542, lng: 66.9597, zoom: 12 },
  Buxoro: { lat: 39.7681, lng: 64.4556, zoom: 12 },
  "Farg'ona": { lat: 40.3864, lng: 71.7864, zoom: 12 },
  Andijon: { lat: 40.7821, lng: 72.3442, zoom: 12 },
  Namangan: { lat: 40.9983, lng: 71.6726, zoom: 12 },
  Qashqadaryo: { lat: 38.8606, lng: 65.7891, zoom: 11 },
  Surxondaryo: { lat: 37.2242, lng: 67.2783, zoom: 11 },
  Xorazm: { lat: 41.5504, lng: 60.6315, zoom: 11 },
  Navoiy: { lat: 40.0844, lng: 65.3792, zoom: 11 },
  Jizzax: { lat: 40.1158, lng: 67.8422, zoom: 11 },
  Sirdaryo: { lat: 40.4897, lng: 68.7842, zoom: 11 },
  "Qoraqalpog'iston": { lat: 42.4602, lng: 59.6166, zoom: 10 },
};

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2?: number,
  lon2?: number
): number {
  if (typeof lat2 !== 'number' || typeof lon2 !== 'number' || Number.isNaN(lat2) || Number.isNaN(lon2)) {
    return 1.2;
  }
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export interface StoreMapEntry {
  store: StoreType;
  deals: Deal[];
  maxDiscount: number;
  lat: number;
  lng: number;
}

interface ChaqmoqGoogleMapProps {
  stores: StoreType[];
  deals: Deal[];
  activeRegion: string;
  activeDistrict?: string;
  userLat: number;
  userLng: number;
  useGps: boolean;
  radiusKm?: number | null;
  selectedStoreId?: string | null;
  onSelectStore?: (store: StoreType) => void;
  onSelectDeal?: (deal: Deal) => void;
  onRequestGps?: () => void;
  className?: string;
}

interface StoreMarkerProps {
  entry: StoreMapEntry;
  isSelected: boolean;
  zIndex: number;
  onMarkerSelect: (entry: StoreMapEntry, marker: google.maps.marker.AdvancedMarkerElement) => void;
}

const StoreMarkerPin: React.FC<StoreMarkerProps> = ({
  entry,
  isSelected,
  zIndex,
  onMarkerSelect,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const shortName = entry.store.name.split('—')[0].trim();

  return (
    <AdvancedMarker
      ref={markerRef}
      position={{ lat: entry.lat, lng: entry.lng }}
      zIndex={zIndex}
      title={`${entry.store.name} (${entry.deals.length} ta aksiya)`}
      onClick={() => {
        if (marker) {
          onMarkerSelect(entry, marker);
        }
      }}
    >
      <div
        className={`group relative flex flex-col items-center cursor-pointer transition-transform duration-150 ${
          isSelected ? 'scale-110' : 'hover:scale-105'
        }`}
      >
        <div
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl shadow-lg border-2 text-xs font-black whitespace-nowrap transition-colors ${
            isSelected
              ? 'bg-amber-500 text-neutral-950 border-white ring-2 ring-amber-400/60'
              : 'bg-[#0C0D0E] text-white border-[#D9B382] hover:bg-neutral-900'
          }`}
        >
          <span
            className={`px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums ${
              isSelected ? 'bg-[#0C0D0E] text-amber-400' : 'bg-rose-600 text-white'
            }`}
          >
            {entry.maxDiscount > 0 ? `-${entry.maxDiscount}%` : 'AKSIYA'}
          </span>
          <span className="max-w-[110px] truncate">{shortName}</span>
          {entry.deals.length > 0 && (
            <span
              className={`text-[10px] px-1 rounded-md tabular-nums ${
                isSelected ? 'bg-amber-950/15 text-neutral-950' : 'bg-white/15 text-amber-300'
              }`}
            >
              {entry.deals.length}
            </span>
          )}
        </div>
        <div
          className={`w-2.5 h-2.5 rotate-45 -mt-1.5 border-r-2 border-b-2 ${
            isSelected ? 'bg-amber-500 border-white' : 'bg-[#0C0D0E] border-[#D9B382]'
          }`}
        />
      </div>
    </AdvancedMarker>
  );
};

interface GpsRadiusCircleProps {
  center: { lat: number; lng: number };
  radiusKm?: number | null;
  visible: boolean;
}

const GpsRadiusCircle: React.FC<GpsRadiusCircleProps> = ({ center, radiusKm, visible }) => {
  const map = useMap();

  useEffect(() => {
    if (!map || !visible || !radiusKm || radiusKm <= 0) return;
    const mapsApi = (window as unknown as { google?: typeof google }).google?.maps;
    if (!mapsApi?.Circle) return;

    const circle = new mapsApi.Circle({
      map,
      center,
      radius: radiusKm * 1000,
      strokeColor: '#D97706',
      strokeOpacity: 0.9,
      strokeWeight: 2,
      fillColor: '#F59E0B',
      fillOpacity: 0.14,
      clickable: false,
    });

    return () => {
      circle.setMap(null);
    };
  }, [map, center.lat, center.lng, radiusKm, visible]);

  return null;
};

interface MapCameraControllerProps {
  entries: StoreMapEntry[];
  activeRegion: string;
  activeDistrict?: string;
  userLat: number;
  userLng: number;
  useGps: boolean;
  radiusKm?: number | null;
  selectedStoreId?: string | null;
  fitTrigger: number;
  gpsTrigger: number;
}

const getZoomForRadius = (radiusKm?: number | null) => {
  if (!radiusKm) return 12;
  if (radiusKm <= 1) return 14;
  if (radiusKm <= 3) return 13;
  if (radiusKm <= 5) return 12;
  return 11;
};

const MapCameraController: React.FC<MapCameraControllerProps> = ({
  entries,
  activeRegion,
  activeDistrict,
  userLat,
  userLng,
  useGps,
  radiusKm,
  selectedStoreId,
  fitTrigger,
  gpsTrigger,
}) => {
  const map = useMap();
  const prevRegionKeyRef = useRef<string>('');
  const prevGpsStateRef = useRef<string>('');

  // Pan and zoom to user GPS + radius circle when GPS turns on, radius changes, or user clicks Locate Me
  useEffect(() => {
    if (!map) return;
    const gpsKey = `${useGps}|${radiusKm ?? 'all'}|${userLat.toFixed(4)}|${userLng.toFixed(4)}|${gpsTrigger}`;
    if (useGps && prevGpsStateRef.current !== gpsKey) {
      prevGpsStateRef.current = gpsKey;
      map.panTo({ lat: userLat, lng: userLng });
      map.setZoom(getZoomForRadius(radiusKm));
    } else if (!useGps) {
      prevGpsStateRef.current = '';
    }
  }, [map, useGps, radiusKm, userLat, userLng, gpsTrigger]);

  // Fit bounds or center when region/district changes or user clicks "Fit All"
  useEffect(() => {
    if (!map) return;
    const regionKey = `${activeRegion}|${activeDistrict || ''}|${fitTrigger}`;
    if (prevRegionKeyRef.current === regionKey) return;
    prevRegionKeyRef.current = regionKey;

    if (useGps && radiusKm && fitTrigger === 0) {
      map.panTo({ lat: userLat, lng: userLng });
      map.setZoom(getZoomForRadius(radiusKm));
      return;
    }

    const mapsApi = (window as unknown as { google?: typeof google }).google?.maps;
    if (entries.length > 1 && mapsApi?.LatLngBounds) {
      const bounds = new mapsApi.LatLngBounds();
      entries.forEach((e) => bounds.extend({ lat: e.lat, lng: e.lng }));
      if (useGps) {
        bounds.extend({ lat: userLat, lng: userLng });
      }
      map.fitBounds(bounds, 56);
    } else if (entries.length === 1) {
      map.panTo({ lat: entries[0].lat, lng: entries[0].lng });
      map.setZoom(14);
    } else if (useGps) {
      map.panTo({ lat: userLat, lng: userLng });
      map.setZoom(getZoomForRadius(radiusKm));
    } else {
      const regionCenter = REGION_CENTERS[activeRegion] || REGION_CENTERS['Toshkent shahri'];
      map.panTo({ lat: regionCenter.lat, lng: regionCenter.lng });
      map.setZoom(regionCenter.zoom);
    }
  }, [map, entries, activeRegion, activeDistrict, useGps, radiusKm, userLat, userLng, fitTrigger]);

  // Gently pan when selected store changes
  useEffect(() => {
    if (!map || !selectedStoreId) return;
    const target = entries.find((e) => e.store.id === selectedStoreId);
    if (target) {
      map.panTo({ lat: target.lat, lng: target.lng });
      const currentZoom = map.getZoom() ?? 10;
      if (currentZoom < 12) {
        map.setZoom(13);
      }
    }
  }, [map, selectedStoreId, entries]);

  return null;
};

const MapInner: React.FC<ChaqmoqGoogleMapProps> = ({
  stores,
  deals,
  activeRegion,
  activeDistrict,
  userLat,
  userLng,
  useGps,
  radiusKm = null,
  selectedStoreId,
  onSelectStore,
  onSelectDeal,
  onRequestGps,
}) => {
  const loadingStatus = useApiLoadingStatus();
  const [infoEntry, setInfoEntry] = useState<StoreMapEntry | null>(null);
  const [infoAnchor, setInfoAnchor] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [gpsTrigger, setGpsTrigger] = useState(0);

  // Build unified store entries with active deals and coordinates
  const entries = useMemo<StoreMapEntry[]>(() => {
    const list: StoreMapEntry[] = [];
    const seenStoreIds = new Set<string>();

    stores.forEach((store) => {
      const fallback = REGION_CENTERS[store.region || 'Toshkent shahri'] || REGION_CENTERS['Toshkent shahri'];
      const lat = typeof store.lat === 'number' && !Number.isNaN(store.lat) ? store.lat : fallback.lat;
      const lng = typeof store.lng === 'number' && !Number.isNaN(store.lng) ? store.lng : fallback.lng;
      const storeDeals = deals.filter(
        (d) => d.storeId === store.id || d.storeName === store.name
      );
      const maxDiscount = storeDeals.reduce(
        (max, d) => Math.max(max, d.discountPercent || 0),
        0
      );
      seenStoreIds.add(store.id);
      list.push({ store, deals: storeDeals, maxDiscount, lat, lng });
    });

    // Include deals whose store isn't in `stores`
    deals.forEach((deal) => {
      const alreadyMatched = list.some(
        (e) => e.store.id === deal.storeId || e.store.name === deal.storeName
      );
      if (!alreadyMatched && !seenStoreIds.has(deal.storeId)) {
        const fallback =
          REGION_CENTERS[deal.region || 'Toshkent shahri'] || REGION_CENTERS['Toshkent shahri'];
        const lat = typeof deal.lat === 'number' && !Number.isNaN(deal.lat) ? deal.lat : fallback.lat;
        const lng = typeof deal.lng === 'number' && !Number.isNaN(deal.lng) ? deal.lng : fallback.lng;
        const syntheticStore: StoreType = {
          id: deal.storeId || `synthetic-${deal.id}`,
          name: deal.storeName,
          category: deal.category,
          phone: deal.storePhone,
          region: deal.region,
          district: deal.district,
          address: deal.storeAddress,
          lat,
          lng,
          isVerified: deal.isVerifiedStore,
          logoUrl: deal.imageUrl,
          rating: 4.9,
          reviewsCount: 42,
          hasVip: Boolean(deal.isVipTop),
          hasBanner: false,
        };
        const matchingDeals = deals.filter(
          (d) => d.storeId === deal.storeId || d.storeName === deal.storeName
        );
        const maxDiscount = matchingDeals.reduce(
          (max, d) => Math.max(max, d.discountPercent || 0),
          0
        );
        seenStoreIds.add(syntheticStore.id);
        list.push({
          store: syntheticStore,
          deals: matchingDeals,
          maxDiscount,
          lat,
          lng,
        });
      }
    });

    // Sort by descending latitude so southern markers naturally layer above northern ones
    return list.sort((a, b) => b.lat - a.lat);
  }, [stores, deals]);

  const initialRegion = REGION_CENTERS[activeRegion] || REGION_CENTERS['Toshkent shahri'];
  const defaultCenter = useGps
    ? { lat: userLat, lng: userLng }
    : entries.length === 1
    ? { lat: entries[0].lat, lng: entries[0].lng }
    : { lat: initialRegion.lat, lng: initialRegion.lng };

  const handleMarkerSelect = useCallback(
    (entry: StoreMapEntry, marker: google.maps.marker.AdvancedMarkerElement) => {
      playSound('click');
      setInfoEntry(entry);
      setInfoAnchor(marker);
      onSelectStore?.(entry.store);
    },
    [onSelectStore]
  );

  // Close InfoWindow if active store gets filtered out
  useEffect(() => {
    if (infoEntry && !entries.some((e) => e.store.id === infoEntry.store.id)) {
      setInfoEntry(null);
      setInfoAnchor(null);
    }
  }, [entries, infoEntry]);

  if (loadingStatus === APILoadingStatus.FAILED || loadingStatus === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-neutral-100 p-6 text-center space-y-2">
        <AlertTriangle className="w-8 h-8 text-amber-600" />
        <p className="text-sm font-black text-neutral-900">Xaritani yuklab bo'lmadi</p>
        <p className="text-xs text-neutral-600 max-w-sm">
          Internet aloqasini yoki Google Maps API kaliti sozlamalarini tekshirib ko'ring.
        </p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full" style={{ minHeight: '280px' }}>
      <GoogleMap
        defaultCenter={defaultCenter}
        defaultZoom={useGps ? getZoomForRadius(radiusKm) : initialRegion.zoom}
        mapId="DEMO_MAP_ID"
        gestureHandling="greedy"
        streetViewControl={false}
        mapTypeControl={false}
        fullscreenControl={false}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
        onClick={() => setInfoEntry(null)}
      >
        <MapCameraController
          entries={entries}
          activeRegion={activeRegion}
          activeDistrict={activeDistrict}
          userLat={userLat}
          userLng={userLng}
          useGps={useGps}
          radiusKm={radiusKm}
          selectedStoreId={selectedStoreId}
          fitTrigger={fitTrigger}
          gpsTrigger={gpsTrigger}
        />

        <GpsRadiusCircle
          center={{ lat: userLat, lng: userLng }}
          radiusKm={radiusKm}
          visible={useGps && Boolean(radiusKm)}
        />

        {/* User Live GPS Location Pin */}
        <AdvancedMarker
          position={{ lat: userLat, lng: userLng }}
          zIndex={900}
          title={useGps ? 'Sizning jonli GPS joylashuvingiz' : 'Markaziy nuqta'}
        >
          <div className="flex flex-col items-center pointer-events-none">
            <div className="bg-[#0C0D0E] text-white text-[10px] font-black px-2 py-0.5 rounded-lg shadow-md border border-[#D9B382]/60 mb-1 whitespace-nowrap">
              {useGps ? '📍 Siz shu yerdasiz' : '📍 Sizning hududingiz'}
            </div>
            <div className="relative flex items-center justify-center">
              <span className="w-7 h-7 rounded-full bg-sky-500/25 flex items-center justify-center">
                <span className="w-4 h-4 rounded-full bg-sky-600 border-2 border-white shadow-md" />
              </span>
            </div>
          </div>
        </AdvancedMarker>

        {/* Store & Active Deal Pins */}
        {entries.map((entry, idx) => {
          const isSelected =
            selectedStoreId === entry.store.id || infoEntry?.store.id === entry.store.id;
          return (
            <StoreMarkerPin
              key={entry.store.id}
              entry={entry}
              isSelected={isSelected}
              zIndex={isSelected ? 1000 : idx + 1}
              onMarkerSelect={handleMarkerSelect}
            />
          );
        })}

        {/* InfoWindow anchored to clicked store marker */}
        {infoEntry && infoAnchor && (
          <InfoWindow
            anchor={infoAnchor}
            maxWidth={300}
            onCloseClick={() => {
              setInfoEntry(null);
              setInfoAnchor(null);
            }}
          >
            <div className="p-1 text-neutral-900 space-y-2 min-w-[230px]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded-md inline-block">
                    {infoEntry.store.category}
                  </span>
                  <h4 className="font-black text-xs text-neutral-950 mt-1 flex items-center gap-1">
                    <span>{infoEntry.store.name}</span>
                    {infoEntry.store.isVerified && (
                      <ShieldCheck className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    )}
                  </h4>
                </div>
                <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded-md shrink-0 tabular-nums">
                  ~{haversineDistanceKm(userLat, userLng, infoEntry.lat, infoEntry.lng).toFixed(1)} km
                </span>
              </div>

              <p className="text-[11px] text-neutral-600 flex items-start gap-1">
                <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                <span>{infoEntry.store.address}</span>
              </p>

              {infoEntry.deals.length > 0 ? (
                <div className="space-y-1.5 pt-1 border-t border-neutral-100">
                  <p className="text-[10px] font-bold text-neutral-500 flex items-center gap-1">
                    <Tag className="w-3 h-3 text-amber-600" />
                    <span>Faol aksiyalar ({infoEntry.deals.length} ta):</span>
                  </p>
                  {infoEntry.deals.slice(0, 2).map((deal) => (
                    <div
                      key={deal.id}
                      className="flex items-center justify-between gap-2 bg-neutral-50 p-1.5 rounded-lg border border-neutral-200"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-bold text-neutral-900 truncate">
                          {deal.title}
                        </p>
                        <p className="text-[10px] font-black text-amber-700 tabular-nums">
                          {deal.discountPrice.toLocaleString()} so'm (-{deal.discountPercent}%)
                        </p>
                      </div>
                      {onSelectDeal && (
                        <button
                          type="button"
                          onClick={() => onSelectDeal(deal)}
                          className="px-2 py-1 bg-[#0C0D0E] hover:bg-neutral-800 text-amber-400 rounded-md text-[10px] font-black shrink-0 cursor-pointer flex items-center gap-0.5"
                        >
                          <Zap className="w-2.5 h-2.5" />
                          <span>Band</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-neutral-500 italic">
                  Bu do'konda hozircha faol aksiya yo'q.
                </p>
              )}

              <div className="pt-1 border-t border-neutral-100 flex items-center justify-between gap-2">
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${infoEntry.lat},${infoEntry.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-700 hover:text-sky-900 hover:underline"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Marshrut (Google Maps)</span>
                </a>
                {infoEntry.deals[0] && onSelectDeal && (
                  <button
                    type="button"
                    onClick={() => onSelectDeal(infoEntry.deals[0])}
                    className="text-[11px] font-black text-[#0C0D0E] hover:text-amber-700 cursor-pointer"
                  >
                    Band qilish →
                  </button>
                )}
              </div>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      {/* Top-Left Live Status Overlay */}
      <div className="pointer-events-none absolute top-3 left-3 z-10 flex items-center gap-2">
        <div className="bg-[#0C0D0E]/90 backdrop-blur-md text-white px-3 py-1.5 rounded-xl border border-[#D9B382]/30 shadow-lg flex items-center gap-2 text-[11px] font-bold">
          <span className={`w-2 h-2 rounded-full ${useGps ? 'bg-emerald-400' : 'bg-amber-400'}`} />
          <span>
            {useGps && radiusKm ? `${radiusKm} km radius • ` : ''}
            {entries.length} ta do'kon • {deals.length} ta aksiya
          </span>
        </div>
      </div>

      {/* Top-Right Quick Map Controls */}
      <div className="absolute top-3 right-3 z-10 flex flex-col gap-2">
        {onRequestGps && (
          <button
            type="button"
            onClick={() => {
              onRequestGps();
              setGpsTrigger((n) => n + 1);
            }}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black shadow-lg border transition-all cursor-pointer ${
              useGps
                ? 'bg-amber-500 text-neutral-950 border-white'
                : 'bg-white text-neutral-900 border-neutral-200 hover:bg-neutral-50'
            }`}
            title="Mening GPS joylashuvimga markazlashtirish"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Mening joylashuvim</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setFitTrigger((n) => n + 1);
            playSound('click');
          }}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white/95 hover:bg-white text-neutral-800 border border-neutral-200 shadow-lg transition-all cursor-pointer"
          title="Barcha do'konlarni xaritada ko'rish"
        >
          <Maximize2 className="w-3.5 h-3.5 text-amber-600" />
          <span className="hidden sm:inline">Barchasini ko'rish</span>
        </button>
      </div>
    </div>
  );
};

export const ChaqmoqGoogleMap: React.FC<ChaqmoqGoogleMapProps> = (props) => {
  if (!GOOGLE_MAPS_API_KEY) {
    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center bg-neutral-100 p-6 text-center space-y-2 ${
          props.className || ''
        }`}
        style={{ minHeight: '280px' }}
      >
        <MapPin className="w-8 h-8 text-amber-600" />
        <p className="text-sm font-black text-neutral-900">Google Maps API kaliti sozlanmagan</p>
        <p className="text-xs text-neutral-600 max-w-sm">
          Xarita ishlashi uchun <code>VITE_GOOGLE_MAPS_API_KEY</code> muhit o'zgaruvchisini kiriting.
        </p>
      </div>
    );
  }

  return (
    <div className={`w-full h-full ${props.className || ''}`} style={{ minHeight: '280px' }}>
      <APIProvider apiKey={GOOGLE_MAPS_API_KEY} language="uz" region="UZ" libraries={['marker']}>
        <MapInner {...props} />
      </APIProvider>
    </div>
  );
};
