import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  MapPin,
  Navigation,
  Store as StoreIcon,
  Phone,
  ExternalLink,
  Compass,
  Layers,
  Check,
} from 'lucide-react';
import { Deal, Store as StoreType } from '../types';
import { UZBEKISTAN_REGIONS, REGION_DISTRICTS } from '../data/initialData';
import { ChaqmoqGoogleMap, haversineDistanceKm } from './ChaqmoqGoogleMap';
import { resolveDealImage } from '../utils/studioImages';
import { playSound } from '../utils/sound';

interface InteractiveMapModalProps {
  isOpen: boolean;
  onClose: () => void;
  deals: Deal[];
  stores: StoreType[];
  selectedRegion: string;
  onRegionChange: (region: string) => void;
  selectedDistrict: string;
  onSelectDistrict: (district: string) => void;
  userLat?: number;
  userLng?: number;
  useGps?: boolean;
  gpsRadiusKm?: number | null;
  onGpsRadiusChange?: (km: number | null) => void;
  onToggleGps?: () => void;
  onLocateGps?: () => void;
  onSelectDeal: (deal: Deal) => void;
}

const GPS_RADIUS_OPTIONS: Array<{ label: string; value: number | null }> = [
  { label: '1 km', value: 1 },
  { label: '3 km', value: 3 },
  { label: '5 km', value: 5 },
  { label: '10 km', value: 10 },
  { label: 'Barchasi', value: null },
];

const normalizeDistrict = (val: string) =>
  val.replace(/\s*tumani|\s*sh\./gi, '').trim().toLowerCase();

