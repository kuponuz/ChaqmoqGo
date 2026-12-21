import React, { useState } from 'react';
import { 
  Store, 
  ShieldCheck, 
  ShoppingBag, 
  MapPin, 
  Heart, 
  Ticket, 
  Bell, 
  Map as MapIcon,
  Menu,
  X,
  User,
  LogOut,
  Grid,
  Zap,
  CreditCard
} from 'lucide-react';
import { UserRole, UserProfile } from '../types';
import { UZBEKISTAN_REGIONS, TASHKENT_DISTRICTS } from '../data/initialData';

interface HeaderProps {
  currentRole: UserRole;
  onRoleChange: (role: UserRole) => void;
  selectedRegion: string;
  onRegionChange: (region: string) => void;
  selectedDistrict: string;
  onDistrictChange: (district: string) => void;
  useGps: boolean;
  onToggleGps: () => void;
  wishlistCount: number;
  couponsCount: number;
  cartCount?: number;
  unreadNotifsCount: number;
  cardsCount?: number;
  currentUser: UserProfile | null;
  adminPhoneNumbers?: string[];
  onOpenAuth: () => void;
  onLogout: () => void;
  onOpenMap: () => void;
  onOpenWishlist: () => void;
  onOpenCoupons: () => void;
  onOpenCart?: () => void;
  onOpenCards?: () => void;
  onOpenNotifs: () => void;
  onOpenCatalog?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentRole,
  onRoleChange,
  selectedRegion,
  onRegionChange,
  selectedDistrict,
  onDistrictChange,
  useGps,
  onToggleGps,
  wishlistCount,
  couponsCount,
  cartCount = 0,
  unreadNotifsCount,
  cardsCount = 0,
  currentUser,
  adminPhoneNumbers = ['+998938971120'],
  onOpenAuth,
  onLogout,
  onOpenMap,
  onOpenWishlist,
  onOpenCoupons,
  onOpenCart,
  onOpenCards,
  onOpenNotifs,
  onOpenCatalog,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Check if current user is Admin or Vendor
  const userPhoneDigits = currentUser?.phoneNumber ? currentUser.phoneNumber.replace(/\D/g, '') : '';
  const isUserAdmin = Boolean(
    currentUser?.role === 'admin' ||
    userPhoneDigits === '998938971120' ||
    adminPhoneNumbers.some(p => p.replace(/\D/g, '') === userPhoneDigits && userPhoneDigits.length >= 9)
  );

  const isUserVendor = Boolean(currentUser?.role === 'vendor' || isUserAdmin);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-neutral-200/90 shadow-xs">
      {/* Top micro-bar for platform motto + desktop role switcher */}
      <div className="hidden sm:block bg-[#0C0D0E] text-neutral-200 text-xs py-1.5 px-3 sm:px-4 border-b border-amber-500/20">
        <div className="max-w-[1720px] mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span className="font-medium text-neutral-200 truncate">
              ChaqmoqGo — Butun O'zbekiston bo'yicha tezkor chegirmalar va band qilish platformasi
            </span>
          </div>

