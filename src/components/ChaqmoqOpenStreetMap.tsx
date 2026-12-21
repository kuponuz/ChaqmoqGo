import React, { useEffect, useRef, useState, useMemo } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  MapPin,
  Navigation,
  ShieldCheck,
  ExternalLink,
  Maximize2,
  Zap,
  Tag,
  X,
} from 'lucide-react';
import { Deal, Store as StoreType } from '../types';
import { playSound } from '../utils/sound';
import {
  REGION_CENTERS,
  StoreMapEntry,
  haversineDistanceKm,
} from './ChaqmoqGoogleMap';

interface ChaqmoqOpenStreetMapProps {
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

const getZoomForRadius = (radiusKm?: number | null) => {
  if (!radiusKm) return 12;
  if (radiusKm <= 1) return 14;
  if (radiusKm <= 3) return 13;
  if (radiusKm <= 5) return 12;
  return 11;
};

const escapeHtml = (value: string): string =>
  String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const ChaqmoqOpenStreetMap: React.FC<ChaqmoqOpenStreetMapProps> = ({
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
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const radiusCircleRef = useRef<L.Circle | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const prevRegionKeyRef = useRef<string>('');
  const prevGpsKeyRef = useRef<string>('');

  const [infoEntry, setInfoEntry] = useState<StoreMapEntry | null>(null);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [gpsTrigger, setGpsTrigger] = useState(0);

  // Build unified store entries with active deals and coordinates
  const entries = useMemo<StoreMapEntry[]>(() => {
    const list: StoreMapEntry[] = [];
    const seenStoreIds = new Set<string>();

    stores.forEach((store) => {
      const fallback =
        REGION_CENTERS[store.region || 'Toshkent shahri'] || REGION_CENTERS['Toshkent shahri'];
      const lat =
        typeof store.lat === 'number' && !Number.isNaN(store.lat) ? store.lat : fallback.lat;
      const lng =
        typeof store.lng === 'number' && !Number.isNaN(store.lng) ? store.lng : fallback.lng;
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

    deals.forEach((deal) => {
      const alreadyMatched = list.some(
        (e) => e.store.id === deal.storeId || e.store.name === deal.storeName
      );
      if (!alreadyMatched && !seenStoreIds.has(deal.storeId)) {
        const fallback =
          REGION_CENTERS[deal.region || 'Toshkent shahri'] || REGION_CENTERS['Toshkent shahri'];
        const lat =
          typeof deal.lat === 'number' && !Number.isNaN(deal.lat) ? deal.lat : fallback.lat;
        const lng =
          typeof deal.lng === 'number' && !Number.isNaN(deal.lng) ? deal.lng : fallback.lng;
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

    return list.sort((a, b) => b.lat - a.lat);
  }, [stores, deals]);

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const initialRegion = REGION_CENTERS[activeRegion] || REGION_CENTERS['Toshkent shahri'];
    const startCenter: L.LatLngExpression = useGps
      ? [userLat, userLng]
      : [initialRegion.lat, initialRegion.lng];
    const startZoom = useGps ? getZoomForRadius(radiusKm) : initialRegion.zoom;

    const map = L.map(el, {
      center: startCenter,
      zoom: startZoom,
      zoomControl: false,
      attributionControl: true,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    map.on('click', () => setInfoEntry(null));
    mapRef.current = map;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(el);

    const timer = setTimeout(() => map.invalidateSize(), 150);

    return () => {
      clearTimeout(timer);
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      radiusCircleRef.current = null;
      userMarkerRef.current = null;
    };
  }, []);

  // Close popup if selected store disappears from filtered list
  useEffect(() => {
    if (infoEntry && !entries.some((e) => e.store.id === infoEntry.store.id)) {
      setInfoEntry(null);
    }
  }, [entries, infoEntry]);

  // Update user GPS marker and radius circle
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const labelText = escapeHtml(useGps ? '📍 Siz shu yerdasiz' : '📍 Sizning hududingiz');
    const userIcon = L.divIcon({
      className: 'chaqmoq-osm-user-pin',
      html: `
        <div style="display:flex;flex-direction:column;align-items:center;pointer-events:none;transform:translate(-50%,-72%);white-space:nowrap;">
          <div style="background:#0C0D0E;color:#fff;font-size:10px;font-weight:900;padding:2px 8px;border-radius:8px;border:1px solid rgba(217,179,130,0.65);box-shadow:0 4px 10px rgba(0,0,0,0.28);margin-bottom:4px;">
            ${labelText}
          </div>
          <div style="width:28px;height:28px;border-radius:9999px;background:rgba(14,165,233,0.25);display:flex;align-items:center;justify-content:center;">
            <div style="width:15px;height:15px;border-radius:9999px;background:#0284c7;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>
          </div>
        </div>
      `,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });

    if (userMarkerRef.current) {
      userMarkerRef.current.setLatLng([userLat, userLng]);
      userMarkerRef.current.setIcon(userIcon);
    } else {
      userMarkerRef.current = L.marker([userLat, userLng], {
        icon: userIcon,
        zIndexOffset: 900,
        interactive: false,
      }).addTo(map);
    }

    if (radiusCircleRef.current) {
      radiusCircleRef.current.remove();
      radiusCircleRef.current = null;
    }

    if (useGps && radiusKm && radiusKm > 0) {
      radiusCircleRef.current = L.circle([userLat, userLng], {
        radius: radiusKm * 1000,
        color: '#D97706',
        weight: 2,
        opacity: 0.9,
        fillColor: '#F59E0B',
        fillOpacity: 0.14,
        interactive: false,
      }).addTo(map);
    }
  }, [userLat, userLng, useGps, radiusKm]);

  // Render store & deal markers
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;

    layer.clearLayers();

    entries.forEach((entry, idx) => {
      const isSelected =
        selectedStoreId === entry.store.id || infoEntry?.store.id === entry.store.id;
      const shortName = escapeHtml(entry.store.name.split('—')[0].trim().slice(0, 18));
      const badgeText = entry.maxDiscount > 0 ? `-${entry.maxDiscount}%` : 'AKSIYA';
      const countBadge =
        entry.deals.length > 0
          ? `<span style="font-size:10px;padding:0 4px;border-radius:4px;background:${
              isSelected ? 'rgba(69,26,3,0.18)' : 'rgba(255,255,255,0.15)'
            };color:${isSelected ? '#0C0D0E' : '#fcd34d'};">${entry.deals.length}</span>`
          : '';

      const bg = isSelected ? '#f59e0b' : '#0C0D0E';
      const fg = isSelected ? '#0C0D0E' : '#ffffff';
      const border = isSelected ? '#ffffff' : '#D9B382';
      const pillBg = isSelected ? '#0C0D0E' : '#e11d48';
      const pillFg = isSelected ? '#fbbf24' : '#ffffff';

      const icon = L.divIcon({
        className: 'chaqmoq-osm-store-pin',
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;transform:translate(-50%,-100%) ${
            isSelected ? 'scale(1.08)' : 'scale(1)'
          };transition:transform 120ms ease;">
            <div style="display:flex;align-items:center;gap:5px;padding:5px 9px;border-radius:12px;background:${bg};color:${fg};border:2px solid ${border};box-shadow:0 6px 16px rgba(0,0,0,0.28);font-size:11px;font-weight:900;white-space:nowrap;">
              <span style="padding:1px 5px;border-radius:5px;font-size:10px;background:${pillBg};color:${pillFg};">${badgeText}</span>
              <span>${shortName}</span>
              ${countBadge}
            </div>
            <div style="width:9px;height:9px;background:${bg};border-right:2px solid ${border};border-bottom:2px solid ${border};transform:rotate(45deg);margin-top:-5px;"></div>
          </div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([entry.lat, entry.lng], {
        icon,
        zIndexOffset: isSelected ? 1000 : idx + 1,
        title: `${entry.store.name} (${entry.deals.length} ta aksiya)`,
      });

      marker.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        playSound('click');
        setInfoEntry(entry);
        onSelectStore?.(entry.store);
      });

      marker.addTo(layer);
    });
  }, [entries, selectedStoreId, infoEntry?.store.id, onSelectStore]);

  // Camera: react to GPS enable / radius change / Locate Me
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const gpsKey = `${useGps}|${radiusKm ?? 'all'}|${userLat.toFixed(4)}|${userLng.toFixed(4)}|${gpsTrigger}`;
    if (useGps && prevGpsKeyRef.current !== gpsKey) {
      prevGpsKeyRef.current = gpsKey;
      map.setView([userLat, userLng], getZoomForRadius(radiusKm), { animate: true });
    } else if (!useGps) {
      prevGpsKeyRef.current = '';
    }
  }, [useGps, radiusKm, userLat, userLng, gpsTrigger]);

  // Camera: react to region/district change or Fit All
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const regionKey = `${activeRegion}|${activeDistrict || ''}|${fitTrigger}`;
    if (prevRegionKeyRef.current === regionKey) return;
    prevRegionKeyRef.current = regionKey;

    if (useGps && radiusKm && fitTrigger === 0) {
      map.setView([userLat, userLng], getZoomForRadius(radiusKm), { animate: true });
      return;
    }

    if (entries.length > 1) {
      const points: L.LatLngExpression[] = entries.map((e) => [e.lat, e.lng]);
      if (useGps) points.push([userLat, userLng]);
      const bounds = L.latLngBounds(points);
      map.fitBounds(bounds, { padding: [52, 52], maxZoom: 15 });
    } else if (entries.length === 1) {
      map.setView([entries[0].lat, entries[0].lng], 14, { animate: true });
    } else if (useGps) {
      map.setView([userLat, userLng], getZoomForRadius(radiusKm), { animate: true });
    } else {
      const regionCenter = REGION_CENTERS[activeRegion] || REGION_CENTERS['Toshkent shahri'];
      map.setView([regionCenter.lat, regionCenter.lng], regionCenter.zoom, { animate: true });
    }
  }, [entries, activeRegion, activeDistrict, useGps, radiusKm, userLat, userLng, fitTrigger]);

  // Pan to externally selected store
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedStoreId) return;
    const target = entries.find((e) => e.store.id === selectedStoreId);
    if (target) {
      map.panTo([target.lat, target.lng], { animate: true });
      if (map.getZoom() < 12) map.setZoom(13);
    }
  }, [selectedStoreId, entries]);

  return (
    <div className={`relative w-full h-full ${className}`} style={{ minHeight: '280px' }}>
      <div ref={containerRef} className="w-full h-full z-0" style={{ minHeight: '280px' }} />

      {/* Top-Left Live Status Overlay */}
      <div className="pointer-events-none absolute top-3 left-3 z-[400] flex items-center gap-2">
        <div className="bg-[#0C0D0E]/90 backdrop-blur-md text-white px-3 py-1.5 rounded-xl border border-[#D9B382]/30 shadow-lg flex items-center gap-2 text-[11px] font-bold">
          <span className={`w-2 h-2 rounded-full ${useGps ? 'bg-emerald-400' : 'bg-amber-400'}`} />
          <span>
            {useGps && radiusKm ? `${radiusKm} km radius • ` : ''}
            {entries.length} ta do'kon • {deals.length} ta aksiya
          </span>
        </div>
      </div>

      {/* Top-Right Quick Map Controls */}
      <div className="absolute top-3 right-3 z-[400] flex flex-col gap-2">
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

      {/* Interactive React Store Info Card */}
      {infoEntry && (
        <div className="absolute bottom-3 left-3 right-14 sm:right-auto sm:w-[320px] z-[450] bg-white rounded-2xl shadow-2xl border border-neutral-200 p-3.5 text-neutral-900 space-y-2 animate-fade-in">
          <button
            type="button"
            onClick={() => setInfoEntry(null)}
            className="absolute top-2.5 right-2.5 p-1 rounded-full text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 cursor-pointer"
            aria-label="Yopish"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-start justify-between gap-2 pr-6">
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
                    <p className="text-[11px] font-bold text-neutral-900 truncate">{deal.title}</p>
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
              href={`https://www.openstreetmap.org/directions?to=${infoEntry.lat},${infoEntry.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-700 hover:text-sky-900 hover:underline"
            >
              <ExternalLink className="w-3 h-3" />
              <span>Marshrut (Xarita)</span>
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
      )}
    </div>
  );
};
