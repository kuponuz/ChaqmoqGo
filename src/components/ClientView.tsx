import React, { useState } from 'react';
import { 
  Search, 
  Sparkles, 
  MapPin, 
  Heart, 
  MessageSquare, 
  Flame, 
  ShieldCheck, 
  TrendingDown,
  Shirt,
  Smartphone,
  Glasses,
  Watch,
  Tv,
  Utensils,
  Pizza,
  Zap,
  Tag,
  Laptop,
  Coffee,
  Dumbbell,
  Car,
  Home,
  Baby,
  BookOpen,
  Briefcase,
  Grid,
  Navigation,
  ShoppingBag,
  Minus,
  Plus,
  Star,
  Ticket,
  Home as HomeIcon,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { CartItem, Deal, PlatformStats, Store as StoreType } from '../types';
import { CATEGORIES, UZBEKISTAN_REGIONS } from '../data/initialData';
import { FEATURED_COLLECTIONS } from '../data/catalogData';
import { ProductImage } from './ProductImage';
import { ChaqmoqGoogleMap, haversineDistanceKm } from './ChaqmoqGoogleMap';
import { resolveDealImage } from '../utils/studioImages';
import { playSound } from '../utils/sound';

interface ClientViewProps {
  deals: Deal[];
  stores?: StoreType[];
  stats: PlatformStats;
  selectedRegion: string;
  onRegionChange: (region: string) => void;
  selectedDistrict: string;
  useGps: boolean;
  gpsRadiusKm?: number | null;
  onGpsRadiusChange?: (km: number | null) => void;
  onToggleGps?: () => void;
  userLat?: number;
  userLng?: number;
  wishlistIds: string[];
  onToggleWishlist: (dealId: string) => void;
  onClaimCoupon: (deal: Deal) => void;
  onOpenChat: (deal: Deal) => void;
  onOpenMap: () => void;
  onOpenCatalog?: () => void;
  selectedCategory?: string;
  onSelectCategory?: (category: string) => void;
  cartItems?: CartItem[];
  onOpenProductDetail?: (deal: Deal) => void;
  onAddToCart?: (deal: Deal, quantity?: number) => void;
  onUpdateCartQuantity?: (dealId: string, delta: number) => void;
  onOpenCart?: () => void;
  onOpenCoupons?: () => void;
  onOpenWishlist?: () => void;
}

const GPS_RADIUS_OPTIONS: Array<{ label: string; value: number | null }> = [
  { label: '1 km', value: 1 },
  { label: '3 km', value: 3 },
  { label: '5 km', value: 5 },
  { label: '10 km', value: 10 },
  { label: 'Barchasi', value: null },
];

const CATEGORY_ALIASES: Record<string, string[]> = {
  kiyim: ['kiyim', 'kiyim-kechak'],
  elektronika: ['elektronika', 'telefon & aksessuarlar', 'kompyuter & texnika'],
  aksessuarlar: ['aksessuarlar', 'soatlar', "ko'zoynaklar"],
  "uy-roʻzgʻor buyumlari": ["uy-roʻzgʻor buyumlari", 'idish-tovoq'],
  'oziq-ovqat mahsulotlari': ['oziq-ovqat mahsulotlari', 'oziq-ovqat', 'restoran & kafe'],
  mebel: ['mebel', 'uy & mebel'],
  avtotovarlar: ['avtotovarlar', 'avto & texxizmat'],
  'sport va hordiq': ['sport va hordiq', 'sport & fitnes'],
  'bolalar tovarlari': ['bolalar tovarlari', 'bolalar dunyosi'],
};

const normalizeDistrict = (val: string) =>
  val.replace(/\s*tumani|\s*sh\./gi, '').trim().toLowerCase();

export const ClientView: React.FC<ClientViewProps> = ({
  deals,
  stores = [],
  stats,
  selectedRegion,
  onRegionChange,
  selectedDistrict,
  useGps,
  gpsRadiusKm = 1,
  onGpsRadiusChange,
  onToggleGps,
  userLat = 41.3111,
  userLng = 69.2797,
  wishlistIds,
  onToggleWishlist,
  onClaimCoupon,
  onOpenChat,
  onOpenMap,
  onOpenCatalog,
  selectedCategory: externalCategory,
  onSelectCategory: externalSetCategory,
  cartItems = [],
  onOpenProductDetail,
  onAddToCart,
  onUpdateCartQuantity,
  onOpenCart,
  onOpenCoupons,
  onOpenWishlist,
}) => {
  const [searchQuery, setSearchQuery] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('q') || '';
    } catch {
      return '';
    }
  });
  const [internalCategory, setInternalCategory] = useState('all');
  const activeCategory = externalCategory !== undefined ? externalCategory : internalCategory;

  const handleCategoryChange = (cat: string) => {
    if (externalSetCategory) {
      externalSetCategory(cat);
    } else {
      setInternalCategory(cat);
    }
  };

  const [activeTab, setActiveTab] = useState<'all' | 'hot' | 'vip'>('all');
  const [showInlineMap, setShowInlineMap] = useState<boolean>(false);
  const [inlineSelectedStoreId, setInlineSelectedStoreId] = useState<string | null>(null);

  const renderCategoryIcon = (id: string, className = 'w-4 h-4') => {
    switch (id) {
      case 'Kiyim':
      case 'Kiyim-kechak':
        return <Shirt className={className} />;
      case 'Elektronika':
      case 'Telefon & Aksessuarlar':
        return <Smartphone className={className} />;
      case 'Kompyuter & Texnika':
        return <Laptop className={className} />;
      case 'Ko\'zoynaklar':
        return <Glasses className={className} />;
      case 'Aksessuarlar':
      case 'Soatlar':
        return <Watch className={className} />;
      case 'Maishiy texnika':
        return <Tv className={className} />;
      case 'Restoran & Kafe':
        return <Coffee className={className} />;
      case 'Uy-roʻzgʻor buyumlari':
      case 'Idish-tovoq':
        return <Utensils className={className} />;
      case 'Oziq-ovqat mahsulotlari':
      case 'Oziq-ovqat':
        return <Pizza className={className} />;
      case 'Sport va hordiq':
      case 'Sport & Fitnes':
        return <Dumbbell className={className} />;
      case 'Avtotovarlar':
      case 'Avto & Texxizmat':
        return <Car className={className} />;
      case 'Mebel':
      case 'Uy & Mebel':
        return <Home className={className} />;
      case 'Bolalar tovarlari':
      case 'Bolalar dunyosi':
        return <Baby className={className} />;
      case 'Kitoblar':
        return <BookOpen className={className} />;
      case 'Xizmatlar & Ta\'lim':
        return <Briefcase className={className} />;
      default:
        return <Sparkles className={className} />;
    }
  };

  const calcDistanceNum = (lat?: number, lng?: number) =>
    haversineDistanceKm(userLat, userLng, lat, lng);

  const calcDistance = (lat?: number, lng?: number) =>
    calcDistanceNum(lat, lng).toFixed(1);

  const baseFilteredDeals = deals.filter((d) => {
    if (d.status !== 'active') return false;
    const total = d.totalItems || d.totalCoupons || 10;
    if ((d.claimedCoupons || 0) >= total) return false;

    if (activeTab === 'hot' && d.discountPercent < 45) return false;
    if (activeTab === 'vip' && !d.isVipTop) return false;

    if (activeCategory !== 'all') {
      const qCat = activeCategory.toLowerCase();
      const dealCat = (d.category || '').toLowerCase();
      const aliases = CATEGORY_ALIASES[qCat] || [qCat];
      const matchCategory = dealCat === qCat || aliases.includes(dealCat);
      const matchTitle = (d.title || '').toLowerCase().includes(qCat);
      const matchDesc = (d.description || '').toLowerCase().includes(qCat);
      if (!matchCategory && !matchTitle && !matchDesc) return false;
    }

    if (selectedRegion !== 'Barcha viloyatlar' && d.region && d.region !== selectedRegion) {
      return false;
    }

    if (selectedDistrict && selectedDistrict !== 'Barcha tumanlar' && d.district) {
      if (normalizeDistrict(d.district) !== normalizeDistrict(selectedDistrict)) {
        return false;
      }
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        d.title.toLowerCase().includes(q) ||
        d.storeName.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        (d.barcode && d.barcode.toLowerCase().includes(q)) ||
        (d.region && d.region.toLowerCase().includes(q)) ||
        (d.district && d.district.toLowerCase().includes(q))
      );
    }

    return true;
  });

  const filteredDeals = baseFilteredDeals.filter((d) => {
    if (useGps && gpsRadiusKm !== null && gpsRadiusKm !== undefined) {
      return calcDistanceNum(d.lat, d.lng) <= gpsRadiusKm;
    }
    return true;
  });

  const nearestDealDistanceKm = baseFilteredDeals.reduce<number | null>((min, d) => {
    const dist = calcDistanceNum(d.lat, d.lng);
    return min === null || dist < min ? dist : min;
  }, null);

  const sortedDeals = [...filteredDeals].sort((a, b) => {
    if (useGps) {
      const distDiff = calcDistanceNum(a.lat, a.lng) - calcDistanceNum(b.lat, b.lng);
      if (Math.abs(distDiff) > 0.05) return distDiff;
    }
    const aVip = Boolean(a.isVipTop);
    const bVip = Boolean(b.isVipTop);
    if (aVip && !bVip) return -1;
    if (!aVip && bVip) return 1;
    const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    if (aTime !== bTime) return bTime - aTime;
    const aDisc = typeof a.discountPercent === 'number' ? a.discountPercent : 0;
    const bDisc = typeof b.discountPercent === 'number' ? b.discountPercent : 0;
    return bDisc - aDisc;
  });

  const visibleStores = stores.filter((s) => {
    if (selectedRegion !== 'Barcha viloyatlar' && s.region && s.region !== selectedRegion) return false;
    if (selectedDistrict && selectedDistrict !== 'Barcha tumanlar' && s.district) {
      if (normalizeDistrict(s.district) !== normalizeDistrict(selectedDistrict)) return false;
    }
    if (useGps && gpsRadiusKm !== null && gpsRadiusKm !== undefined) {
      if (haversineDistanceKm(userLat, userLng, s.lat, s.lng) > gpsRadiusKm) return false;
    }
    return true;
  });

  const isInlineMapVisible = useGps || showInlineMap;

  return (
    <div className="space-y-6 sm:space-y-8 pb-16">
      {/* Modern Hero / Uzbekistan Wide Deals Banner */}
      <section className="relative rounded-3xl sm:rounded-4xl p-5 sm:p-8 lg:p-10 text-white shadow-xl overflow-hidden bg-gradient-to-br from-[#0C0D0E] via-neutral-900 to-stone-950 border border-[#D9B382]/30">
        <div className="absolute top-0 right-0 -mr-24 -mt-24 w-96 h-96 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 -mb-24 w-80 h-80 bg-orange-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-4xl">
          <div className="flex items-center gap-2.5 flex-wrap mb-3 sm:mb-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-400">
              <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>O'zbekistonning #1 Tezkor Chegirmalar va Band Qilish Platformasi</span>
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white leading-tight text-balance">
            ChaqmoqGo — Qaynoq Chegirmalar, <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400">Arzon Narxlar Kafolati!</span>
          </h1>

          <p className="text-xs sm:text-base text-neutral-300 mt-2.5 sm:mt-3.5 leading-relaxed max-w-2xl font-normal hidden sm:block">
            O'zingizga yaqin do'konlarning qaynoq chegirmalarini toping. SMS orqali tasdiqlab, mahsulotlarni band qiling — karta orqali onlayn yoki olganda (naqd/karta) to'lang!
          </p>

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3.5 mt-4 sm:mt-7 pt-4 sm:pt-6 border-t border-white/10 text-xs">
            <div className="bg-white/5 border border-white/10 rounded-2xl p-2.5 sm:p-3.5 backdrop-blur-md hover:bg-white/10 transition-colors">
              <span className="text-neutral-400 text-[10px] sm:text-xs font-semibold block">Tejalgan mablag':</span>
              <span className="text-sm sm:text-xl font-black text-white mt-0.5 block truncate tabular-nums">
                {(stats.totalMoneySavedUz || 348500000).toLocaleString()} <span className="text-[10px] font-normal text-neutral-400">so'm</span>
              </span>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-2xl p-2.5 sm:p-3.5 backdrop-blur-md hover:bg-white/10 transition-colors">
              <span className="text-neutral-400 text-[10px] sm:text-xs font-semibold block">Muvaffaqiyatli bandlik:</span>
              <span className="text-sm sm:text-xl font-black text-amber-400 mt-0.5 block tabular-nums">
                {(stats.totalReservations || 1240).toLocaleString()}+ ta
              </span>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-2xl p-2.5 sm:p-3.5 backdrop-blur-md hover:bg-white/10 transition-colors">
              <span className="text-neutral-400 text-[10px] sm:text-xs font-semibold block">Hududiy qamrov:</span>
              <span className="text-sm sm:text-xl font-black text-white mt-0.5 block">
                14 ta viloyat
              </span>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-2xl p-2.5 sm:p-3.5 backdrop-blur-md hover:bg-white/10 transition-colors">
              <span className="text-neutral-400 text-[10px] sm:text-xs font-semibold block">Hamkor do'konlar:</span>
              <span className="text-sm sm:text-xl font-black text-amber-300 mt-0.5 block tabular-nums">
                {stores.length}+ ta tasdiqlangan
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Search, Location Filter & Category Bar */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 shadow-xs border border-neutral-200 space-y-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          {/* Region dropdown */}
          <div className="flex items-center gap-2 bg-neutral-50 border border-neutral-200 rounded-2xl px-3.5 py-2.5 text-xs font-bold text-neutral-800 shrink-0">
            <MapPin className="w-4 h-4 text-amber-600 shrink-0" />
            <select
              value={selectedRegion}
              onChange={(e) => onRegionChange(e.target.value)}
              className="bg-transparent outline-none cursor-pointer font-bold text-neutral-800"
            >
              {UZBEKISTAN_REGIONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>

          {/* GPS 1 km radius button */}
          {onToggleGps && (
            <button
              type="button"
              onClick={() => {
                onToggleGps();
                if (!useGps) setShowInlineMap(true);
              }}
              className={`flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-xs font-bold border transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                useGps
                  ? 'bg-[#0C0D0E] text-amber-400 border-[#0C0D0E] shadow-xs ring-2 ring-amber-400/40'
                  : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
              }`}
              title="GPS orqali 1 km radiusdagi aksiyalarni xaritada ko'rish"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>
                {useGps
                  ? gpsRadiusKm
                    ? `GPS · ${gpsRadiusKm} km`
                    : 'GPS · Barchasi'
                  : 'GPS (1 km)'}
              </span>
            </button>
          )}

          {/* Search Input with quick clear */}
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Mahsulot, toifa yoki do'kon nomi bo'yicha qidirish (mebel, telefon, kiyim, soat, taom)..."
              className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl pl-10 pr-10 py-3 text-xs font-medium text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 p-1 text-xs font-bold"
              >
                ✕
              </button>
            )}
          </div>

          {/* Map quick buttons */}
          <div className="flex items-center gap-2 shrink-0 w-full md:w-auto">
            <button
              type="button"
              onClick={() => {
                setShowInlineMap((prev) => !prev);
                playSound('click');
              }}
              className={`flex-1 md:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-3 font-bold text-xs rounded-2xl border transition-colors cursor-pointer whitespace-nowrap ${
                isInlineMapVisible
                  ? 'bg-[#0C0D0E] text-amber-400 border-[#0C0D0E]'
                  : 'bg-neutral-50 hover:bg-neutral-100 text-neutral-800 border-neutral-200'
              }`}
              title="Sahifaning o'zida xaritani ochish/yopish"
            >
              <MapPin className="w-4 h-4 text-amber-500" />
              <span>Jonli xarita</span>
              {isInlineMapVisible ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={onOpenMap}
              className="flex-1 md:flex-initial flex items-center justify-center gap-1.5 px-4 py-3 bg-amber-50 hover:bg-amber-100 text-neutral-950 font-bold text-xs rounded-2xl border border-amber-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <MapPin className="w-4 h-4 text-amber-600" />
              <span>Katta xarita</span>
            </button>
          </div>
        </div>

        {/* Category Carousel / Filter Pills */}
        <div className="pt-2 border-t border-neutral-100">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {onOpenCatalog && (
              <button
                onClick={onOpenCatalog}
                className="flex items-center gap-1.5 px-4 py-2 bg-[#0C0D0E] hover:bg-neutral-800 text-white rounded-xl text-xs font-black shadow-xs whitespace-nowrap transition-transform active:scale-95 cursor-pointer shrink-0 border border-[#D9B382]/30"
              >
                <Grid className="w-4 h-4 text-amber-400" />
                <span>Barcha Katalog</span>
              </button>
            )}

            {FEATURED_COLLECTIONS.map((fc) => {
              const isActive = activeCategory === fc.id;
              return (
                <button
                  key={fc.id}
                  onClick={() => {
                    handleCategoryChange(fc.id);
                    playSound('click');
                  }}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                    isActive
                      ? 'bg-amber-500 text-neutral-950 shadow-xs font-black'
                      : 'bg-amber-50 text-amber-900 border border-amber-200/80 hover:bg-amber-100'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5 text-amber-600" />
                  <span>{fc.name}</span>
                </button>
              );
            })}

            {CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => {
                    handleCategoryChange(cat.id);
                    playSound('click');
                  }}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                    isActive
                      ? 'bg-[#0C0D0E] text-white shadow-xs'
                      : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200/80'
                  }`}
                >
                  {renderCategoryIcon(cat.id)}
                  <span>{cat.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tabs Filter Bar */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-1.5 bg-neutral-100 p-1.5 rounded-2xl border border-neutral-200">
          <button
            onClick={() => {
              setActiveTab('all');
              playSound('click');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'all' ? 'bg-white text-neutral-950 shadow-xs' : 'text-neutral-600 hover:text-neutral-950'
            }`}
          >
            Barcha E'lonlar ({filteredDeals.length})
          </button>
          <button
            onClick={() => {
              setActiveTab('hot');
              playSound('click');
            }}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'hot' ? 'bg-rose-600 text-white shadow-xs' : 'text-neutral-600 hover:text-rose-600'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-amber-500" />
            <span>50%+ Qaynoq Chegirmalar</span>
          </button>
          <button
            onClick={() => {
              setActiveTab('vip');
              playSound('click');
            }}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'vip' ? 'bg-amber-500 text-neutral-950 shadow-xs' : 'text-neutral-600 hover:text-amber-700'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>VIP Top Do'konlar</span>
          </button>
        </div>

        <div className="text-xs text-neutral-500 font-medium flex items-center gap-2 flex-wrap">
          <span>Hudud:</span>
          <span className="text-neutral-900 font-bold">
            {selectedRegion} {selectedDistrict !== 'Barcha tumanlar' && `· ${selectedDistrict}`}
          </span>
          {useGps && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-lg">
                📍 GPS radius:
              </span>
              {onGpsRadiusChange &&
                GPS_RADIUS_OPTIONS.map((opt) => (
                  <button
                    key={String(opt.value)}
                    type="button"
                    onClick={() => {
                      onGpsRadiusChange(opt.value);
                      playSound('click');
                    }}
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                      gpsRadiusKm === opt.value
                        ? 'bg-[#0C0D0E] text-amber-400 shadow-2xs'
                        : 'bg-white text-neutral-700 border border-neutral-200 hover:bg-amber-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
            </div>
          )}
        </div>
      </div>

      {/* Inline Live GPS Google Map Panel */}
      {isInlineMapVisible && (
        <section className="bg-white rounded-3xl border border-[#D9B382]/40 shadow-md overflow-hidden">
          <div className="bg-[#0C0D0E] text-white px-4 sm:px-5 py-3 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400">
                <Navigation className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-xs sm:text-sm font-black text-white">
                  {useGps && gpsRadiusKm
                    ? `${gpsRadiusKm} km Radiusdagi Aksiyalar Xaritasi (GPS)`
                    : "Aksiyalar Bo'layotgan Joylar Xaritasi (GPS)"}
                </h2>
                <p className="text-[11px] text-[#D9B382]">
                  Do'kon nishonini bosing — chegirmalar, masofa va Google Maps marshruti chiqadi
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {useGps && onGpsRadiusChange && (
                <div className="flex items-center gap-1 bg-neutral-900 border border-neutral-700 p-1 rounded-xl">
                  {GPS_RADIUS_OPTIONS.map((opt) => (
                    <button
                      key={String(opt.value)}
                      type="button"
                      onClick={() => {
                        onGpsRadiusChange(opt.value);
                        playSound('click');
                      }}
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        gpsRadiusKm === opt.value
                          ? 'bg-amber-500 text-neutral-950 font-black'
                          : 'text-neutral-300 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={onOpenMap}
                className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-neutral-950 font-black text-xs rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                To'liq xarita
              </button>
              {!useGps && (
                <button
                  type="button"
                  onClick={() => setShowInlineMap(false)}
                  className="px-2.5 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-bold text-xs rounded-xl transition-colors cursor-pointer"
                >
                  Yopish
                </button>
              )}
            </div>
          </div>

          <div className="w-full h-[340px] sm:h-[400px]">
            <ChaqmoqGoogleMap
              stores={visibleStores}
              deals={sortedDeals}
              activeRegion={selectedRegion}
              activeDistrict={selectedDistrict}
              userLat={userLat}
              userLng={userLng}
              useGps={useGps}
              radiusKm={gpsRadiusKm}
              selectedStoreId={inlineSelectedStoreId}
              onSelectStore={(st) => setInlineSelectedStoreId(st.id)}
              onSelectDeal={(deal) => onClaimCoupon(deal)}
              onRequestGps={onToggleGps}
            />
          </div>
        </section>
      )}

      {/* Original Deals Grid */}
      {sortedDeals.length === 0 ? (
        <div className="bg-white rounded-3xl p-8 sm:p-12 text-center border border-neutral-200 space-y-3 shadow-xs">
          <div className="w-16 h-16 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
            <Tag className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-black text-neutral-900">
            {useGps && gpsRadiusKm
              ? `Sizdan ${gpsRadiusKm} km radiusda hozircha aksiya topilmadi`
              : 'Ushbu toifada hozircha aksiya topilmadi'}
          </h3>
          <p className="text-xs text-neutral-500 max-w-md mx-auto">
            {useGps && gpsRadiusKm ? (
              nearestDealDistanceKm !== null ? (
                <>
                  Eng yaqin aksiya sizdan{' '}
                  <strong className="text-neutral-900 tabular-nums">
                    {nearestDealDistanceKm.toFixed(1)} km
                  </strong>{' '}
                  uzoqlikda joylashgan. Radiusni kengaytirib ko'rishingiz mumkin:
                </>
              ) : (
                'Boshqa toifa yoki kengroq radiusni tanlab ko‘ring.'
              )
            ) : (
              "Boshqa toifani yoki «Barcha viloyatlar» bandini tanlab ko'ring. Tez orada yangi qaynoq aksiyalar qo'shiladi!"
            )}
          </p>
          <div className="flex items-center justify-center gap-2 flex-wrap pt-1">
            {useGps && gpsRadiusKm && onGpsRadiusChange && (
              <>
                {gpsRadiusKm < 3 && (
                  <button
                    type="button"
                    onClick={() => {
                      onGpsRadiusChange(3);
                      playSound('click');
                    }}
                    className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-neutral-950 rounded-xl text-xs font-black transition-colors cursor-pointer"
                  >
                    3 km radiusda ko'rish
                  </button>
                )}
                {gpsRadiusKm < 5 && (
                  <button
                    type="button"
                    onClick={() => {
                      onGpsRadiusChange(5);
                      playSound('click');
                    }}
                    className="px-4 py-2 bg-amber-100 hover:bg-amber-200 text-amber-950 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    5 km radiusda ko'rish
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onGpsRadiusChange(null);
                    playSound('click');
                  }}
                  className="px-4 py-2 bg-[#0C0D0E] text-white rounded-xl text-xs font-bold hover:bg-neutral-800 transition-colors cursor-pointer"
                >
                  Barcha masofalarni ko'rish
                </button>
              </>
            )}
            <button
              onClick={() => {
                handleCategoryChange('all');
                onRegionChange('Barcha viloyatlar');
                setSearchQuery('');
                setActiveTab('all');
                if (useGps && onGpsRadiusChange) onGpsRadiusChange(null);
              }}
              className="px-5 py-2 bg-neutral-100 text-neutral-800 rounded-xl text-xs font-bold hover:bg-neutral-200 transition-colors cursor-pointer"
            >
              Filtrlarni tozalash
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4.5">
          {sortedDeals.map((deal) => {
            const isWishlisted = wishlistIds.includes(deal.id);
            const totalItemsCount = deal.totalItems || deal.totalCoupons || 10;
            const remainingCount = Math.max(0, totalItemsCount - (deal.claimedCoupons || 0));
            const percentClaimed = Math.min(100, Math.round(((deal.claimedCoupons || 0) / totalItemsCount) * 100));
            const imgSrc = resolveDealImage(deal);
            const cartEntry = cartItems.find((it) => it.deal.id === deal.id);
            const monthlyPayment = Math.max(1000, Math.round(deal.discountPrice / 12));
            const reviewsCount = (deal.claimedCoupons || 0) * 9 + 14;

            return (
              <div
                key={deal.id}
                className={`bg-white rounded-3xl overflow-hidden shadow-xs hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 flex flex-col group ${
                  deal.isVipTop 
                    ? 'border-2 border-amber-500 ring-2 ring-amber-400/30 shadow-amber-100 shadow-md' 
                    : 'border border-neutral-200/90'
                }`}
              >
                {/* Image Container with Badges */}
                <div
                  onClick={() => onOpenProductDetail?.(deal)}
                  className={`relative h-40 sm:h-52 w-full overflow-hidden bg-neutral-100 ${onOpenProductDetail ? 'cursor-pointer' : ''}`}
                >
                  <ProductImage
                    src={imgSrc}
                    alt={deal.title}
                    className="w-full h-full object-cover group-hover:scale-106 transition-transform duration-500"
                    loading="lazy"
                  />

                  {/* Discount Percentage Badge */}
                  <div className="absolute top-2.5 left-2.5 bg-rose-600 text-white font-black text-[11px] sm:text-xs px-2.5 py-1 rounded-xl shadow-md flex items-center gap-1 tabular-nums">
                    <TrendingDown className="w-3 h-3" />
                    <span>-{deal.discountPercent}%</span>
                  </div>

                  {/* Wishlist Toggle Button */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleWishlist(deal.id);
                    }}
                    className={`absolute top-2.5 right-2.5 p-2 rounded-xl backdrop-blur-md transition-all cursor-pointer ${
                      isWishlisted
                        ? 'bg-rose-500 text-white shadow-md'
                        : 'bg-black/45 hover:bg-black/65 text-white'
                    }`}
                    title="Sevimlilarga qo'shish"
                  >
                    <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
                  </button>

                  {/* VIP & Flash Sale Badges */}
                  <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1">
                    {deal.isVipTop && (
                      <span className="bg-amber-400 text-neutral-950 text-[9px] font-black px-2 py-0.5 rounded-lg shadow-xs flex items-center gap-0.5">
                        <Sparkles className="w-2.5 h-2.5" />
                        <span>VIP TOP</span>
                      </span>
                    )}
                    {deal.isKunox && (
                      <span className="bg-[#0C0D0E] text-amber-400 border border-amber-500/40 text-[9px] font-black px-2 py-0.5 rounded-lg shadow-xs">
                        KUN OXIRI
                      </span>
                    )}
                  </div>

                  {/* Category label */}
                  <div className="hidden sm:block absolute bottom-2.5 right-2.5 bg-[#0C0D0E]/80 backdrop-blur-xs text-white text-[10px] font-semibold px-2 py-0.5 rounded-lg">
                    {deal.category}
                  </div>
                </div>

                {/* Card Content */}
                <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between space-y-2.5">
                  <div>
                    {/* Store Header & Location */}
                    <div className="flex items-center justify-between text-[11px] text-neutral-500 mb-1">
                      <div className="flex items-center gap-1 font-bold text-neutral-800 truncate pr-1">
                        <span className="truncate max-w-[115px]">{deal.storeName}</span>
                        {deal.isVerifiedStore && (
                          <ShieldCheck className="w-3 h-3 text-amber-600 shrink-0" />
                        )}
                      </div>
                      <span className="text-neutral-500 font-semibold text-[10px] truncate max-w-[95px] shrink-0 tabular-nums">
                        {useGps
                          ? `📍 ${calcDistance(deal.lat, deal.lng)} km`
                          : deal.district || deal.region || 'Toshkent'}
                      </span>
                    </div>

                    {/* Deal Title */}
                    <h3
                      onClick={() => onOpenProductDetail?.(deal)}
                      className={`font-extrabold text-xs sm:text-[13px] text-neutral-900 leading-snug line-clamp-2 min-h-[2.1rem] ${
                        onOpenProductDetail ? 'cursor-pointer hover:text-amber-700 transition-colors' : ''
                      }`}
                    >
                      {deal.title}
                    </h3>

                    {/* Rating & Reviews Hint */}
                    <div className="mt-1 flex items-center gap-1 text-[10px] text-neutral-500 font-medium">
                      <Star className="w-3 h-3 text-amber-500 fill-amber-500 shrink-0" />
                      <span className="font-bold text-neutral-800">4.9</span>
                      <span>({reviewsCount} sharh)</span>
                    </div>

                    {/* Stock Progress Bar */}
                    <div className="mt-1.5 space-y-1">
                      <div className="flex items-center justify-between text-[10px] text-neutral-500 font-medium">
                        <span>Omborda qoldiq:</span>
                        <span className={`font-bold tabular-nums ${remainingCount <= 3 ? 'text-rose-600' : 'text-neutral-800'}`}>
                          {remainingCount} dona
                        </span>
                      </div>
                      <div className="w-full bg-neutral-100 h-1.5 rounded-full overflow-hidden">
                        <div
                          className={`${remainingCount <= 3 ? 'bg-rose-500' : 'bg-amber-500'} h-full rounded-full transition-all`}
                          style={{ width: `${Math.max(15, 100 - percentClaimed)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Price Block & Action Button */}
                  <div className="pt-2 border-t border-neutral-100 space-y-2">
                    <div className="flex items-baseline justify-between gap-1">
                      <div>
                        <span className="text-[10px] sm:text-xs text-neutral-400 line-through block font-medium tabular-nums">
                          {deal.originalPrice.toLocaleString()} so'm
                        </span>
                        <span className="text-sm sm:text-lg font-black text-neutral-950 block leading-tight tabular-nums">
                          {deal.discountPrice.toLocaleString()} <span className="text-[10px] sm:text-xs font-semibold">so'm</span>
                        </span>
                        <span className="inline-block mt-0.5 text-[9px] sm:text-[10px] font-extrabold text-amber-900 bg-amber-100 px-1.5 py-0.5 rounded-md tabular-nums">
                          Oyiga {monthlyPayment.toLocaleString()} so'mdan
                        </span>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-[9px] sm:text-[10px] font-extrabold text-amber-800 bg-amber-50 border border-amber-200/70 px-1.5 py-0.5 rounded-md block tabular-nums">
                          +{deal.savedMoney.toLocaleString()}
                        </span>
                      </div>
                    </div>

                    {/* Actions: Inline Cart Stepper or Savatga + Band qilish + Chat */}
                    {cartEntry && onUpdateCartQuantity ? (
                      <div className="grid grid-cols-5 gap-1.5 items-center">
                        <div className="col-span-3 flex items-center justify-between bg-amber-50 border border-amber-300 rounded-xl px-1.5 py-1">
                          <button
                            onClick={() => {
                              onUpdateCartQuantity(deal.id, -1);
                              playSound('pop');
                            }}
                            className="w-7 h-7 rounded-lg bg-white hover:bg-amber-100 text-neutral-900 flex items-center justify-center shadow-2xs cursor-pointer"
                            aria-label="Kamaytirish"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onOpenCart?.()}
                            className="text-xs font-black text-neutral-950 px-1 tabular-nums cursor-pointer"
                            title="Savatni ochish"
                          >
                            {cartEntry.quantity} ta
                          </button>
                          <button
                            onClick={() => {
                              onUpdateCartQuantity(deal.id, 1);
                              playSound('click');
                            }}
                            className="w-7 h-7 rounded-lg bg-[#0C0D0E] hover:bg-neutral-800 text-amber-400 flex items-center justify-center shadow-2xs cursor-pointer"
                            aria-label="Ko'paytirish"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          onClick={() => {
                            onClaimCoupon(deal);
                            playSound('click');
                          }}
                          className="col-span-1 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl flex items-center justify-center transition-colors cursor-pointer"
                          title="1 klikda band qilish"
                        >
                          <Zap className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => onOpenChat(deal)}
                          className="col-span-1 py-2 bg-neutral-100 hover:bg-amber-50 text-neutral-700 hover:text-amber-800 rounded-xl flex items-center justify-center transition-colors cursor-pointer"
                          title="Do'kon bilan chat"
                        >
                          <MessageSquare className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-5 gap-1.5">
                        {onAddToCart ? (
                          <>
                            <button
                              onClick={() => {
                                onAddToCart(deal, 1);
                                playSound('claim');
                              }}
                              className="col-span-3 py-2 sm:py-2.5 bg-[#0C0D0E] hover:bg-neutral-800 text-white rounded-xl font-black text-xs shadow-xs hover:shadow-md transition-all flex items-center justify-center gap-1 cursor-pointer active:scale-97"
                            >
                              <ShoppingBag className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                              <span>Savatga</span>
                            </button>

                            <button
                              onClick={() => {
                                onClaimCoupon(deal);
                                playSound('click');
                              }}
                              className="col-span-1 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl flex items-center justify-center transition-colors cursor-pointer"
                              title="Band qilish (Bron)"
                            >
                              <Zap className="w-4 h-4" />
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => {
                              onClaimCoupon(deal);
                              playSound('click');
                            }}
                            className="col-span-4 py-2 sm:py-2.5 bg-[#0C0D0E] hover:bg-neutral-800 text-white rounded-xl font-black text-xs shadow-xs hover:shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-97"
                          >
                            <Zap className="w-3.5 h-3.5 text-amber-400" />
                            <span>Band qilish</span>
                          </button>
                        )}

                        <button
                          onClick={() => onOpenChat(deal)}
                          className="col-span-1 py-2 bg-neutral-100 hover:bg-amber-50 text-neutral-700 hover:text-amber-800 rounded-xl flex items-center justify-center transition-colors cursor-pointer"
                          title="Do'kon bilan chat"
                        >
                          <MessageSquare className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Mobile Bottom Quick-Nav Bar (Obsidian & Amber Theme) */}
      {(onOpenCart || onOpenCatalog || onOpenWishlist || onOpenCoupons) && (
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 backdrop-blur-md border-t border-neutral-200 px-2 flex items-center justify-around shadow-lg">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex flex-col items-center justify-center gap-0.5 text-neutral-950 font-bold text-[10px] px-2 py-1 cursor-pointer"
          >
            <HomeIcon className="w-4.5 h-4.5 text-amber-600" />
            <span>Bosh sahifa</span>
          </button>

          {onOpenCatalog && (
            <button
              type="button"
              onClick={onOpenCatalog}
              className="flex flex-col items-center justify-center gap-0.5 text-neutral-600 hover:text-neutral-950 font-bold text-[10px] px-2 py-1 cursor-pointer"
            >
              <Grid className="w-4.5 h-4.5" />
              <span>Katalog</span>
            </button>
          )}

          {onOpenCart && (
            <button
              type="button"
              onClick={onOpenCart}
              className="relative flex flex-col items-center justify-center gap-0.5 text-neutral-600 hover:text-neutral-950 font-bold text-[10px] px-2 py-1 cursor-pointer"
            >
              <ShoppingBag className="w-4.5 h-4.5 text-neutral-900" />
              <span>Savat</span>
              {cartItems.length > 0 && (
                <span className="absolute -top-0.5 right-0.5 bg-amber-500 text-neutral-950 text-[9px] font-black px-1.5 rounded-full tabular-nums">
                  {cartItems.reduce((sum, it) => sum + it.quantity, 0)}
                </span>
              )}
            </button>
          )}

          {onOpenWishlist && (
            <button
              type="button"
              onClick={onOpenWishlist}
              className="relative flex flex-col items-center justify-center gap-0.5 text-neutral-600 hover:text-rose-600 font-bold text-[10px] px-2 py-1 cursor-pointer"
            >
              <Heart className="w-4.5 h-4.5" />
              <span>Sevimlilar</span>
              {wishlistIds.length > 0 && (
                <span className="absolute -top-0.5 right-1 bg-rose-600 text-white text-[9px] font-black px-1.5 rounded-full tabular-nums">
                  {wishlistIds.length}
                </span>
              )}
            </button>
          )}

          {onOpenCoupons && (
            <button
              type="button"
              onClick={onOpenCoupons}
              className="flex flex-col items-center justify-center gap-0.5 text-neutral-600 hover:text-neutral-950 font-bold text-[10px] px-2 py-1 cursor-pointer"
            >
              <Ticket className="w-4.5 h-4.5 text-amber-600" />
              <span>Bandlar</span>
            </button>
          )}
        </nav>
      )}
    </div>
  );
};
