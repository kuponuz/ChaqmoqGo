import React, { useState, useEffect, useRef } from 'react';
import { 
  UserRole, 
  Deal, 
  Store as StoreType, 
  Coupon, 
  PlatformStats, 
  AppNotification,
  Reservation,
  UserProfile,
  UserCard,
  CartItem
} from './types';
import { Header } from './components/Header';
import { ClientView } from './components/ClientView';
import { VendorView } from './components/VendorView';
import { AdminView } from './components/AdminView';
import { CouponModal } from './components/CouponModal';
import { AuthModal } from './components/AuthModal';
import { DirectChatModal } from './components/DirectChatModal';
import { InteractiveMapModal } from './components/InteractiveMapModal';
import { WishlistModal } from './components/WishlistModal';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { CatalogModal } from './components/CatalogModal';
import { CardsModal } from './components/CardsModal';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartModal } from './components/CartModal';
import { INITIAL_DEALS, INITIAL_STORES } from './data/initialData';
import { playSound } from './utils/sound';
import { getStoredCards, saveStoredCards } from './utils/cardsStorage';
import { testFirestoreConnection } from './lib/firebase';
import { 
  initFirestoreSeed, 
  fetchDealsFromFirestore, 
  fetchStoresFromFirestore, 
  fetchReservationsFromFirestore, 
  saveReservationToFirestore,
  markReservationCompletedInFirestore,
  saveDealToFirestore,
  updateDealStatusInFirestore,
  updateDealVipInFirestore,
  updateDealStockInFirestore,
  updateStoreBannerInFirestore,
  toggleStoreVerificationInFirestore,
  saveStoreToFirestore,
  deleteStoreInFirestore,
  deleteDealInFirestore,
  saveUserToFirestore,
  updateUserWishlistInFirestore,
  updateUserCartInFirestore,
  clearAllFirestoreDemoData,
  fetchNotificationsFromFirestore,
  saveNotificationToFirestore,
  fetchStatsFromFirestore,
  recordReservationStatsInFirestore,
  fetchUserById,
  fetchAdminPhoneNumbers,
  saveAdminPhoneNumbers,
  MASTER_ADMIN_PHONE,
  MASTER_ADMIN_PHONE_DIGITS
} from './lib/firestoreService';

const ZERO_STATS: PlatformStats = {
  totalSavedFoodKg: 0,
  co2PreventedKg: 0,
  totalReservations: 0,
  totalCouponsClaimed: 0,
  totalMoneySavedUz: 0,
  totalPlatformRevenueUz: 0,
  activeDealsCount: 0,
  totalStoresCount: 0,
};

function getUserScopeKey(user: UserProfile | null): string {
  const raw = user?.id || '';
  return raw.replace(/[^a-zA-Z0-9_-]/g, '') || 'guest';
}

function normalizePhoneDigits(phone?: string): string {
  return (phone || '').replace(/\D/g, '');
}

function readScopedJson<T>(prefix: string, scopeKey: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`${prefix}_${scopeKey}`);
    if (raw) return JSON.parse(raw) as T;
  } catch {
    // ignore
  }
  return fallback;
}

function writeScopedJson(prefix: string, scopeKey: string, value: unknown): void {
  try {
    localStorage.setItem(`${prefix}_${scopeKey}`, JSON.stringify(value));
  } catch {
    // ignore
  }
}

function readScopedReadNotifs(scopeKey: string): Set<string> {
  const arr = readScopedJson<string[]>('aksiyago_read_notifs', scopeKey, []);
  return new Set(Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : []);
}

function filterReservationsForUser(list: Reservation[], user: UserProfile | null): Reservation[] {
  if (!user) return [];
  const phoneDigits = normalizePhoneDigits(user.phoneNumber);
  return list.filter((r) => {
    if (r.userId && r.userId === user.id) return true;
    const resPhone = normalizePhoneDigits(r.customerPhone);
    return phoneDigits.length >= 9 && resPhone.length >= 9 && resPhone === phoneDigits;
  });
}

function mapReservationToCoupon(r: Reservation): Coupon {
  const percent =
    r.originalPrice > 0
      ? Math.round(((r.originalPrice - r.discountPrice) / r.originalPrice) * 100)
      : 0;
  return {
    id: r.id,
    code: r.bookingCode,
    bookingCode: r.bookingCode,
    dealId: r.dealId,
    dealTitle: r.dealTitle,
    storeName: r.storeName,
    storeAddress: r.storeAddress,
    storePhone: r.storePhone,
    region: r.region,
    district: r.district,
    originalPrice: r.originalPrice,
    discountPrice: r.discountPrice,
    savedMoney: r.savedMoney,
    discountPercent: percent,
    paymentMethod: r.paymentMethod,
    cardDetails: r.cardDetails,
    userId: r.userId,
    customerPhone: r.customerPhone,
    status: r.status === 'completed' || r.status === 'used' ? 'used' : 'active',
    qrDataUrl: `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=KUPONUZ-${r.bookingCode}`,
    createdAt: r.reservedAt || r.createdAt,
    expiresAt: r.expiresAt,
    ecoPointsAwarded: 25,
  };
}