export const InteractiveMapModal: React.FC<InteractiveMapModalProps> = ({
  isOpen,
  onClose,
  deals,
  stores,
  selectedRegion,
  onRegionChange,
  selectedDistrict,
  onSelectDistrict,
  userLat = 41.3111,
  userLng = 69.2797,
  useGps = false,
  gpsRadiusKm = 1,
  onGpsRadiusChange,
  onToggleGps,
  onLocateGps,
  onSelectDeal,
}) => {
  const [activeRegion, setActiveRegion] = useState(selectedRegion || 'Barcha viloyatlar');
  const [activeDistrict, setActiveDistrict] = useState(selectedDistrict || 'Barcha tumanlar');
  const [selectedStore, setSelectedStore] = useState<StoreType | null>(null);

  // Sync state when modal opens
  useEffect(() => {
    if (isOpen) {
      setActiveRegion(selectedRegion || 'Barcha viloyatlar');
      setActiveDistrict(selectedDistrict || 'Barcha tumanlar');
      const currentStores = stores.filter((s) => {
        if (selectedRegion && selectedRegion !== 'Barcha viloyatlar' && s.region !== selectedRegion) {
          return false;
        }
        return true;
      });
      setSelectedStore(currentStores[0] || stores[0] || null);
    }
  }, [isOpen, selectedRegion, selectedDistrict, stores]);

  // Available districts for the currently selected region
  const availableDistricts = REGION_DISTRICTS[activeRegion] || ['Barcha tumanlar'];

  // Filter deals & stores by region, district, and GPS radius
  const filteredDeals = useMemo(() => {
    return deals.filter((d) => {
      if (activeRegion !== 'Barcha viloyatlar' && d.region && d.region !== activeRegion) return false;
      if (activeDistrict !== 'Barcha tumanlar' && d.district) {
        if (normalizeDistrict(d.district) !== normalizeDistrict(activeDistrict)) return false;
      }
      if (useGps && gpsRadiusKm !== null && gpsRadiusKm !== undefined) {
        if (haversineDistanceKm(userLat, userLng, d.lat, d.lng) > gpsRadiusKm) return false;
      }
      return true;
    });
  }, [deals, activeRegion, activeDistrict, useGps, gpsRadiusKm, userLat, userLng]);

  const filteredStores = useMemo(() => {
    const matched = stores.filter((s) => {
      if (activeRegion !== 'Barcha viloyatlar' && s.region && s.region !== activeRegion) return false;
      if (activeDistrict !== 'Barcha tumanlar' && s.district) {
        if (normalizeDistrict(s.district) !== normalizeDistrict(activeDistrict)) return false;
      }
      if (useGps && gpsRadiusKm !== null && gpsRadiusKm !== undefined) {
        if (haversineDistanceKm(userLat, userLng, s.lat, s.lng) > gpsRadiusKm) return false;
      }
      return true;
    });
    if (useGps) {
      return [...matched].sort(
        (a, b) =>
          haversineDistanceKm(userLat, userLng, a.lat, a.lng) -
          haversineDistanceKm(userLat, userLng, b.lat, b.lng)
      );
    }
    return matched;
  }, [stores, activeRegion, activeDistrict, useGps, gpsRadiusKm, userLat, userLng]);

  if (!isOpen) return null;

  const handleRegionSelect = (region: string) => {
    setActiveRegion(region);
    setActiveDistrict('Barcha tumanlar');
    playSound('click');
    const matchingStores = stores.filter((s) => region === 'Barcha viloyatlar' || s.region === region);
    setSelectedStore(matchingStores[0] || null);
  };

  const handleDistrictSelect = (district: string) => {
    setActiveDistrict(district);
    playSound('click');
    const matchingStores = stores.filter((s) => {
      if (activeRegion !== 'Barcha viloyatlar' && s.region !== activeRegion) return false;
      if (district !== 'Barcha tumanlar' && s.district) {
        if (normalizeDistrict(s.district) !== normalizeDistrict(district)) return false;
      }
      return true;
    });
    if (matchingStores.length > 0) {
      setSelectedStore(matchingStores[0]);
    }
  };

  const handleApplySelection = () => {
    onRegionChange(activeRegion);
    onSelectDistrict(activeDistrict);
    playSound('claim');
    onClose();
  };

  const storeDeals = selectedStore
    ? filteredDeals.filter(
        (d) => d.storeName === selectedStore.name || d.storeId === selectedStore.id
      )
    : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-2 sm:p-4 md:p-6 animate-fadeIn">
      <div className="relative bg-white rounded-3xl max-w-6xl w-full h-[92vh] shadow-2xl border border-[#D9B382]/30 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-[#0C0D0E] text-white px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between shadow-xs border-b border-[#D9B382]/25">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-neutral-900 border border-[#D9B382]/30 flex items-center justify-center text-amber-400 shadow-xs shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-sm sm:text-base text-white flex items-center gap-1.5">
                <span>Jonli GPS va Aksiyalar Xaritasi</span>
                <span className="text-[10px] bg-amber-500 text-neutral-950 font-black px-1.5 py-0.5 rounded-md">
                  Google Maps
                </span>
              </h3>
              <p className="text-[11px] text-[#D9B382]">
                GPS orqali yaqin do'konlar va chegirmalarning aniq manzilini xaritada ko'ring
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {(onToggleGps || onLocateGps) && (
              <button
                type="button"
                onClick={() => {
                  if (onLocateGps) {
                    onLocateGps();
                  } else if (onToggleGps) {
                    onToggleGps();
                  }
                }}
                className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  useGps
                    ? 'bg-amber-500 text-neutral-950 shadow-xs'
                    : 'bg-neutral-800 hover:bg-neutral-700 text-white'
                }`}
                title="GPS orqali joylashuvni aniqlash"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {useGps ? 'GPS Faol' : 'GPS (Mening joylashuvim)'}
                </span>
                <span className="sm:hidden">GPS</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-xl transition-colors cursor-pointer"
              aria-label="Yopish"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Region (Viloyat) Selector Bar */}
        <div className="bg-amber-50/60 border-b border-amber-200/80 px-3 sm:px-5 py-2.5 flex items-center gap-2">
          <div className="flex items-center gap-1 text-[#0C0D0E] font-bold text-xs shrink-0">
            <MapPin className="w-4 h-4 text-amber-600" />
            <span>Viloyat:</span>
          </div>

          <div className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {UZBEKISTAN_REGIONS.map((reg) => {
              const isSelected = activeRegion === reg;
              return (
                <button
                  key={reg}
                  type="button"
                  onClick={() => handleRegionSelect(reg)}
                  className={`text-xs px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                    isSelected
                      ? 'bg-[#0C0D0E] text-white shadow-xs scale-102 ring-2 ring-amber-500/40'
                      : 'bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-100 hover:text-[#0C0D0E]'
                  }`}
                >
                  {reg}
                </button>
              );
            })}
          </div>
        </div>

        {/* District (Tuman) Filter Bar */}
        {availableDistricts.length > 1 && (
          <div className="bg-neutral-50 border-b border-neutral-200 px-3 sm:px-5 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar">
            <span className="text-xs font-semibold text-neutral-500 flex items-center gap-1 shrink-0">
              <Layers className="w-3.5 h-3.5" />
              <span>Tuman / Shahar:</span>
            </span>
            {availableDistricts.map((dist) => (
              <button
                key={dist}
                type="button"
                onClick={() => handleDistrictSelect(dist)}
                className={`text-xs px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition-all cursor-pointer ${
                  activeDistrict === dist
                    ? 'bg-amber-500 text-neutral-950 font-black shadow-xs'
                    : 'bg-white text-neutral-600 border border-neutral-200 hover:bg-neutral-100'
                }`}
              >
                {dist}
              </button>
            ))}
          </div>
        )}

        {/* GPS Radius Selector Bar (when GPS active) */}
        {useGps && onGpsRadiusChange && (
          <div className="bg-amber-100/70 border-b border-amber-200 px-3 sm:px-5 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar">
            <span className="text-xs font-black text-amber-950 flex items-center gap-1 shrink-0">
              <Navigation className="w-3.5 h-3.5 text-amber-700" />
              <span>GPS Radius:</span>
            </span>
            {GPS_RADIUS_OPTIONS.map((opt) => {
              const active = gpsRadiusKm === opt.value;
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  onClick={() => {
                    onGpsRadiusChange(opt.value);
                    playSound('click');
                  }}
                  className={`text-xs px-2.5 py-1 rounded-lg font-bold whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? 'bg-[#0C0D0E] text-amber-400 shadow-xs'
                      : 'bg-white text-neutral-700 border border-amber-200 hover:bg-amber-50'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Main Content: Real Google Map + Sidebar Info */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden relative">
          {/* Interactive Google Map Container */}
          <div className="flex-1 relative overflow-hidden min-h-[280px] md:min-h-0 h-1/2 md:h-full">
            <ChaqmoqGoogleMap
              stores={filteredStores}
              deals={filteredDeals}
              activeRegion={activeRegion}
              activeDistrict={activeDistrict}
              userLat={userLat}
              userLng={userLng}
              useGps={useGps}
              radiusKm={gpsRadiusKm}
              selectedStoreId={selectedStore?.id}
              onSelectStore={(store) => setSelectedStore(store)}
              onSelectDeal={(deal) => {
                onSelectDeal(deal);
                onClose();
              }}
              onRequestGps={onLocateGps || onToggleGps}
            />

            {/* Bottom Floating Map Summary & Confirm Bar */}
            <div className="absolute bottom-3 left-3 right-3 sm:left-4 sm:right-4 bg-white/95 backdrop-blur-md rounded-2xl p-2.5 sm:p-3 border border-amber-200 shadow-lg flex items-center justify-between gap-3 z-10">
              <div className="flex items-center gap-2 text-xs min-w-0">
                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${useGps ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                <span className="font-bold text-neutral-800 truncate">
                  Tanlangan: <strong className="text-[#0C0D0E]">{activeRegion}</strong>{' '}
                  {activeDistrict !== 'Barcha tumanlar' && `(${activeDistrict})`}
                </span>
                <span className="text-[11px] text-neutral-500 hidden sm:inline shrink-0">
                  • {filteredStores.length} ta do'kon • {filteredDeals.length} ta aksiya
                </span>
              </div>

              <button
                type="button"
                onClick={handleApplySelection}
                className="px-3.5 sm:px-4 py-2 bg-[#0C0D0E] hover:bg-neutral-800 text-white rounded-xl text-xs font-black shadow-md transition-all flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Check className="w-4 h-4 text-amber-400" />
                <span>Hududni Tanlash</span>
              </button>
            </div>
          </div>

          {/* Sidebar: Store Selector + Information & Deals */}
          <div className="w-full md:w-80 lg:w-96 bg-white border-t md:border-t-0 md:border-l border-neutral-200 flex flex-col h-1/2 md:h-full overflow-hidden">
            {/* Quick store switcher strip */}
            {filteredStores.length > 0 && (
              <div className="px-3 py-2 border-b border-neutral-100 bg-neutral-50 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                {filteredStores.map((st) => {
                  const isActive = selectedStore?.id === st.id;
                  const dist = haversineDistanceKm(userLat, userLng, st.lat, st.lng).toFixed(1);
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        setSelectedStore(st);
                        playSound('click');
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer shrink-0 flex items-center gap-1 ${
                        isActive
                          ? 'bg-[#0C0D0E] text-amber-400 shadow-2xs'
                          : 'bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-100'
                      }`}
                    >
                      <span className="max-w-[110px] truncate">{st.name.split('—')[0].trim()}</span>
                      <span className="text-[10px] opacity-80 tabular-nums">({dist} km)</span>
                    </button>
                  );
                })}
              </div>
            )}

            {selectedStore ? (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="p-3.5 sm:p-4 border-b border-neutral-100 bg-neutral-50/70">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md inline-block mb-1">
                        {selectedStore.category}
                      </span>
                      <h4 className="font-black text-sm text-neutral-900 leading-tight">
                        {selectedStore.name}
                      </h4>
                      <p className="text-[11px] text-neutral-500 mt-0.5 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-amber-600 shrink-0" />
                        <span>
                          {selectedStore.region}, {selectedStore.district}
                        </span>
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-xs font-bold text-neutral-900 flex items-center justify-end gap-0.5">
                        ⭐ {selectedStore.rating || '4.9'}
                      </span>
                      <span className="text-[10px] text-amber-700 font-semibold block tabular-nums">
                        ~{haversineDistanceKm(userLat, userLng, selectedStore.lat, selectedStore.lng).toFixed(1)} km
                      </span>
                    </div>
                  </div>

                  <div className="mt-2 text-[11px] text-neutral-600 bg-white p-2 rounded-xl border border-neutral-200/80 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate">{selectedStore.address}</span>
                      <a
                        href={`tel:${selectedStore.phone}`}
                        className="text-[#0C0D0E] font-bold hover:underline shrink-0 flex items-center gap-1"
                      >
                        <Phone className="w-3 h-3 text-amber-600" />
                        <span>Qo'ng'iroq</span>
                      </a>
                    </div>
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${selectedStore.lat},${selectedStore.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-700 hover:text-sky-900 hover:underline"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Google Maps orqali marshrut chizish</span>
                    </a>
                  </div>
                </div>

                {/* Deals of this store */}
                <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-bold text-neutral-800 px-1">
                    <span>Do'kon aksiyalari:</span>
                    <span className="text-[11px] text-amber-700 font-semibold">
                      {storeDeals.length} ta mavjud
                    </span>
                  </div>

                  {storeDeals.length > 0 ? (
                    storeDeals.map((deal) => (
                      <div
                        key={deal.id}
                        className="bg-neutral-50 hover:bg-amber-50/50 p-2.5 rounded-2xl border border-neutral-200 transition-all flex items-center gap-2.5 group cursor-pointer"
                        onClick={() => {
                          onSelectDeal(deal);
                          onClose();
                        }}
                      >
                        <img
                          src={resolveDealImage(deal)}
                          alt={deal.title}
                          className="w-14 h-14 rounded-xl object-cover shrink-0 border border-neutral-200"
                        />
                        <div className="flex-1 min-w-0">
                          <h5 className="font-bold text-xs text-neutral-900 truncate group-hover:text-amber-800">
                            {deal.title}
                          </h5>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-[10px] text-neutral-400 line-through tabular-nums">
                              {deal.originalPrice.toLocaleString()} so'm
                            </span>
                            <span className="text-xs font-black text-[#0C0D0E] tabular-nums">
                              {deal.discountPrice.toLocaleString()} so'm
                            </span>
                          </div>
                          <span className="text-[10px] font-extrabold text-amber-600">
                            -{deal.discountPercent}% Chegirma
                          </span>
                        </div>
                        <button
                          type="button"
                          className="px-2.5 py-1.5 bg-[#0C0D0E] group-hover:bg-neutral-800 text-white rounded-xl text-[11px] font-bold shrink-0 transition-colors whitespace-nowrap"
                        >
                          Band qilish
                        </button>
                      </div>
                    ))
                  ) : (
                    <div className="p-6 text-center text-neutral-400 text-xs">
                      Bu do'konda hozircha faol aksiyalar yangilanmoqda.
                    </div>
                  )}
                </div>

                {/* Bottom confirm button */}
                <div className="p-3 border-t border-neutral-200 bg-white">
                  <button
                    type="button"
                    onClick={handleApplySelection}
                    className="w-full py-2.5 bg-[#0C0D0E] hover:bg-neutral-800 text-white rounded-xl font-black text-xs shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Check className="w-4 h-4 text-amber-400" />
                    <span>«{activeRegion}» aksiyalarini ko'rish</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-neutral-400 text-xs space-y-2">
                <StoreIcon className="w-8 h-8 text-neutral-300" />
                <p>Do'kon haqida ma'lumot olish uchun xaritadagi nishonni bosing</p>
                <button
                  type="button"
                  onClick={handleApplySelection}
                  className="mt-2 px-4 py-2 bg-[#0C0D0E] text-white rounded-xl font-bold text-xs cursor-pointer whitespace-nowrap"
                >
                  «{activeRegion}» hududini tanlash
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