          {isUserVendor || isUserAdmin ? (
            <div className="hidden md:flex items-center gap-1 bg-white/10 p-0.5 rounded-lg border border-white/10 shrink-0">
              <button
                type="button"
                onClick={() => onRoleChange('buyer')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                  currentRole === 'buyer'
                    ? 'bg-amber-500 text-[#0C0D0E] shadow-xs'
                    : 'text-neutral-200 hover:text-white hover:bg-white/10'
                }`}
              >
                <ShoppingBag className="w-3 h-3" />
                <span>Xaridor</span>
              </button>

              {isUserVendor && (
                <button
                  type="button"
                  onClick={() => onRoleChange('vendor')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                    currentRole === 'vendor'
                      ? 'bg-amber-500 text-[#0C0D0E] shadow-xs'
                      : 'text-neutral-200 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Store className="w-3 h-3" />
                  <span>Do'kon Kabineti</span>
                </button>
              )}

              {isUserAdmin && (
                <button
                  type="button"
                  onClick={() => onRoleChange('admin')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                    currentRole === 'admin'
                      ? 'bg-amber-500 text-[#0C0D0E] shadow-xs'
                      : 'text-amber-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <ShieldCheck className="w-3 h-3" />
                  <span>Super Admin</span>
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-neutral-300 font-medium text-[11px] shrink-0 whitespace-nowrap">
              <span className="text-amber-400 font-bold">Arzon narxlar kafolati</span>
              <span className="text-neutral-700">|</span>
              <span className="hidden md:inline">Karta orqali onlayn yoki olganda to'lov</span>
            </div>
          )}
        </div>
      </div>

      {/* Main navigation header */}
      <div className="max-w-[1720px] mx-auto px-2.5 sm:px-4 py-2.5 flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Brand Logo, Katalog, Region & Map */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink">
          <button
            type="button"
            onClick={() => onRoleChange('buyer')}
            className="flex items-center cursor-pointer group shrink-0 bg-transparent border-0 p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded-xl"
            aria-label="ChaqmoqGo bosh sahifa"
          >
            <img
              src="/assets/aistudio/chaqmoqgo-kinetic-c-horizontal_67a71855.png"
              alt="ChaqmoqGo"
              referrerPolicy="no-referrer"
              className="h-8 sm:h-9 w-auto object-contain group-hover:opacity-90 transition-opacity"
            />
          </button>

          {/* Prominent "Katalog" Button */}
          {onOpenCatalog && (
            <button
              type="button"
              onClick={onOpenCatalog}
              className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 bg-[#0C0D0E] hover:bg-neutral-800 text-white font-extrabold text-xs rounded-xl border border-[#D9B382]/40 shadow-xs transition-all cursor-pointer active:scale-[0.98] shrink-0 whitespace-nowrap"
              title="Katalog"
            >
              <Grid className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400" />
              <span className="hidden sm:inline text-xs">Katalog</span>
            </button>
          )}

          {/* Region & Proximity Picker (desktop) */}
          {currentRole === 'buyer' && (
            <div className="hidden lg:flex items-center gap-2 pl-2.5 border-l border-neutral-200 min-w-0">
              <div className="flex items-center gap-1 text-neutral-700 bg-neutral-50 border border-neutral-200 rounded-xl px-2.5 py-1.5 text-xs font-medium min-w-0">
                <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <select
                  value={useGps ? 'gps' : selectedRegion}
                  onChange={(e) => {
                    if (e.target.value === 'gps') {
                      if (!useGps) onToggleGps();
                    } else {
                      onRegionChange(e.target.value);
                    }
                  }}
                  className="bg-transparent border-none outline-none font-medium text-neutral-800 text-xs cursor-pointer pr-1 max-w-[135px] xl:max-w-[165px] truncate"
                >
                  <option value="gps">📍 GPS (1 km radius)</option>
                  {UZBEKISTAN_REGIONS.map((reg) => (
                    <option key={reg} value={reg}>
                      {reg}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={onOpenMap}
                className="flex items-center gap-1.5 px-2.5 py-1.5 bg-amber-50 text-neutral-900 hover:bg-amber-100 font-semibold text-xs rounded-xl border border-amber-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Xaritada do'konlar va chegirmalarni ko'rish"
              >
                <MapIcon className="w-3.5 h-3.5 text-amber-600" />
                <span className="hidden xl:inline">Xarita</span>
              </button>
            </div>
          )}
        </div>

        {/* Right: Action Controls & Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Quick Region Pill on Mobile & Tablet */}
          {currentRole === 'buyer' && (
            <button
              type="button"
              onClick={onOpenMap}
              className="lg:hidden flex items-center gap-1 px-2 py-1.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded-xl text-[11px] font-bold transition-colors cursor-pointer shrink-0"
              title="Hudud va Xarita"
            >
              <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span className="truncate max-w-[68px]">
                {useGps ? 'GPS' : (selectedRegion || 'Hudud').replace(' viloyati', '').replace(' shahri', '')}
              </span>
            </button>
          )}

          {/* Wishlist (Sevimlilar) button */}
          {currentRole === 'buyer' && (
            <button
              type="button"
              onClick={onOpenWishlist}
              className="relative p-2 rounded-xl border border-neutral-200 hover:border-rose-300 text-neutral-700 hover:text-rose-600 hover:bg-rose-50/60 transition-all cursor-pointer shrink-0"
              title="Saqlangan sevimlilar (Wishlist)"
            >
              <Heart className={`w-4 h-4 sm:w-4.5 sm:h-4.5 ${wishlistCount > 0 ? 'text-rose-500 fill-rose-500' : ''}`} />
              {wishlistCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 bg-rose-600 text-white text-[10px] font-black min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center shadow-xs tabular-nums">
                  {wishlistCount}
                </span>
              )}
            </button>
          )}

          {/* Shopping Cart button (Savat) */}
          {currentRole === 'buyer' && onOpenCart && (
            <button
              type="button"
              onClick={onOpenCart}
              className="relative flex items-center gap-1.5 px-2 sm:px-2.5 py-2 bg-amber-50 hover:bg-amber-100 text-neutral-950 font-extrabold text-xs rounded-xl border border-amber-200 transition-all cursor-pointer whitespace-nowrap shrink-0"
              title="Savatingiz"
            >
              <ShoppingBag className="w-4 h-4 text-amber-600" />
              <span className="hidden xl:inline">Savat</span>
              {cartCount > 0 && (
                <span className="bg-amber-500 text-neutral-950 text-[10px] font-black px-1.5 py-0.2 rounded-full tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>
          )}

          {/* Active reservations button (Band qilinganlar) */}
          {currentRole === 'buyer' && (
            <button
              type="button"
              onClick={onOpenCoupons}
              className="relative flex items-center gap-1 px-2 sm:px-2.5 py-2 bg-[#0C0D0E] hover:bg-neutral-800 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0"
              title="Mening band qilgan buyurtmalarim"
            >
              <Ticket className="w-4 h-4 text-amber-400" />
              <span className="hidden xl:inline">Bandlar</span>
              {couponsCount > 0 && (
                <span className="bg-amber-500 text-neutral-950 text-[10px] font-black px-1.5 py-0.2 rounded-full tabular-nums">
                  {couponsCount}
                </span>
              )}
            </button>
          )}

          {/* Linked Cards (Kartalarim) button */}
          {onOpenCards && (
            <button
              type="button"
              onClick={onOpenCards}
              className="relative flex items-center gap-1.5 px-2 sm:px-2.5 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-extrabold text-xs rounded-xl border border-neutral-200 transition-all cursor-pointer hover:border-amber-400 whitespace-nowrap shrink-0"
              title="Bank kartalarim (Uzcard / Humo / Visa) va to'lov sozlamalari"
            >
              <CreditCard className="w-4 h-4 text-amber-600" />
              <span className="hidden xl:inline">Kartalarim</span>
              {cardsCount > 0 && (
                <span className="bg-neutral-900 text-white text-[10px] font-black px-1.5 py-0.2 rounded-full tabular-nums">
                  {cardsCount}
                </span>
              )}
            </button>
          )}

          {/* Notifications Bell */}
          <button
            type="button"
            onClick={onOpenNotifs}
            className="relative p-2 rounded-xl border border-neutral-200 hover:border-amber-300 text-neutral-700 hover:text-amber-700 hover:bg-amber-50/60 transition-all cursor-pointer shrink-0"
            title="Yangiliklar va bildirishnomalar"
          >
            <Bell className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
            {unreadNotifsCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-amber-500 text-neutral-950 text-[10px] font-black min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center shadow-xs tabular-nums">
                {unreadNotifsCount}
              </span>
            )}
          </button>

          {/* User Account / Profile / Auth */}
          <div className="flex items-center pl-1 sm:pl-2 sm:border-l sm:border-neutral-200 shrink-0">
            {currentUser ? (
              <div className="flex items-center gap-1.5 bg-amber-50/80 hover:bg-amber-100/70 border border-amber-200/80 px-1.5 sm:px-2 py-1 rounded-2xl transition-colors">
                <div
                  onClick={onOpenAuth}
                  className={`w-7 h-7 rounded-xl text-white flex items-center justify-center text-xs font-black shadow-xs cursor-pointer shrink-0 ${
                    isUserAdmin ? 'bg-amber-600' : 'bg-[#0C0D0E]'
                  }`}
                  title="Mening profilim"
                >
                  {isUserAdmin ? '👑' : currentUser.nickname.charAt(0).toUpperCase()}
                </div>
                <div
                  className="hidden md:flex flex-col text-left cursor-pointer max-w-[125px] min-w-0"
                  onClick={onOpenAuth}
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="text-xs font-black text-neutral-950 leading-tight truncate">
                      @{currentUser.nickname}
                    </span>
                    {isUserAdmin && (
                      <span className="bg-amber-400 text-neutral-950 text-[8px] font-black px-1 rounded-sm shrink-0">
                        ADMIN
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-amber-800 leading-tight font-medium truncate">
                    {currentUser.phoneNumber}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onLogout}
                  title="Akkauntdan chiqish"
                  className="p-1 text-neutral-400 hover:text-rose-600 hover:bg-white rounded-lg transition-colors cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white text-xs font-extrabold rounded-xl shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0"
                title="Kirish / Ro'yxatdan o'tish"
              >
                <User className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Kirish</span>
              </button>
            )}
          </div>

          {/* Mobile menu toggle - for admin/vendor switcher */}
          {(isUserVendor || isUserAdmin) && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-xl border border-neutral-200 text-neutral-700 hover:bg-neutral-100 cursor-pointer shrink-0"
              title="Boshqaruv paneli"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-neutral-200 bg-white px-4 py-4 space-y-4 shadow-lg">
          <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-200">
            {currentUser ? (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className={`w-9 h-9 rounded-xl text-white flex items-center justify-center text-sm font-black shadow-xs ${
                    isUserAdmin ? 'bg-amber-600' : 'bg-[#0C0D0E]'
                  }`}>
                    {isUserAdmin ? '👑' : currentUser.nickname.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-1">
                      <p className="text-xs font-black text-neutral-900 leading-tight">
                        @{currentUser.nickname}
                      </p>
                      {isUserAdmin && (
                        <span className="bg-amber-400 text-neutral-950 text-[9px] font-black px-1.5 py-0.2 rounded-full">
                          ADMIN
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-amber-800 font-medium leading-tight">
                      {currentUser.phoneNumber}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    onLogout();
                    setMobileMenuOpen(false);
                  }}
                  className="px-2.5 py-1 text-[11px] font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-lg border border-rose-200 transition-colors"
                >
                  Chiqish
                </button>
              </div>
            ) : (
              <button
                onClick={() => {
                  onOpenAuth();
                  setMobileMenuOpen(false);
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-gradient-to-r from-amber-600 to-orange-600 text-white text-xs font-bold rounded-xl shadow-xs"
              >
                <User className="w-4 h-4" />
                <span>Kirish yoki Ro'yxatdan o'tish</span>
              </button>
            )}
          </div>

          {(isUserVendor || isUserAdmin) && (
            <div>
              <p className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-2">
                Foydalanuvchi paneli:
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button
                  onClick={() => {
                    onRoleChange('buyer');
                    setMobileMenuOpen(false);
                  }}
                  className={`py-2 px-1 text-center rounded-lg text-xs font-bold ${
                    currentRole === 'buyer'
                      ? 'bg-[#0C0D0E] text-white'
                      : 'bg-neutral-100 text-neutral-700'
                  }`}
                >
                  Xaridor
                </button>
                {isUserVendor && (
                  <button
                    onClick={() => {
                      onRoleChange('vendor');
                      setMobileMenuOpen(false);
                    }}
                    className={`py-2 px-1 text-center rounded-lg text-xs font-bold ${
                      currentRole === 'vendor'
                        ? 'bg-[#0C0D0E] text-white'
                        : 'bg-neutral-100 text-neutral-700'
                    }`}
                  >
                    Do'kon Kabineti
                  </button>
                )}
                {isUserAdmin && (
                  <button
                    onClick={() => {
                      onRoleChange('admin');
                      setMobileMenuOpen(false);
                    }}
                    className={`py-2 px-1 text-center rounded-lg text-xs font-bold ${
                      currentRole === 'admin'
                        ? 'bg-amber-600 text-white'
                        : 'bg-amber-50 text-amber-900 border border-amber-200'
                    }`}
                  >
                    Super Admin
                  </button>
                )}
              </div>
            </div>
          )}

          {onOpenCards && (
            <button
              onClick={() => {
                onOpenCards();
                setMobileMenuOpen(false);
              }}
              className="w-full flex items-center justify-between p-3 bg-gradient-to-r from-amber-50 via-orange-50 to-neutral-50 border border-amber-200 rounded-2xl text-xs font-bold text-neutral-900 cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-amber-600" />
                <span>Mening Bank Kartalarim (Uzcard / Humo)</span>
              </div>
              <span className="bg-[#0C0D0E] text-amber-400 text-[10px] px-2 py-0.5 rounded-full font-black tabular-nums">
                {cardsCount} ta
              </span>
            </button>
          )}

          {currentRole === 'buyer' && (
            <div className="space-y-2 pt-2 border-t border-neutral-100">
              <p className="text-xs font-bold text-neutral-400 uppercase tracking-wider">
                Hudud / Tuman tanlash:
              </p>
              <div className="flex gap-2">
                <select
                  value={useGps ? 'gps' : selectedDistrict}
                  onChange={(e) => {
                    if (e.target.value === 'gps') {
                      if (!useGps) onToggleGps();
                    } else {
                      onDistrictChange(e.target.value);
                    }
                  }}
                  className="flex-1 bg-neutral-50 border border-neutral-200 rounded-lg p-2 text-xs font-medium text-neutral-800"
                >
                  <option value="gps">📍 GPS (1 km radius)</option>
                  {TASHKENT_DISTRICTS.map((dist) => (
                    <option key={dist} value={dist}>
                      {dist}
                    </option>
                  ))}
                </select>

                <button
                  onClick={() => {
                    onOpenMap();
                    setMobileMenuOpen(false);
                  }}
                  className="px-3 py-2 bg-[#0C0D0E] text-amber-400 text-xs font-semibold rounded-lg flex items-center gap-1"
                >
                  <MapIcon className="w-3.5 h-3.5" />
                  <span>Xarita</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