export default function App() {
  // Current user & role state
  const [currentRole, setCurrentRole] = useState<UserRole>('buyer');
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    try {
      const stored = localStorage.getItem('kuponuz_user');
      if (stored) return JSON.parse(stored);
    } catch {
      // ignore
    }
    return null;
  });
  const userScopeKey = getUserScopeKey(currentUser);
  const currentUserRef = useRef<UserProfile | null>(currentUser);
  currentUserRef.current = currentUser;
  const userScopeKeyRef = useRef<string>(userScopeKey);
  userScopeKeyRef.current = userScopeKey;

  const [adminPhoneNumbers, setAdminPhoneNumbers] = useState<string[]>([MASTER_ADMIN_PHONE]);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [pendingActionAfterAuth, setPendingActionAfterAuth] = useState<(() => void) | null>(null);

  // Check if current user is Admin or Vendor
  const userPhoneDigits = currentUser?.phoneNumber ? currentUser.phoneNumber.replace(/\D/g, '') : '';
  const isUserAdmin = Boolean(
    currentUser?.role === 'admin' ||
    userPhoneDigits === MASTER_ADMIN_PHONE_DIGITS ||
    adminPhoneNumbers.some(p => p.replace(/\D/g, '') === userPhoneDigits && userPhoneDigits.length >= 9)
  );

  const isUserVendor = Boolean(currentUser?.role === 'vendor' || isUserAdmin);

  // Region and district filter state
  const [selectedRegion, setSelectedRegion] = useState<string>('Barcha viloyatlar');
  const [selectedDistrict, setSelectedDistrict] = useState<string>('Barcha tumanlar');
  const [useGps, setUseGps] = useState<boolean>(false);
  const [gpsRadiusKm, setGpsRadiusKm] = useState<number | null>(1);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number }>({
    lat: 41.3111,
    lng: 69.2797,
  });

  // Data state (clean real defaults, zero demo records)
  const [deals, setDeals] = useState<Deal[]>(INITIAL_DEALS);
  const [stores, setStores] = useState<StoreType[]>(INITIAL_STORES);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [stats, setStats] = useState<PlatformStats>(ZERO_STATS);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    const parsed = readScopedJson<unknown>('aksiyago_wishlist', userScopeKey, []);
    return Array.isArray(parsed)
      ? Array.from(new Set(parsed.filter((id): id is string => typeof id === 'string' && id.length > 0)))
      : [];
  });
  const [wishlistAlerts, setWishlistAlerts] = useState<Record<string, boolean>>(() => {
    const parsed = readScopedJson<unknown>('aksiyago_wishlist_alerts', userScopeKey, {});
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, boolean>)
      : {};
  });

  // Modals state
  const [selectedDealForBooking, setSelectedDealForBooking] = useState<Deal | null>(null);
  const [activeCoupon, setActiveCoupon] = useState<Coupon | null>(null);
  const [userCoupons, setUserCoupons] = useState<Coupon[]>(() => {
    const parsed = readScopedJson<Coupon[]>('kuponuz_coupons', userScopeKey, []);
    return Array.isArray(parsed) ? parsed : [];
  });
  const [isCouponModalOpen, setIsCouponModalOpen] = useState<boolean>(false);
  const [isCatalogModalOpen, setIsCatalogModalOpen] = useState<boolean>(false);
  const [selectedCatalogCategory, setSelectedCatalogCategory] = useState<string>('all');
  const [isMapModalOpen, setIsMapModalOpen] = useState<boolean>(false);
  const [isWishlistModalOpen, setIsWishlistModalOpen] = useState<boolean>(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState<boolean>(false);
  const [chatDeal, setChatDeal] = useState<Deal | null>(null);
  const [isChatModalOpen, setIsChatModalOpen] = useState<boolean>(false);
  const [cards, setCards] = useState<UserCard[]>(() => getStoredCards(userScopeKey));
  const [isCardsModalOpen, setIsCardsModalOpen] = useState<boolean>(false);
  const [cartItems, setCartItems] = useState<CartItem[]>(() => {
    const parsed = readScopedJson<CartItem[]>('aksiyago_cart', userScopeKey, []);
    return Array.isArray(parsed) ? parsed : [];
  });
  const [selectedProductForDetail, setSelectedProductForDetail] = useState<Deal | null>(null);
  const [isCartModalOpen, setIsCartModalOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState<boolean>(false);

  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => {
      setToastMessage((current) => (current === message ? null : current));
    }, 4500);
  };

  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Initial Data Fetching: Firestore + Local API Fallback
  const fetchAllData = async () => {
    const activeUser = currentUserRef.current;
    const activeScope = userScopeKeyRef.current;
    try {
      await testFirestoreConnection();
      await initFirestoreSeed();

      // Fetch from Firestore
      const [
        firestoreDeals,
        firestoreStores,
        firestoreReservations,
        firestoreAdminPhones,
        firestoreNotifs,
        firestoreStats,
      ] = await Promise.all([
        fetchDealsFromFirestore(),
        fetchStoresFromFirestore(),
        fetchReservationsFromFirestore(),
        fetchAdminPhoneNumbers(),
        fetchNotificationsFromFirestore(),
        fetchStatsFromFirestore(),
      ]);

      if (firestoreAdminPhones && firestoreAdminPhones.length > 0) {
        setAdminPhoneNumbers(firestoreAdminPhones);
      }

      const safeDeals = Array.isArray(firestoreDeals) ? firestoreDeals : [];
      setDeals(safeDeals);

      const unavailableIds = new Set(
        safeDeals
          .filter((d) => {
            const tot = d.totalItems || d.totalCoupons || 10;
            return d.status !== 'active' || (d.claimedCoupons || 0) >= tot;
          })
          .map((d) => d.id)
      );
      if (safeDeals.length === 0) {
        setWishlistIds([]);
        setCartItems([]);
        writeScopedJson('aksiyago_wishlist', activeScope, []);
        writeScopedJson('aksiyago_cart', activeScope, []);
      } else if (unavailableIds.size > 0) {
        setWishlistIds((prev) => {
          const next = prev.filter((id) => !unavailableIds.has(id));
          writeScopedJson('aksiyago_wishlist', activeScope, next);
          return next;
        });
        setCartItems((prev) => {
          const next = prev.filter((it) => !unavailableIds.has(it.deal.id));
          writeScopedJson('aksiyago_cart', activeScope, next);
          return next;
        });
      }

      const safeStores = Array.isArray(firestoreStores) ? firestoreStores : [];
      setStores(safeStores);

      const safeReservations = Array.isArray(firestoreReservations) ? firestoreReservations : [];
      setReservations(safeReservations);

      // Strictly show ONLY this user's own reservations/coupons
      const localSaved = readScopedJson<Coupon[]>('kuponuz_coupons', activeScope, []);
      const ownRemote = filterReservationsForUser(safeReservations, activeUser).map(mapReservationToCoupon);
      const mergedCoupons = [...ownRemote];
      (Array.isArray(localSaved) ? localSaved : []).forEach((lc: Coupon) => {
        if (!mergedCoupons.some((m) => m.bookingCode === lc.bookingCode || m.id === lc.id)) {
          mergedCoupons.push(lc);
        }
      });
      setUserCoupons(mergedCoupons);
      writeScopedJson('kuponuz_coupons', activeScope, mergedCoupons);

      // Build real live stats from Firestore + current live counts
      const liveActiveDealsCount = safeDeals.filter((d) => {
        const tot = d.totalItems || d.totalCoupons || 10;
        return d.status === 'active' && (d.claimedCoupons || 0) < tot;
      }).length;
      const mergedStats: PlatformStats = {
        ...ZERO_STATS,
        ...(firestoreStats || {}),
        activeDealsCount: liveActiveDealsCount,
        totalStoresCount: safeStores.length,
        totalReservations: Math.max(firestoreStats?.totalReservations || 0, safeReservations.length),
      };
      setStats(mergedStats);

      // Merge notifications from Firestore (primary) + server API (optional)
      const readIds = readScopedReadNotifs(activeScope);
      let combinedNotifs: AppNotification[] = Array.isArray(firestoreNotifs) ? [...firestoreNotifs] : [];
      try {
        const notifRes = await fetch('/api/notifications');
        if (notifRes.ok) {
          const remoteNotifs: AppNotification[] = await notifRes.json();
          if (Array.isArray(remoteNotifs)) {
            remoteNotifs.forEach((rn) => {
              if (!combinedNotifs.some((n) => n.id === rn.id)) {
                combinedNotifs.push(rn);
              }
            });
          }
        }
      } catch {
        // Safe ignore on static hosts
      }
      setNotifications(
        combinedNotifs.map((n) => ({
          ...n,
          read: Boolean(readIds.has(n.id)),
        }))
      );
    } catch (err) {
      console.error("Ma'lumotlarni yuklashda xatolik:", err);
    }
  };

  useEffect(() => {
    fetchAllData();

    // Update canonical & og:url dynamically to match current origin + pathname
    const canonicalHref = `${window.location.origin}${window.location.pathname}`;
    const canonicalEl = document.querySelector('link[rel="canonical"]');
    if (canonicalEl) canonicalEl.setAttribute('href', canonicalHref);
    const ogUrlEl = document.querySelector('meta[property="og:url"]');
    if (ogUrlEl) ogUrlEl.setAttribute('content', canonicalHref);

    // Handle deep links from Google Search / sitemap (?category=... or ?deal=...)
    const params = new URLSearchParams(window.location.search);
    const catParam = params.get('category');
    if (catParam) {
      setSelectedCatalogCategory(catParam);
    }
  }, []);

  // Open deep-linked deal once when deals load
  const deepLinkHandledRef = useRef(false);
  useEffect(() => {
    if (deepLinkHandledRef.current || deals.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const dealIdParam = params.get('deal');
    if (dealIdParam) {
      const matched = deals.find((d) => d.id === dealIdParam);
      if (matched) {
        setSelectedProductForDetail(matched);
        deepLinkHandledRef.current = true;
      }
    } else {
      deepLinkHandledRef.current = true;
    }
  }, [deals]);

  // Inject live Schema.org Product ItemList JSON-LD for Google Rich Snippets
  useEffect(() => {
    const activeDeals = deals
      .filter((d) => {
        const tot = d.totalItems || d.totalCoupons || 10;
        return d.status === 'active' && (d.claimedCoupons || 0) < tot;
      })
      .slice(0, 20);
    if (activeDeals.length === 0) return;

    const baseUrl = `${window.location.origin}${window.location.pathname}`.replace(/\/+$/, '');
    const structuredData = {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'ChaqmoqGo Chegirmalar va Aksiyalar',
      itemListElement: activeDeals.map((d, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        item: {
          '@type': 'Product',
          name: d.title,
          description: d.description,
          category: d.category,
          url: `${baseUrl}/?deal=${encodeURIComponent(d.id)}`,
          offers: {
            '@type': 'Offer',
            price: String(d.discountPrice),
            priceCurrency: 'UZS',
            availability: 'https://schema.org/InStock',
            seller: {
              '@type': 'Organization',
              name: d.storeName,
            },
          },
        },
      })),
    };

    let script = document.getElementById('aksiyago-products-jsonld') as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = 'aksiyago-products-jsonld';
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(structuredData);
  }, [deals]);

  // GPS Geolocation Handlers
  const handleLocateGps = (radiusOverride?: number | null) => {
    const activeRadius = radiusOverride !== undefined ? radiusOverride : gpsRadiusKm;
    const radiusText = activeRadius ? `${activeRadius} km radiusdagi` : 'eng yaqin';
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserCoords({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          });
          setUseGps(true);
          playSound('click');
          showToast(`📍 Jonli GPS aniqlandi! Sizdan ${radiusText} aksiyalar xaritada ko'rsatilmoqda.`);
        },
        (err) => {
          console.warn('GPS ruxsat berilmadi yoki xato:', err);
          setUserCoords({ lat: 41.3111, lng: 69.2797 });
          setUseGps(true);
          playSound('click');
          showToast(`📍 GPS ruxsati berilmadi — Toshkent markazi bo'yicha ${radiusText} aksiyalar ko'rsatilmoqda.`);
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    } else {
      setUseGps(true);
      showToast(`📍 GPS qo'llab-quvvatlanmadi — Toshkent markazi bo'yicha ${radiusText} aksiyalar ko'rsatilmoqda.`);
    }
  };

  const handleToggleGps = () => {
    if (!useGps) {
      setGpsRadiusKm(1);
      handleLocateGps(1);
    } else {
      setUseGps(false);
      playSound('click');
      showToast('GPS saralash o\'chirildi.');
    }
  };

  const handleRegionChange = (reg: string) => {
    setUseGps(false);
    setSelectedRegion(reg);
    playSound('click');
  };

  const handleDistrictChange = (district: string) => {
    setUseGps(false);
    setSelectedDistrict(district);
    playSound('click');
  };

  // Wishlist toggle, alerts & clear (strictly scoped per user + Firestore sync)
  const persistWishlist = (nextIds: string[], nextAlerts: Record<string, boolean>) => {
    const cleanIds = Array.from(new Set(nextIds));
    const scope = userScopeKeyRef.current;
    setWishlistIds(cleanIds);
    setWishlistAlerts(nextAlerts);
    writeScopedJson('aksiyago_wishlist', scope, cleanIds);
    writeScopedJson('aksiyago_wishlist_alerts', scope, nextAlerts);
    if (currentUserRef.current?.id) {
      updateUserWishlistInFirestore(currentUserRef.current.id, cleanIds, nextAlerts).catch(() => {});
    }
  };

  const handleToggleWishlist = (dealId: string) => {
    const exists = wishlistIds.includes(dealId);
    playSound(exists ? 'pop' : 'claim');
    const nextIds = exists ? wishlistIds.filter((id) => id !== dealId) : [...wishlistIds, dealId];
    const nextAlerts = { ...wishlistAlerts };
    if (exists) {
      delete nextAlerts[dealId];
    } else if (nextAlerts[dealId] === undefined) {
      nextAlerts[dealId] = true;
    }
    persistWishlist(nextIds, nextAlerts);
    const deal = deals.find((d) => d.id === dealId);
    const rawTitle = deal?.title || '';
    const title = rawTitle
      ? `«${rawTitle.length > 32 ? `${rawTitle.slice(0, 32)}...` : rawTitle}»`
      : 'Mahsulot';
    showToast(exists ? `${title} sevimlilardan chiqarildi` : `${title} sevimlilarga qo'shildi!`);
  };

  const handleToggleWishlistAlert = (dealId: string) => {
    const currentVal = wishlistAlerts[dealId] ?? true;
    const nextVal = !currentVal;
    const nextAlerts = { ...wishlistAlerts, [dealId]: nextVal };
    persistWishlist(wishlistIds, nextAlerts);
    showToast(nextVal ? "Narx o'zgarishi bo'yicha xabar yoqildi." : "Narx o'zgarishi xabari o'chirildi.");
  };

  const handleClearWishlist = () => {
    playSound('pop');
    persistWishlist([], {});
    showToast("Sevimlilar ro'yxati tozalandi.");
  };

  // Cart handlers (strictly scoped per user + Firestore sync)
  const persistCart = (next: CartItem[]) => {
    const scope = userScopeKeyRef.current;
    setCartItems(next);
    writeScopedJson('aksiyago_cart', scope, next);
    if (currentUserRef.current?.id) {
      updateUserCartInFirestore(
        currentUserRef.current.id,
        next.map((it) => ({
          dealId: it.deal.id,
          quantity: it.quantity,
          selectedVariant: it.selectedVariant,
          selected: it.selected,
        }))
      ).catch(() => {});
    }
  };

  const removeDealsFromWishlistAndModals = (removedIds: Set<string>) => {
    const scope = userScopeKeyRef.current;
    setWishlistIds((prev) => {
      const next = prev.filter((id) => !removedIds.has(id));
      writeScopedJson('aksiyago_wishlist', scope, next);
      return next;
    });
    setSelectedProductForDetail((prev) => (prev && removedIds.has(prev.id) ? null : prev));
    setSelectedDealForBooking((prev) => (prev && removedIds.has(prev.id) ? null : prev));
  };

  const handleAddToCart = (deal: Deal, quantity = 1, variant?: string) => {
    const maxRemaining = Math.max(0, (deal.totalItems || deal.totalCoupons || 10) - (deal.claimedCoupons || 0));
    if (maxRemaining <= 0) {
      showToast(`«${deal.title}» mahsuloti tugagan.`);
      return;
    }

    const existing = cartItems.find((it) => it.deal.id === deal.id);
    if (existing) {
      const nextQty = Math.min(maxRemaining, existing.quantity + quantity);
      const updated = cartItems.map((it) =>
        it.deal.id === deal.id
          ? {
              ...it,
              deal,
              quantity: nextQty,
              selectedVariant: variant || it.selectedVariant,
              selected: true,
            }
          : it
      );
      persistCart(updated);
    } else {
      persistCart([
        ...cartItems,
        { deal, quantity: Math.min(maxRemaining, quantity), selectedVariant: variant, selected: true },
      ]);
    }
    showToast(`«${deal.title.slice(0, 28)}...» savatga qo'shildi!`);
  };

  const handleUpdateCartQuantity = (dealId: string, delta: number) => {
    const updated = cartItems
      .map((it) => {
        if (it.deal.id !== dealId) return it;
        const liveDeal = deals.find((d) => d.id === dealId) || it.deal;
        const maxRemaining = Math.max(
          1,
          (liveDeal.totalItems || liveDeal.totalCoupons || 10) - (liveDeal.claimedCoupons || 0)
        );
        const nextQty = delta > 0 ? Math.min(maxRemaining, it.quantity + delta) : it.quantity + delta;
        return { ...it, quantity: nextQty };
      })
      .filter((it) => it.quantity > 0);
    persistCart(updated);
  };

  const handleToggleCartSelect = (dealId: string) => {
    persistCart(cartItems.map((it) => (it.deal.id === dealId ? { ...it, selected: !it.selected } : it)));
  };

  const handleToggleCartSelectAll = (selectAll: boolean) => {
    persistCart(cartItems.map((it) => ({ ...it, selected: selectAll })));
  };

  const handleRemoveCartItem = (dealId: string) => {
    persistCart(cartItems.filter((it) => it.deal.id !== dealId));
  };

  const handleRemoveSelectedCartItems = () => {
    persistCart(cartItems.filter((it) => !it.selected));
  };

  const handleCheckoutCart = async (
    selectedItems: CartItem[],
    paymentMethod: 'cash' | 'card',
    customerName: string,
    customerPhone: string,
    deliveryAddress: string,
    cardDetails?: { cardType: string; maskedNumber: string; bankName?: string },
    recipientMeta?: {
      firstName: string;
      lastName: string;
      deliveryType: 'pickup' | 'courier';
      paymentSubType: 'online_card' | 'on_delivery_cash_or_card';
    }
  ): Promise<string[]> => {
    const generatedCodes: string[] = [];
    const newReservations: Reservation[] = [];
    const newCoupons: Coupon[] = [];
    const activeScope = userScopeKeyRef.current;

    for (const item of selectedItems) {
      const { deal, quantity } = item;
      const bookingCode = `KU-BR-${Math.floor(1000 + Math.random() * 9000)}`;
      const reservationId = `res-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const expiresDate = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      const origSum = deal.originalPrice * quantity;
      const discSum = deal.discountPrice * quantity;
      const savedSum = Math.max(0, origSum - discSum);

      const newReservation: Reservation = {
        id: reservationId,
        bookingCode,
        dealId: deal.id,
        dealTitle: quantity > 1 ? `${deal.title} (${quantity} dona)` : deal.title,
        category: deal.category,
        storeName: deal.storeName,
        storeAddress: deliveryAddress || deal.storeAddress,
        storePhone: deal.storePhone,
        region: deal.region,
        district: deal.district,
        originalPrice: origSum,
        discountPrice: discSum,
        savedMoney: savedSum,
        paymentMethod,
        paymentSubType: recipientMeta?.paymentSubType || (paymentMethod === 'card' ? 'online_card' : 'on_delivery_cash_or_card'),
        deliveryType: recipientMeta?.deliveryType || 'pickup',
        cardDetails,
        customerFirstName: recipientMeta?.firstName,
        customerLastName: recipientMeta?.lastName,
        customerName,
        customerPhone,
        userId: currentUserRef.current?.id,
        status: 'reserved',
        reservedAt: new Date().toISOString(),
        expiresAt: expiresDate,
      };

      await saveReservationToFirestore(newReservation, quantity);
      recordReservationStatsInFirestore(savedSum, (deal.savedFoodKg || 0) * quantity, quantity).catch(() => {});
      generatedCodes.push(bookingCode);
      newReservations.push(newReservation);
      newCoupons.push(mapReservationToCoupon(newReservation));
    }

    setReservations((prev) => {
      const next = [...newReservations, ...prev];
      writeScopedJson('kuponuz_reservations', activeScope, next);
      return next;
    });

    setUserCoupons((prev) => {
      const next = [...newCoupons, ...prev];
      writeScopedJson('kuponuz_coupons', activeScope, next);
      return next;
    });

    const soldOutIds = new Set<string>();
    for (const item of selectedItems) {
      const liveDeal = deals.find((d) => d.id === item.deal.id) || item.deal;
      const total = liveDeal.totalItems || liveDeal.totalCoupons || 10;
      const nextClaimed = (liveDeal.claimedCoupons || 0) + item.quantity;
      if (nextClaimed >= total) {
        soldOutIds.add(item.deal.id);
      }
    }

    if (soldOutIds.size > 0) {
      removeDealsFromWishlistAndModals(soldOutIds);
    }

    // Keep deal record with claimedCoupons clamped at total so Vendor Tovarlar (Qoldiqlar)
    // shows live 0 dona ("Sotuvda yo'q"), while buyer storefront auto-hides it.
    setDeals((prev) =>
      prev.map((d) => {
        const ordered = selectedItems.find((it) => it.deal.id === d.id);
        if (!ordered) return d;
        const total = d.totalItems || d.totalCoupons || 10;
        const nextClaimed = Math.min(total, (d.claimedCoupons || 0) + ordered.quantity);
        return { ...d, claimedCoupons: nextClaimed };
      })
    );

    const purchasedIds = new Set(selectedItems.map((it) => it.deal.id));
    persistCart(cartItems.filter((it) => !purchasedIds.has(it.deal.id) && !soldOutIds.has(it.deal.id)));
    showToast(
      soldOutIds.size > 0
        ? `Buyurtma qabul qilindi! Kodlar: ${generatedCodes.join(', ')}. Tugagan mahsulot vitrinadan avtomatik yashirildi ("Sotuvda yo'q").`
        : `Buyurtma qabul qilindi! Kodlar: ${generatedCodes.join(', ')}`
    );
    return generatedCodes;
  };

  // Auth Handlers
  const handleOpenAuth = () => {
    setIsAuthModalOpen(true);
    playSound('click');
  };

  const handleAuthSuccess = async (user: UserProfile) => {
    const cleanUserPhone = user.phoneNumber.replace(/\D/g, '');
    const isAdmin = cleanUserPhone === MASTER_ADMIN_PHONE_DIGITS ||
      adminPhoneNumbers.some(p => p.replace(/\D/g, '') === cleanUserPhone && cleanUserPhone.length >= 9);

    const finalUser: UserProfile = {
      ...user,
      role: isAdmin ? 'admin' : user.role
    };
    const nextScope = getUserScopeKey(finalUser);

    setCurrentUser(finalUser);
    currentUserRef.current = finalUser;
    userScopeKeyRef.current = nextScope;

    // Immediately switch all private UI states to ONLY this user's scoped data
    const localWishlistRaw = readScopedJson<unknown>('aksiyago_wishlist', nextScope, []);
    const localWishlist = Array.isArray(localWishlistRaw)
      ? Array.from(new Set(localWishlistRaw.filter((id): id is string => typeof id === 'string' && id.length > 0)))
      : [];
    const localAlertsRaw = readScopedJson<unknown>('aksiyago_wishlist_alerts', nextScope, {});
    const localAlerts =
      localAlertsRaw && typeof localAlertsRaw === 'object' && !Array.isArray(localAlertsRaw)
        ? (localAlertsRaw as Record<string, boolean>)
        : {};
    const localCartRaw = readScopedJson<CartItem[]>('aksiyago_cart', nextScope, []);
    const localCart = Array.isArray(localCartRaw) ? localCartRaw : [];
    const localCouponsRaw = readScopedJson<Coupon[]>('kuponuz_coupons', nextScope, []);
    const localCoupons = Array.isArray(localCouponsRaw) ? localCouponsRaw : [];

    setWishlistIds(localWishlist);
    setWishlistAlerts(localAlerts);
    setCartItems(localCart);
    setCards(getStoredCards(nextScope));

    const ownRemoteCoupons = filterReservationsForUser(reservations, finalUser).map(mapReservationToCoupon);
    const mergedCoupons = [...ownRemoteCoupons];
    localCoupons.forEach((lc) => {
      if (!mergedCoupons.some((m) => m.bookingCode === lc.bookingCode || m.id === lc.id)) {
        mergedCoupons.push(lc);
      }
    });
    setUserCoupons(mergedCoupons);
    writeScopedJson('kuponuz_coupons', nextScope, mergedCoupons);

    const nextReadNotifs = readScopedReadNotifs(nextScope);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: nextReadNotifs.has(n.id) })));

    try {
      localStorage.setItem('kuponuz_user', JSON.stringify(finalUser));
      await saveUserToFirestore(finalUser);

      // Merge remote wishlist & cart strictly from this user's own document
      const remoteUser = await fetchUserById(finalUser.id);
      if (remoteUser) {
        const remoteIds = Array.isArray(remoteUser.wishlistIds) ? remoteUser.wishlistIds : [];
        const mergedIds = Array.from(new Set([...localWishlist, ...remoteIds]));
        const mergedAlerts = { ...(remoteUser.wishlistAlerts || {}), ...localAlerts };
        setWishlistIds(mergedIds);
        setWishlistAlerts(mergedAlerts);
        writeScopedJson('aksiyago_wishlist', nextScope, mergedIds);
        writeScopedJson('aksiyago_wishlist_alerts', nextScope, mergedAlerts);
        await updateUserWishlistInFirestore(finalUser.id, mergedIds, mergedAlerts);

        if (Array.isArray(remoteUser.cartItems) && remoteUser.cartItems.length > 0) {
          const nextCart = [...localCart];
          remoteUser.cartItems.forEach((rc) => {
            if (nextCart.some((it) => it.deal.id === rc.dealId)) return;
            const liveDeal = deals.find((d) => d.id === rc.dealId);
            if (!liveDeal) return;
            const total = liveDeal.totalItems || liveDeal.totalCoupons || 10;
            if (liveDeal.status !== 'active' || (liveDeal.claimedCoupons || 0) >= total) return;
            nextCart.push({
              deal: liveDeal,
              quantity: Math.max(1, rc.quantity || 1),
              selectedVariant: rc.selectedVariant,
              selected: rc.selected !== false,
            });
          });
          setCartItems(nextCart);
          writeScopedJson('aksiyago_cart', nextScope, nextCart);
        }
      }
    } catch (err) {
      console.warn('Could not save user profile', err);
    }

    setIsAuthModalOpen(false);
    fetchAllData();

    if (isAdmin) {
      setCurrentRole('admin');
      showToast(`👑 Xush kelibsiz, Super Administrator! Boshqaruv paneli faollashtirildi.`);
    } else {
      if (finalUser.role && finalUser.role !== currentRole) {
        setCurrentRole(finalUser.role);
      }
      showToast(`Xush kelibsiz, @${finalUser.nickname}! Tizimga muvaffaqiyatli kirdingiz.`);
    }

    if (pendingActionAfterAuth) {
      pendingActionAfterAuth();
      setPendingActionAfterAuth(null);
    }
  };

  const handleLogout = () => {
    try {
      localStorage.removeItem('kuponuz_user');
    } catch {
      // ignore
    }
    setCurrentUser(null);
    currentUserRef.current = null;
    userScopeKeyRef.current = 'guest';
    setCurrentRole('buyer');

    // Immediately reset all user-private states to clean guest scope
    const guestWishlist = readScopedJson<string[]>('aksiyago_wishlist', 'guest', []);
    const guestAlerts = readScopedJson<Record<string, boolean>>('aksiyago_wishlist_alerts', 'guest', {});
    const guestCart = readScopedJson<CartItem[]>('aksiyago_cart', 'guest', []);
    const guestCoupons = readScopedJson<Coupon[]>('kuponuz_coupons', 'guest', []);
    const guestReadNotifs = readScopedReadNotifs('guest');

    setWishlistIds(Array.isArray(guestWishlist) ? guestWishlist : []);
    setWishlistAlerts(guestAlerts && typeof guestAlerts === 'object' ? guestAlerts : {});
    setCartItems(Array.isArray(guestCart) ? guestCart : []);
    setCards(getStoredCards('guest'));
    setUserCoupons(Array.isArray(guestCoupons) ? guestCoupons : []);
    setActiveCoupon(null);
    setSelectedDealForBooking(null);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: guestReadNotifs.has(n.id) })));

    playSound('pop');
    showToast("Akkauntdan muvaffaqiyatli chiqildi.");
  };

  const handleRoleChangeWithAuth = (role: UserRole) => {
    if (role === 'admin') {
      if (!isUserAdmin) {
        showToast("Super Admin paneli faqat ruxsat etilgan adminlar uchun!");
        setIsAuthModalOpen(true);
        playSound('pop');
        return;
      }
      setCurrentRole('admin');
      fetchAllData();
      playSound('click');
      return;
    }

    if (role === 'vendor' && !currentUser) {
      setPendingActionAfterAuth(() => () => {
        setCurrentRole('vendor');
      });
      setIsAuthModalOpen(true);
      playSound('pop');
      showToast("Do'kon kabinetidan foydalanish uchun ro'yxatdan o'ting!");
      return;
    }

    setCurrentRole(role);
    if (role === 'buyer') {
      fetchAllData();
    }
    playSound('click');
  };

  const handleAddAdminPhone = async (newPhone: string): Promise<boolean> => {
    try {
      const updated = Array.from(new Set([...adminPhoneNumbers, newPhone]));
      setAdminPhoneNumbers(updated);
      await saveAdminPhoneNumbers(updated);
      showToast(`Admin raqami (${newPhone}) muvaffaqiyatli saqlandi!`);
      return true;
    } catch (err) {
      console.error('Failed to add admin phone:', err);
      return false;
    }
  };

  const handleRemoveAdminPhone = async (phoneToRemove: string): Promise<boolean> => {
    try {
      const updated = adminPhoneNumbers.filter(
        p => p.replace(/\D/g, '') !== phoneToRemove.replace(/\D/g, '')
      );
      setAdminPhoneNumbers(updated);
      await saveAdminPhoneNumbers(updated);
      showToast(`${phoneToRemove} adminlar ro'yxatidan chiqarildi.`);
      return true;
    } catch (err) {
      console.error('Failed to remove admin phone:', err);
      return false;
    }
  };

  // Step 1: User clicks "Band qilish (Bron)" on a deal -> Opens modal for payment selection
  const handleOpenBookingModal = (deal: Deal) => {
    setSelectedDealForBooking(deal);
    setActiveCoupon(null);
    setIsCouponModalOpen(true);
    playSound('click');
  };

  // Step 2: User confirms reservation with payment method (Karta orqali onlayn / Olganda to'lash)
  const handleConfirmReservation = async (
    paymentMethod: 'cash' | 'card',
    customerName: string,
    customerPhone: string,
    cardDetails?: { cardType: string; maskedNumber: string; bankName?: string },
    recipientMeta?: {
      firstName: string;
      lastName: string;
      paymentSubType: 'online_card' | 'on_delivery_cash_or_card';
    }
  ) => {
    if (!selectedDealForBooking) return;

    try {
      playSound('claim');
      const deal = selectedDealForBooking;
      const bookingCode = `KU-BR-${Math.floor(1000 + Math.random() * 9000)}`;
      const reservationId = `res-${Date.now()}`;
      const expiresDate = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

      const activeScope = userScopeKeyRef.current;

      const newReservation: Reservation = {
        id: reservationId,
        bookingCode,
        dealId: deal.id,
        dealTitle: deal.title,
        category: deal.category,
        storeName: deal.storeName,
        storeAddress: deal.storeAddress,
        storePhone: deal.storePhone,
        region: deal.region,
        district: deal.district,
        originalPrice: deal.originalPrice,
        discountPrice: deal.discountPrice,
        savedMoney: deal.savedMoney,
        paymentMethod,
        paymentSubType: recipientMeta?.paymentSubType || (paymentMethod === 'card' ? 'online_card' : 'on_delivery_cash_or_card'),
        deliveryType: 'pickup',
        cardDetails,
        customerFirstName: recipientMeta?.firstName,
        customerLastName: recipientMeta?.lastName,
        customerName,
        customerPhone,
        userId: currentUserRef.current?.id,
        status: 'reserved',
        reservedAt: new Date().toISOString(),
        expiresAt: expiresDate,
      };

      // Save to Firestore
      await saveReservationToFirestore(newReservation, 1);
      recordReservationStatsInFirestore(deal.savedMoney, deal.savedFoodKg || 0, 1).catch(() => {});

      // Create local Coupon representation
      const newCoupon = mapReservationToCoupon(newReservation);

      // Update states: switch from booking form to generated ticket view
      setSelectedDealForBooking(null);
      setActiveCoupon(newCoupon);
      setUserCoupons((prev) => {
        const next = [newCoupon, ...prev];
        writeScopedJson('kuponuz_coupons', activeScope, next);
        return next;
      });
      setReservations((prev) => {
        const next = [newReservation, ...prev];
        writeScopedJson('kuponuz_reservations', activeScope, next);
        return next;
      });

      // Check if deal is now sold out: hide from buyer storefront & cart/wishlist,
      // while preserving live 0-stock record in Vendor Tovarlar (Qoldiqlar)
      const maxItems = deal.totalItems || deal.totalCoupons || 10;
      const nextClaimed = Math.min(maxItems, (deal.claimedCoupons || 0) + 1);
      const isSoldOut = nextClaimed >= maxItems;

      setDeals((prev) =>
        prev.map((d) =>
          d.id === deal.id ? { ...d, claimedCoupons: nextClaimed } : d
        )
      );

      if (isSoldOut) {
        persistCart(cartItems.filter((it) => it.deal.id !== deal.id));
        removeDealsFromWishlistAndModals(new Set([deal.id]));
      }

      const soldOutNote = isSoldOut
        ? " Omborda 0 ta qolgani uchun 'Sotuvda yo'q' sifatida vitrinadan avtomatik yashirildi!"
        : '';

      if (paymentMethod === 'card' && cardDetails) {
        showToast(
          `«${deal.title}» band qilindi (${cardDetails.bankName || 'karta'} ${cardDetails.maskedNumber}). Kod: ${bookingCode}.${soldOutNote}`
        );
      } else {
        showToast(
          `«${deal.title}» muvaffaqiyatli band qilindi! To'lov do'kondan olib ketayotganda amalga oshiriladi. Kod: ${bookingCode}.${soldOutNote}`
        );
      }
    } catch (err) {
      console.error('Band qilishda xatolik:', err);
      showToast('Band qilishda xatolik yuz berdi. Iltimos qaytadan urinib ko\'ring.');
    }
  };

  // Cashier: Redeem / Complete reservation by booking code
  const handleConfirmRedeemReservation = async (bookingCode: string): Promise<boolean> => {
    const foundIndex = reservations.findIndex(
      (r) => r.bookingCode.toUpperCase() === bookingCode.toUpperCase()
    );

    if (foundIndex === -1) return false;

    const res = reservations[foundIndex];
    if (res.status === 'completed') return false;

    try {
      await markReservationCompletedInFirestore(res.id);

      // Update local state
      const updated = { ...res, status: 'completed' as const };
      setReservations((prev) => prev.map((r) => (r.id === res.id ? updated : r)));
      setUserCoupons((prev) =>
        prev.map((c) => (c.id === res.id ? { ...c, status: 'used' } : c))
      );
      if (activeCoupon?.id === res.id) {
        setActiveCoupon((prev) => (prev ? { ...prev, status: 'used' } : null));
      }

      showToast(`Kod ${bookingCode} tasdiqlandi! Mahsulot xaridorga topshirildi.`);
      return true;
    } catch {
      return false;
    }
  };

  // Redeem Coupon directly from CouponModal (Cashier action)
  const handleRedeemCoupon = async (couponId: string) => {
    try {
      await markReservationCompletedInFirestore(couponId);
      setUserCoupons((prev) =>
        prev.map((c) => (c.id === couponId ? { ...c, status: 'used' } : c))
      );
      if (activeCoupon?.id === couponId) {
        setActiveCoupon((prev) => (prev ? { ...prev, status: 'used' } : null));
      }
      showToast('Kassir to\'lovni qabul qildi va mahsulot topshirildi deb tasdiqladi!');
    } catch (err) {
      console.error('Kuponni ishlatishda xatolik:', err);
    }
  };

  // Open Direct Chat for Deal
  const handleOpenChat = (deal: Deal) => {
    setChatDeal(deal);
    setIsChatModalOpen(true);
    playSound('click');
  };

  // New Deal created by Vendor (auto-registers real partner store in Firestore)
  const handleDealCreated = async (newDeal: Deal) => {
    setDeals((prev) => [newDeal, ...prev.filter((d) => d.id !== newDeal.id)]);
    await saveDealToFirestore(newDeal);

    if (newDeal.storeName && newDeal.storeName.trim() && newDeal.storePhone && newDeal.storePhone.trim()) {
      const storeExists = stores.some(
        (s) =>
          (newDeal.storeId && s.id === newDeal.storeId) ||
          s.name.trim().toLowerCase() === newDeal.storeName.trim().toLowerCase()
      );
      if (!storeExists) {
        const cleanStoreId =
          (newDeal.storeId || `store-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '') || `store-${Date.now()}`;
        const newStore: StoreType = {
          id: cleanStoreId,
          name: newDeal.storeName.trim(),
          category: newDeal.category,
          phone: newDeal.storePhone.trim(),
          region: newDeal.region,
          district: newDeal.district || newDeal.region,
          address: newDeal.storeAddress || '',
          lat: newDeal.lat || 41.3111,
          lng: newDeal.lng || 69.2797,
          isVerified: false,
          logoUrl: newDeal.imageUrl || '',
          rating: 0,
          reviewsCount: 0,
          hasVip: Boolean(newDeal.isVipTop),
          hasBanner: false,
          sellerType: newDeal.sellerType,
        };
        setStores((prev) => [newStore, ...prev]);
        await saveStoreToFirestore(newStore);
      }
    }

    showToast(`«${newDeal.title}» e'loni Super Admin tekshiruviga yuborildi! Tasdiqlangach saytda ko'rinadi.`);
  };

  // Vendor Service Purchased
  const handleServicePurchased = async (details: any, maybeDealId?: string) => {
    try {
      const targetDealId = typeof details === 'string' ? maybeDealId : details?.dealId;
      const targetDeal = deals.find((d) => d.id === targetDealId) || deals[0];
      const targetStore =
        stores.find((s) => s.id === targetDeal?.storeId || s.name === targetDeal?.storeName) || stores[0];

      const payload = typeof details === 'string'
        ? {
            serviceType: details,
            dealId: targetDealId,
            storeId: targetStore?.id || '',
            storeName: targetStore?.name || currentUser?.nickname || '',
            paymentMethod: 'click',
          }
        : {
            ...details,
            storeId: targetStore?.id || details?.storeId || '',
            storeName: targetStore?.name || details?.storeName || currentUser?.nickname || '',
          };

      const res = await fetch('/api/monetization/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "To'lov jarayonida xatolik yuz berdi");
      }

      // Update deals state immediately and persist to Firestore
      if (payload.serviceType === 'vip_top') {
        const target = payload.dealId || (deals.length > 0 ? deals[0].id : undefined);
        if (target) {
          setDeals((prev) =>
            prev.map((d) => (d.id === target ? { ...d, isVipTop: true } : d))
          );
          await updateDealVipInFirestore(target, true);
        }
      }

      // Update stores banner immediately and persist to Firestore
      if (payload.serviceType === 'home_banner' && targetStore?.id) {
        setStores((prev) =>
          prev.map((s) => (s.id === targetStore.id ? { ...s, hasBanner: true } : s))
        );
        await updateStoreBannerInFirestore(targetStore.id, true);
      }

      fetchAllData();
      showToast(data.message || 'Xizmat muvaffaqiyatli faollashtirildi!');
      return data;
    } catch (err: any) {
      console.error('Xizmat buyurtma qilishda xatolik:', err);
      showToast(err.message || 'Xizmat sotib olishda xatolik yuz berdi');
      throw err;
    }
  };

  // Super Admin: Approve Deal
  const handleApproveDeal = async (dealId: string) => {
    try {
      await fetch(`/api/deals/${dealId}/approve`, { method: 'POST' });
      await updateDealStatusInFirestore(dealId, 'active');
      setDeals((prev) => prev.map((d) => (d.id === dealId ? { ...d, status: 'active' } : d)));
      playSound('claim');
      showToast('E\'lon tasdiqlandi va saytda barcha foydalanuvchilarga ko\'rindi!');
    } catch (err) {
      console.error('Aksiyani tasdiqlashda xatolik:', err);
    }
  };

  // Super Admin: Reject Deal
  const handleRejectDeal = async (dealId: string, reason: string) => {
    try {
      await fetch(`/api/deals/${dealId}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });
      await updateDealStatusInFirestore(dealId, 'rejected', reason);
      setDeals((prev) => prev.map((d) => (d.id === dealId ? { ...d, status: 'rejected' } : d)));
      playSound('click');
      showToast('E\'lon rad etildi.');
    } catch (err) {
      console.error('Aksiyani rad etishda xatolik:', err);
    }
  };

  // Super Admin: Toggle Store Verification (persisted in Firestore)
  const handleToggleVerifyStore = async (storeId: string) => {
    const target = stores.find((s) => s.id === storeId);
    const nextVerified = !target?.isVerified;
    try {
      await fetch(`/api/stores/${storeId}/verify`, { method: 'POST' }).catch(() => {});
      await toggleStoreVerificationInFirestore(storeId, nextVerified);
      setStores((prev) =>
        prev.map((s) => (s.id === storeId ? { ...s, isVerified: nextVerified } : s))
      );
      playSound('click');
      showToast(
        nextVerified
          ? `«${target?.name || "Do'kon"}» rasmiy tasdiqlandi!`
          : `«${target?.name || "Do'kon"}» tasdiqlash belgisi olib tashlandi.`
      );
    } catch (err) {
      console.error("Do'konni verifikatsiya qilishda xatolik:", err);
    }
  };

  // Super Admin: Delete Store and its deals
  const handleDeleteStore = async (storeId: string) => {
    const targetStore = stores.find((s) => s.id === storeId);
    try {
      await fetch(`/api/stores/${storeId}`, { method: 'DELETE' });
    } catch {
      // Safe fallback even if backend restarted
    }

    try {
      await deleteStoreInFirestore(storeId, targetStore?.name);

      const removedDealIds = new Set(
        deals
          .filter((d) => d.storeId === storeId || (targetStore?.name && d.storeName === targetStore.name))
          .map((d) => d.id)
      );

      setStores((prev) => prev.filter((s) => s.id !== storeId));
      setDeals((prev) => prev.filter((d) => !removedDealIds.has(d.id)));
      persistCart(cartItems.filter((it) => !removedDealIds.has(it.deal.id)));
      removeDealsFromWishlistAndModals(removedDealIds);

      playSound('pop');
      showToast(
        `«${targetStore?.name || 'Do\'kon'}» va uning barcha e'lonlari olib tashlandi.`
      );
    } catch (err) {
      console.error('Do\'konni olib tashlashda xatolik:', err);
      showToast('Do\'konni olib tashlashda xatolik yuz berdi.');
    }
  };

  // Super Admin: Delete a specific deal
  const handleDeleteDeal = async (dealId: string) => {
    const targetDeal = deals.find((d) => d.id === dealId);
    try {
      await fetch(`/api/deals/${dealId}`, { method: 'DELETE' });
    } catch {
      // Safe fallback even if backend restarted
    }

    try {
      await deleteDealInFirestore(dealId);
      setDeals((prev) => prev.filter((d) => d.id !== dealId));
      persistCart(cartItems.filter((it) => it.deal.id !== dealId));
      removeDealsFromWishlistAndModals(new Set([dealId]));

      playSound('pop');
      showToast(`«${targetDeal?.title || 'E\'lon'}» saytdan olib tashlandi.`);
    } catch (err) {
      console.error('E\'lonni olib tashlashda xatolik:', err);
      showToast('E\'lonni olib tashlashda xatolik yuz berdi.');
    }
  };

  // Vendor: Update / Restock product inventory
  const handleUpdateDealStock = async (dealId: string, newTotalItems: number): Promise<void> => {
    try {
      await fetch(`/api/deals/${dealId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ totalItems: newTotalItems, totalCoupons: newTotalItems }),
      }).catch(() => {});
      await updateDealStockInFirestore(dealId, newTotalItems);
      setDeals((prev) =>
        prev.map((d) =>
          d.id === dealId ? { ...d, totalItems: newTotalItems, totalCoupons: newTotalItems } : d
        )
      );
      playSound('claim');
      showToast(`Mahsulot qoldig'i ${newTotalItems} donaga yangilandi!`);
    } catch (err) {
      console.error("Qoldiqni yangilashda xatolik:", err);
      showToast("Qoldiqni yangilashda xatolik yuz berdi.");
    }
  };

  // Super Admin: Broadcast Push & Telegram (persisted to Firestore for all users)
  const handleBroadcastPush = async (title: string, message: string, sendTelegram: boolean) => {
    try {
      const notif: AppNotification = {
        id: `notif-${Date.now()}`,
        title: title.trim(),
        message: message.trim(),
        type: sendTelegram ? 'telegram_post' : 'system',
        timestamp: new Date().toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' }),
        read: false,
      };
      await saveNotificationToFirestore(notif);
      await fetch('/api/admin/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, message, sendTelegram }),
      }).catch(() => {});
      setNotifications((prev) => [notif, ...prev.filter((n) => n.id !== notif.id)]);
      showToast(`Ommaviy xabar barcha foydalanuvchilarga yuborildi! Telegram: ${sendTelegram ? 'Faol' : "O'chirilgan"}`);
    } catch (err) {
      console.error("Ommaviy xabar jo'natishda xatolik:", err);
      showToast("Xabarni yuborishda xatolik yuz berdi.");
    }
  };

  // Super Admin: Clear all existing demo/test data from server & Firestore
  const handleClearAllDemoData = async () => {
    try {
      await fetch('/api/admin/clear-all-data', { method: 'POST' }).catch(() => {});
      const summary = await clearAllFirestoreDemoData();

      setDeals([]);
      setStores([]);
      setReservations([]);
      setNotifications([]);
      setUserCoupons([]);
      setCartItems([]);
      setWishlistIds([]);
      setWishlistAlerts({});
      setStats(ZERO_STATS);

      const scope = userScopeKeyRef.current;
      writeScopedJson('kuponuz_coupons', scope, []);
      writeScopedJson('kuponuz_reservations', scope, []);
      writeScopedJson('aksiyago_cart', scope, []);
      writeScopedJson('aksiyago_wishlist', scope, []);
      writeScopedJson('aksiyago_wishlist_alerts', scope, {});
      writeScopedJson('aksiyago_read_notifs', scope, []);

      playSound('pop');
      if (summary.blockedCollections.length > 0) {
        showToast(
          `E'lonlar (${summary.deletedDeals}) va do'konlar (${summary.deletedStores}) tozalandi. Xavfsizlik qoidasi sababli eski ${summary.blockedCollections.join(', ')} yozuvlarini Firebase Console dan o'chirish kerak.`
        );
      } else {
        showToast(
          `Barcha eski ma'lumotlar tozalandi: ${summary.deletedDeals} e'lon, ${summary.deletedStores} do'kon, ${summary.deletedReservations} band, ${summary.deletedNotifications} xabar.`
        );
      }
    } catch (err) {
      console.error("Ma'lumotlarni tozalashda xatolik:", err);
      showToast("Ma'lumotlarni tozalashda xatolik yuz berdi.");
    }
  };

  // Mark all current notifications as read immediately so bell badge clears
  const handleOpenNotifications = () => {
    const scope = userScopeKeyRef.current;
    const readIds = readScopedReadNotifs(scope);
    notifications.forEach((n) => readIds.add(n.id));
    writeScopedJson('aksiyago_read_notifs', scope, Array.from(readIds));
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setIsNotificationsOpen(true);
    playSound('click');
  };

  const inStockActiveDeals = deals.filter((d) => {
    const total = d.totalItems || d.totalCoupons || 10;
    return d.status === 'active' && (d.claimedCoupons || 0) < total;
  });
  const wishlistDeals = inStockActiveDeals.filter((d) => wishlistIds.includes(d.id));
  const cartTotalCount = cartItems.reduce((sum, it) => sum + it.quantity, 0);

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-neutral-900 font-sans flex flex-col selection:bg-amber-200 selection:text-neutral-950">
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Top Main Navigation Header */}
      <Header
        currentRole={currentRole}
        onRoleChange={handleRoleChangeWithAuth}
        selectedRegion={selectedRegion}
        onRegionChange={handleRegionChange}
        selectedDistrict={selectedDistrict}
        onDistrictChange={handleDistrictChange}
        useGps={useGps}
        onToggleGps={handleToggleGps}
        wishlistCount={wishlistDeals.length}
        couponsCount={userCoupons.length}
        cartCount={cartTotalCount}
        unreadNotifsCount={notifications.filter((n) => !n.read).length}
        cardsCount={cards.length}
        currentUser={currentUser}
        adminPhoneNumbers={adminPhoneNumbers}
        onOpenAuth={handleOpenAuth}
        onLogout={handleLogout}
        onOpenMap={() => {
          setIsMapModalOpen(true);
          playSound('click');
        }}
        onOpenWishlist={() => {
          setIsWishlistModalOpen(true);
          playSound('click');
        }}
        onOpenCoupons={() => {
          setSelectedDealForBooking(null);
          setActiveCoupon(null);
          setIsCouponModalOpen(true);
          playSound('click');
        }}
        onOpenCart={() => {
          setIsCartModalOpen(true);
          playSound('click');
        }}
        onOpenCards={() => {
          setIsCardsModalOpen(true);
          playSound('click');
        }}
        onOpenNotifs={handleOpenNotifications}
        onOpenCatalog={() => {
          setIsCatalogModalOpen(true);
          playSound('click');
        }}
      />

      {/* Main App Content Body */}
      <main className="flex-1 max-w-[1720px] w-full mx-auto px-2.5 sm:px-6 lg:px-8 pt-3 sm:pt-6 pb-28 lg:pb-12">
        {(currentRole === 'buyer' || (currentRole === 'admin' && !isUserAdmin) || (currentRole === 'vendor' && !isUserVendor)) && (
          <ClientView
            deals={deals}
            stores={stores}
            stats={stats}
            selectedRegion={selectedRegion}
            onRegionChange={handleRegionChange}
            selectedDistrict={selectedDistrict}
            useGps={useGps}
            gpsRadiusKm={gpsRadiusKm}
            onGpsRadiusChange={(km) => {
              setGpsRadiusKm(km);
              showToast(
                km ? `📍 GPS radiusi ${km} km ga sozlandi.` : '📍 Barcha masofadagi aksiyalar ko\'rsatilmoqda.'
              );
            }}
            onToggleGps={handleToggleGps}
            userLat={userCoords.lat}
            userLng={userCoords.lng}
            wishlistIds={wishlistIds}
            wishlistBadgeCount={wishlistDeals.length}
            onToggleWishlist={handleToggleWishlist}
            onClaimCoupon={handleOpenBookingModal}
            onOpenChat={handleOpenChat}
            onOpenMap={() => setIsMapModalOpen(true)}
            onOpenCatalog={() => {
              setIsCatalogModalOpen(true);
              playSound('click');
            }}
            selectedCategory={selectedCatalogCategory}
            onSelectCategory={(cat) => {
              setSelectedCatalogCategory(cat);
            }}
            cartItems={cartItems}
            onOpenProductDetail={(deal) => {
              setSelectedProductForDetail(deal);
              playSound('click');
            }}
            onAddToCart={(deal, qty = 1) => handleAddToCart(deal, qty)}
            onUpdateCartQuantity={handleUpdateCartQuantity}
            onOpenCart={() => {
              setIsCartModalOpen(true);
              playSound('click');
            }}
            onOpenCoupons={() => {
              setSelectedDealForBooking(null);
              setActiveCoupon(null);
              setIsCouponModalOpen(true);
              playSound('click');
            }}
            onOpenWishlist={() => {
              setIsWishlistModalOpen(true);
              playSound('click');
            }}
          />
        )}

        {currentRole === 'vendor' && isUserVendor && (
          <VendorView
            deals={deals}
            stores={stores}
            reservations={reservations}
            cards={cards}
            onDealCreated={handleDealCreated}
            onUpdateDealStock={handleUpdateDealStock}
            onServicePurchased={handleServicePurchased}
            onOpenChat={handleOpenChat}
            onConfirmRedeemReservation={handleConfirmRedeemReservation}
          />
        )}

        {currentRole === 'admin' && isUserAdmin && (
          <AdminView
            deals={deals}
            stores={stores}
            stats={stats as any}
            adminPhoneNumbers={adminPhoneNumbers}
            onAddAdminPhone={handleAddAdminPhone}
            onRemoveAdminPhone={handleRemoveAdminPhone}
            currentUserPhone={currentUser?.phoneNumber || ''}
            onApproveDeal={handleApproveDeal}
            onRejectDeal={handleRejectDeal}
            onDeleteDeal={handleDeleteDeal}
            onToggleVerifyStore={handleToggleVerifyStore}
            onDeleteStore={handleDeleteStore}
            onBroadcastPush={handleBroadcastPush}
            onRefreshDeals={fetchAllData}
            onClearAllDemoData={handleClearAllDemoData}
          />
        )}
      </main>

      {/* Modals & Drawers */}
      <CouponModal
        coupon={activeCoupon}
        selectedDeal={selectedDealForBooking}
        isOpen={isCouponModalOpen}
        currentUser={currentUser}
        userCoupons={userCoupons}
        cards={cards}
        onOpenCardsModal={() => {
          setIsCardsModalOpen(true);
          playSound('click');
        }}
        onClose={() => {
          setIsCouponModalOpen(false);
          setSelectedDealForBooking(null);
          setActiveCoupon(null);
        }}
        onSelectCoupon={(c) => {
          setActiveCoupon(c);
        }}
        onConfirmReservation={handleConfirmReservation}
        onRedeem={handleRedeemCoupon}
      />

      <CardsModal
        isOpen={isCardsModalOpen}
        onClose={() => setIsCardsModalOpen(false)}
        cards={cards}
        onCardsChange={(newCards) => {
          setCards(newCards);
          saveStoredCards(newCards, userScopeKeyRef.current);
        }}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        adminPhoneNumbers={adminPhoneNumbers}
        onClose={() => {
          setIsAuthModalOpen(false);
          setPendingActionAfterAuth(null);
        }}
        onSuccess={handleAuthSuccess}
      />

      <DirectChatModal
        deal={chatDeal}
        isOpen={isChatModalOpen}
        onClose={() => setIsChatModalOpen(false)}
        currentUser={{ name: currentUser ? `@${currentUser.nickname}` : 'Mijoz', role: currentRole }}
      />

      <InteractiveMapModal
        isOpen={isMapModalOpen}
        onClose={() => setIsMapModalOpen(false)}
        deals={inStockActiveDeals}
        stores={stores}
        selectedRegion={selectedRegion}
        onRegionChange={(reg) => {
          handleRegionChange(reg);
          showToast(`📍 Tanlangan viloyat: ${reg}`);
        }}
        selectedDistrict={selectedDistrict}
        onSelectDistrict={(dist) => {
          handleDistrictChange(dist);
          if (dist !== 'Barcha tumanlar') {
            showToast(`📍 Tanlangan hudud: ${dist}`);
          }
        }}
        userLat={userCoords.lat}
        userLng={userCoords.lng}
        useGps={useGps}
        gpsRadiusKm={gpsRadiusKm}
        onGpsRadiusChange={(km) => {
          setGpsRadiusKm(km);
          showToast(
            km ? `📍 GPS radiusi ${km} km ga sozlandi.` : '📍 Barcha masofadagi aksiyalar ko\'rsatilmoqda.'
          );
        }}
        onToggleGps={handleToggleGps}
        onLocateGps={() => handleLocateGps()}
        onSelectDeal={(deal) => {
          handleOpenBookingModal(deal);
        }}
      />

      <WishlistModal
        isOpen={isWishlistModalOpen}
        onClose={() => setIsWishlistModalOpen(false)}
        wishlistDeals={wishlistDeals}
        alertsEnabled={wishlistAlerts}
        onToggleAlert={handleToggleWishlistAlert}
        onRemoveFromWishlist={handleToggleWishlist}
        onClearWishlist={handleClearWishlist}
        onClaimCoupon={handleOpenBookingModal}
        onAddToCart={(deal, qty = 1) => handleAddToCart(deal, qty)}
        onOpenProductDetail={(deal) => {
          setSelectedProductForDetail(deal);
          playSound('click');
        }}
      />

      <CatalogModal
        isOpen={isCatalogModalOpen}
        onClose={() => setIsCatalogModalOpen(false)}
        onSelectCategory={(cat) => {
          setSelectedCatalogCategory(cat);
          playSound('click');
          showToast(`«${cat}» toifasi bo'yicha e'lonlar saralandi`);
        }}
      />

      <NotificationsDrawer
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        notifications={notifications}
        onSelectDeal={(dealId) => {
          const found = deals.find((d) => d.id === dealId);
          if (found) handleOpenBookingModal(found);
        }}
      />

      <ProductDetailModal
        deal={selectedProductForDetail}
        isOpen={Boolean(selectedProductForDetail)}
        isWishlisted={selectedProductForDetail ? wishlistIds.includes(selectedProductForDetail.id) : false}
        onClose={() => setSelectedProductForDetail(null)}
        onAddToCart={handleAddToCart}
        onInstantBook={handleOpenBookingModal}
        onToggleWishlist={handleToggleWishlist}
        onOpenChat={handleOpenChat}
      />

      <CartModal
        isOpen={isCartModalOpen}
        items={cartItems}
        allDeals={deals}
        wishlistIds={wishlistIds}
        cards={cards}
        currentUser={currentUser}
        onClose={() => setIsCartModalOpen(false)}
        onUpdateQuantity={handleUpdateCartQuantity}
        onToggleItemSelect={handleToggleCartSelect}
        onToggleSelectAll={handleToggleCartSelectAll}
        onRemoveItem={handleRemoveCartItem}
        onRemoveSelected={handleRemoveSelectedCartItems}
        onToggleWishlist={handleToggleWishlist}
        onQuickAddDeal={(deal) => handleAddToCart(deal, 1)}
        onOpenCardsModal={() => {
          setIsCardsModalOpen(true);
          playSound('click');
        }}
        onOpenMap={() => {
          setIsMapModalOpen(true);
          playSound('click');
        }}
        onCheckoutCart={handleCheckoutCart}
      />

      {/* Toast Notification Banner - safe above bottom bar on mobile */}
      {toastMessage && (
        <div className="fixed bottom-20 lg:bottom-6 right-3 sm:right-6 left-3 sm:left-auto z-50 max-w-sm bg-[#0C0D0E]/95 backdrop-blur-md text-white p-3.5 sm:p-4 rounded-2xl shadow-2xl border border-[#D9B382]/35 flex items-start gap-3 animate-fade-in">
          <div className="w-2 h-2 rounded-full bg-amber-500 mt-1.5 shrink-0" />
          <p className="text-xs font-semibold leading-relaxed flex-1">{toastMessage}</p>
          <button
            onClick={() => setToastMessage(null)}
            className="text-amber-400 hover:text-white text-xs font-bold px-1 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Footer */}
      <footer className="bg-[#0C0D0E] text-neutral-300 py-8 border-t border-[#D9B382]/20 mt-auto mb-14 lg:mb-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2.5">
            <span className="font-extrabold text-sm tracking-tight">
              <span className="text-white">Chaqmoq</span>
              <span className="text-amber-500">Go</span>
            </span>
            <span className="text-neutral-600">•</span>
            <span>Butun O'zbekiston bo'yicha e'lonlar, chegirmalar va aksiyalar platformasi</span>
          </div>
          <div className="flex items-center gap-4 text-neutral-400 flex-wrap">
            <span>Toshkent, Samarqand, Andijon, Farg'ona, Buxoro...</span>
            <span>Telegram: <a href="https://t.me/chaqmoqgo_deals" target="_blank" rel="noreferrer" className="text-amber-400 font-bold hover:underline">@chaqmoqgo_deals</a></span>
            <span>© {new Date().getFullYear()} ChaqmoqGo</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
