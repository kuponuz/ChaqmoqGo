import {
  collection,
  getDocs,
  getDoc,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  increment
} from 'firebase/firestore';
import { db } from './firebase';
import { Deal, Store, Reservation, AppNotification, PlatformStats, UserProfile } from '../types';

// Firestore collection names
const DEALS_COLLECTION = 'deals';
const STORES_COLLECTION = 'stores';
const RESERVATIONS_COLLECTION = 'reservations';
const NOTIFICATIONS_COLLECTION = 'notifications';
const STATS_COLLECTION = 'stats';
const USERS_COLLECTION = 'users';

export async function initFirestoreSeed(): Promise<void> {
  // Demo seeding intentionally disabled for real production launch.
  return;
}

const CUSTOM_DEALS_CACHE_KEY = 'aksiyago_custom_deals';
const DELETED_STORES_CACHE_KEY = 'aksiyago_deleted_stores';
const DELETED_DEALS_CACHE_KEY = 'aksiyago_deleted_deals';

function getDeletedStoreIds(): string[] {
  try {
    const raw = localStorage.getItem(DELETED_STORES_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

function addDeletedStoreId(storeId: string): void {
  try {
    const current = getDeletedStoreIds();
    if (!current.includes(storeId)) {
      localStorage.setItem(DELETED_STORES_CACHE_KEY, JSON.stringify([...current, storeId]));
    }
  } catch {
    // ignore
  }
}

function getDeletedDealIds(): string[] {
  try {
    const raw = localStorage.getItem(DELETED_DEALS_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

function addDeletedDealId(dealId: string): void {
  try {
    const current = getDeletedDealIds();
    if (!current.includes(dealId)) {
      localStorage.setItem(DELETED_DEALS_CACHE_KEY, JSON.stringify([...current, dealId]));
    }
  } catch {
    // ignore
  }
}

function stripUndefined<T extends Record<string, any>>(obj: T): Record<string, any> {
  const clean: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      clean[k] = v;
    }
  }
  return clean;
}

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

function logFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
  };
  console.warn('Firestore Error:', JSON.stringify(errInfo));
}

function getCachedCustomDeals(): Deal[] {
  try {
    const raw = localStorage.getItem(CUSTOM_DEALS_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

function saveCustomDealToCache(deal: Deal): void {
  try {
    const current = getCachedCustomDeals();
    const filtered = current.filter((d) => d.id !== deal.id);
    localStorage.setItem(CUSTOM_DEALS_CACHE_KEY, JSON.stringify([deal, ...filtered]));
  } catch {
    // ignore
  }
}

export async function fetchDealsFromFirestore(): Promise<Deal[]> {
  const cached = getCachedCustomDeals();
  const deletedStoreIds = new Set(getDeletedStoreIds());
  const deletedDealIds = new Set(getDeletedDealIds());

  const isDealNotDeleted = (d: Deal) => !deletedStoreIds.has(d.storeId) && !deletedDealIds.has(d.id);

  try {
    const snap = await getDocs(collection(db, DEALS_COLLECTION));
    let remoteDeals: Deal[] = [];
    if (!snap.empty) {
      remoteDeals = snap.docs.map((d) => ({ ...d.data(), id: d.id } as Deal));
    }

    // Merge any locally cached custom deals not yet present in remoteDeals
    const merged = [...remoteDeals];
    cached.forEach((cd) => {
      if (!merged.some((r) => r.id === cd.id)) {
        merged.unshift(cd);
      }
    });
    return merged.filter(isDealNotDeleted);
  } catch (err) {
    logFirestoreError(err, OperationType.GET, DEALS_COLLECTION);
    return cached.filter(isDealNotDeleted);
  }
}

export async function fetchStoresFromFirestore(): Promise<Store[]> {
  const deletedStoreIds = new Set(getDeletedStoreIds());
  try {
    const snap = await getDocs(collection(db, STORES_COLLECTION));
    if (!snap.empty) {
      return snap.docs
        .map((d) => ({ ...d.data(), id: d.id } as Store))
        .filter((s) => !deletedStoreIds.has(s.id));
    }
    return [];
  } catch (err) {
    logFirestoreError(err, OperationType.GET, STORES_COLLECTION);
    return [];
  }
}

export async function fetchReservationsFromFirestore(): Promise<Reservation[]> {
  try {
    const q = query(collection(db, RESERVATIONS_COLLECTION), orderBy('reservedAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...d.data(), id: d.id } as Reservation));
  } catch (err) {
    // If index or error, fallback to simple getDocs
    try {
      const snap = await getDocs(collection(db, RESERVATIONS_COLLECTION));
      return snap.docs.map((d) => ({ ...d.data(), id: d.id } as Reservation));
    } catch (innerErr) {
      logFirestoreError(innerErr, OperationType.GET, RESERVATIONS_COLLECTION);
      return [];
    }
  }
}

export async function saveReservationToFirestore(reservation: Reservation, quantity = 1): Promise<void> {
  try {
    await setDoc(doc(db, RESERVATIONS_COLLECTION, reservation.id), stripUndefined(reservation));
    
    // Increment deal's claimed count (when >= total, storefront hides it as "Sotuvda yo'q" while Vendor Tovarlar sees 0 remaining)
    const dealRef = doc(db, DEALS_COLLECTION, reservation.dealId);
    try {
      const snap = await getDoc(dealRef);
      if (snap.exists()) {
        const data = snap.data();
        const currentClaimed = Number(data.claimedCoupons || 0);
        const total = Number(data.totalItems || data.totalCoupons || 10);
        const nextClaimed = Math.min(total, currentClaimed + Math.max(1, quantity));

        await updateDoc(dealRef, {
          claimedCoupons: nextClaimed,
        });

        // Update local custom deals cache if present
        const cached = getCachedCustomDeals();
        const idx = cached.findIndex((d) => d.id === reservation.dealId);
        if (idx !== -1) {
          cached[idx] = { ...cached[idx], claimedCoupons: nextClaimed };
          try {
            localStorage.setItem(CUSTOM_DEALS_CACHE_KEY, JSON.stringify(cached));
          } catch {}
        }
      }
    } catch {
      // safe fallback
    }
  } catch (err) {
    logFirestoreError(err, OperationType.WRITE, `${RESERVATIONS_COLLECTION}/${reservation.id}`);
  }
}

export async function updateDealStockInFirestore(dealId: string, newTotalItems: number): Promise<void> {
  const safeTotal = Math.max(0, Math.floor(newTotalItems));
  const cached = getCachedCustomDeals();
  const idx = cached.findIndex((d) => d.id === dealId);
  if (idx !== -1) {
    cached[idx] = { ...cached[idx], totalItems: safeTotal, totalCoupons: safeTotal };
    try {
      localStorage.setItem(CUSTOM_DEALS_CACHE_KEY, JSON.stringify(cached));
    } catch {}
  }

  try {
    await setDoc(
      doc(db, DEALS_COLLECTION, dealId),
      { totalItems: safeTotal, totalCoupons: safeTotal },
      { merge: true }
    );
  } catch (err) {
    logFirestoreError(err, OperationType.UPDATE, `${DEALS_COLLECTION}/${dealId}`);
  }
}

export async function deleteDealInFirestore(dealId: string): Promise<void> {
  addDeletedDealId(dealId);

  const cachedDeals = getCachedCustomDeals();
  if (cachedDeals.length > 0) {
    const remaining = cachedDeals.filter((d) => d.id !== dealId);
    try {
      localStorage.setItem(CUSTOM_DEALS_CACHE_KEY, JSON.stringify(remaining));
    } catch {
      // ignore
    }
  }

  try {
    await deleteDoc(doc(db, DEALS_COLLECTION, dealId));
  } catch (err) {
    logFirestoreError(err, OperationType.DELETE, `${DEALS_COLLECTION}/${dealId}`);
  }
}

export async function saveDealToFirestore(deal: Deal): Promise<void> {
  saveCustomDealToCache(deal);
  try {
    await setDoc(doc(db, DEALS_COLLECTION, deal.id), stripUndefined(deal));
  } catch (err) {
    logFirestoreError(err, OperationType.WRITE, `${DEALS_COLLECTION}/${deal.id}`);
  }
}

export async function updateDealStatusInFirestore(dealId: string, status: 'active' | 'pending_review' | 'rejected', rejectionReason?: string): Promise<void> {
  // Update cache if deal exists there
  const cached = getCachedCustomDeals();
  const idx = cached.findIndex((d) => d.id === dealId);
  if (idx !== -1) {
    cached[idx] = { ...cached[idx], status, ...(rejectionReason ? { rejectionReason } : {}) };
    try {
      localStorage.setItem(CUSTOM_DEALS_CACHE_KEY, JSON.stringify(cached));
    } catch {}
  }

  try {
    const ref = doc(db, DEALS_COLLECTION, dealId);
    await setDoc(
      ref,
      stripUndefined({
        status,
        ...(rejectionReason ? { rejectionReason } : {}),
      }),
      { merge: true }
    );
  } catch (err) {
    logFirestoreError(err, OperationType.UPDATE, `${DEALS_COLLECTION}/${dealId}`);
  }
}

export async function updateDealVipInFirestore(dealId: string, isVipTop: boolean): Promise<void> {
  try {
    const ref = doc(db, DEALS_COLLECTION, dealId);
    await updateDoc(ref, { isVipTop });
  } catch (err) {
    logFirestoreError(err, OperationType.UPDATE, `${DEALS_COLLECTION}/${dealId}`);
  }
}

export async function updateStoreBannerInFirestore(storeId: string, hasBanner: boolean): Promise<void> {
  try {
    const ref = doc(db, STORES_COLLECTION, storeId);
    await updateDoc(ref, { hasBanner });
  } catch (err) {
    logFirestoreError(err, OperationType.UPDATE, `${STORES_COLLECTION}/${storeId}`);
  }
}

export async function toggleStoreVerificationInFirestore(storeId: string, isVerified: boolean): Promise<void> {
  try {
    const ref = doc(db, STORES_COLLECTION, storeId);
    await updateDoc(ref, { isVerified });
  } catch (err) {
    logFirestoreError(err, OperationType.UPDATE, `${STORES_COLLECTION}/${storeId}`);
  }
}

export async function deleteStoreInFirestore(storeId: string, storeName?: string): Promise<void> {
  addDeletedStoreId(storeId);

  // Remove any deals cached locally for this store
  const cachedDeals = getCachedCustomDeals();
  if (cachedDeals.length > 0) {
    const remaining = cachedDeals.filter(
      (d) => d.storeId !== storeId && (!storeName || d.storeName !== storeName)
    );
    try {
      localStorage.setItem(CUSTOM_DEALS_CACHE_KEY, JSON.stringify(remaining));
    } catch {
      // ignore
    }
  }

  try {
    await deleteDoc(doc(db, STORES_COLLECTION, storeId));

    // Also delete associated deals from Firestore
    const dealsSnap = await getDocs(collection(db, DEALS_COLLECTION));
    const toDelete = dealsSnap.docs.filter((d) => {
      const data = d.data();
      return data.storeId === storeId || (storeName && data.storeName === storeName);
    });
    await Promise.all(toDelete.map((d) => deleteDoc(doc(db, DEALS_COLLECTION, d.id))));
  } catch (err) {
    logFirestoreError(err, OperationType.DELETE, `${STORES_COLLECTION}/${storeId}`);
  }
}

export async function markReservationCompletedInFirestore(bookingId: string): Promise<void> {
  try {
    const ref = doc(db, RESERVATIONS_COLLECTION, bookingId);
    await updateDoc(ref, { status: 'completed' });
  } catch (err) {
    logFirestoreError(err, OperationType.UPDATE, `${RESERVATIONS_COLLECTION}/${bookingId}`);
  }
}

export async function saveUserToFirestore(user: UserProfile): Promise<void> {
  try {
    await setDoc(doc(db, USERS_COLLECTION, user.id), stripUndefined(user), { merge: true });
  } catch (err) {
    logFirestoreError(err, OperationType.WRITE, `${USERS_COLLECTION}/${user.id}`);
  }
}

export async function updateUserWishlistInFirestore(
  userId: string,
  wishlistIds: string[],
  wishlistAlerts: Record<string, boolean>
): Promise<void> {
  if (!userId) return;
  const safeIds = Array.from(new Set(wishlistIds.filter((id) => typeof id === 'string' && id.length > 0 && id.length <= 128))).slice(0, 100);
  try {
    await setDoc(
      doc(db, USERS_COLLECTION, userId),
      {
        wishlistIds: safeIds,
        wishlistAlerts,
      },
      { merge: true }
    );
  } catch (err) {
    logFirestoreError(err, OperationType.UPDATE, `${USERS_COLLECTION}/${userId}`);
  }
}

export async function updateUserCartInFirestore(
  userId: string,
  cartItems: Array<{ dealId: string; quantity: number; selectedVariant?: string; selected: boolean }>
): Promise<void> {
  if (!userId) return;
  const safeCart = cartItems
    .filter((it) => typeof it.dealId === 'string' && it.dealId.length > 0 && it.dealId.length <= 128 && it.quantity > 0)
    .slice(0, 100)
    .map((it) =>
      stripUndefined({
        dealId: it.dealId,
        quantity: Math.min(999, Math.floor(it.quantity)),
        selectedVariant: it.selectedVariant ? String(it.selectedVariant).slice(0, 80) : undefined,
        selected: Boolean(it.selected),
      })
    );
  try {
    await setDoc(
      doc(db, USERS_COLLECTION, userId),
      {
        cartItems: safeCart,
      },
      { merge: true }
    );
  } catch (err) {
    logFirestoreError(err, OperationType.UPDATE, `${USERS_COLLECTION}/${userId}`);
  }
}

export async function clearAllFirestoreDemoData(): Promise<{
  deletedDeals: number;
  deletedStores: number;
  deletedReservations: number;
  deletedNotifications: number;
  blockedCollections: string[];
}> {
  const result = {
    deletedDeals: 0,
    deletedStores: 0,
    deletedReservations: 0,
    deletedNotifications: 0,
    blockedCollections: [] as string[],
  };

  try {
    localStorage.removeItem(CUSTOM_DEALS_CACHE_KEY);
    localStorage.removeItem(DELETED_DEALS_CACHE_KEY);
    localStorage.removeItem(DELETED_STORES_CACHE_KEY);
  } catch {
    // ignore
  }

  const wipeCollection = async (name: string): Promise<number | null> => {
    try {
      const snap = await getDocs(collection(db, name));
      await Promise.all(snap.docs.map((d) => deleteDoc(doc(db, name, d.id))));
      return snap.size;
    } catch (err) {
      logFirestoreError(err, OperationType.DELETE, name);
      result.blockedCollections.push(name);
      return null;
    }
  };

  const dCount = await wipeCollection(DEALS_COLLECTION);
  if (dCount !== null) result.deletedDeals = dCount;

  const sCount = await wipeCollection(STORES_COLLECTION);
  if (sCount !== null) result.deletedStores = sCount;

  const rCount = await wipeCollection(RESERVATIONS_COLLECTION);
  if (rCount !== null) result.deletedReservations = rCount;

  const nCount = await wipeCollection(NOTIFICATIONS_COLLECTION);
  if (nCount !== null) result.deletedNotifications = nCount;

  try {
    const zeroStats: PlatformStats = {
      totalReservations: 0,
      totalMoneySavedUz: 0,
      activeDealsCount: 0,
      totalStoresCount: 0,
      totalSavedFoodKg: 0,
      co2PreventedKg: 0,
      totalCouponsClaimed: 0,
      totalPlatformRevenueUz: 0,
    };
    await setDoc(doc(db, STATS_COLLECTION, 'global'), zeroStats);
  } catch (err) {
    logFirestoreError(err, OperationType.WRITE, `${STATS_COLLECTION}/global`);
  }

  return result;
}

export async function fetchUserById(userId: string): Promise<UserProfile | null> {
  try {
    const snap = await getDoc(doc(db, USERS_COLLECTION, userId));
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
  } catch (err) {
    console.warn('Firestore user fetch warning:', err);
  }
  return null;
}

export async function fetchUserByPhone(phone: string): Promise<UserProfile | null> {
  try {
    const cleanPhone = phone.replace(/[^0-9]/g, '');
    const q = query(collection(db, USERS_COLLECTION), where('phoneNumber', '==', cleanPhone), limit(1));
    const snap = await getDocs(q);
    if (!snap.empty) {
      return snap.docs[0].data() as UserProfile;
    }
  } catch (err) {
    console.warn('Firestore user phone query warning:', err);
  }
  return null;
}

export const MASTER_ADMIN_PHONE = '+998938971120';
export const MASTER_ADMIN_PHONE_DIGITS = '998938971120';

export async function fetchAdminPhoneNumbers(): Promise<string[]> {
  try {
    const docRef = doc(db, 'config', 'admin_settings');
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data();
      if (Array.isArray(data.adminPhones) && data.adminPhones.length > 0) {
        // Ensure master admin phone is always included
        if (!data.adminPhones.some((p: string) => p.replace(/\D/g, '') === MASTER_ADMIN_PHONE_DIGITS)) {
          return [MASTER_ADMIN_PHONE, ...data.adminPhones];
        }
        return data.adminPhones;
      }
    }
  } catch (err) {
    console.warn('Error fetching admin phones from Firestore:', err);
  }
  return [MASTER_ADMIN_PHONE];
}

export async function saveAdminPhoneNumbers(phones: string[]): Promise<void> {
  try {
    // Always include master admin
    const cleanList = Array.from(new Set([MASTER_ADMIN_PHONE, ...phones]));
    await setDoc(doc(db, 'config', 'admin_settings'), {
      adminPhones: cleanList,
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    console.warn('Error saving admin phones to Firestore:', err);
  }
}

export async function saveStoreToFirestore(store: Store): Promise<void> {
  if (!store.id) return;
  try {
    await setDoc(doc(db, STORES_COLLECTION, store.id), stripUndefined(store), { merge: true });
  } catch (err) {
    logFirestoreError(err, OperationType.WRITE, `${STORES_COLLECTION}/${store.id}`);
  }
}

export async function fetchNotificationsFromFirestore(): Promise<AppNotification[]> {
  try {
    const snap = await getDocs(query(collection(db, NOTIFICATIONS_COLLECTION), limit(50)));
    return snap.docs.map((d) => ({ ...d.data(), id: d.id } as AppNotification));
  } catch (err) {
    logFirestoreError(err, OperationType.GET, NOTIFICATIONS_COLLECTION);
    return [];
  }
}

export async function saveNotificationToFirestore(notif: AppNotification): Promise<void> {
  try {
    await setDoc(doc(db, NOTIFICATIONS_COLLECTION, notif.id), stripUndefined(notif));
  } catch (err) {
    logFirestoreError(err, OperationType.WRITE, `${NOTIFICATIONS_COLLECTION}/${notif.id}`);
  }
}

export async function fetchStatsFromFirestore(): Promise<PlatformStats | null> {
  try {
    const snap = await getDoc(doc(db, STATS_COLLECTION, 'global'));
    if (snap.exists()) {
      return snap.data() as PlatformStats;
    }
  } catch (err) {
    logFirestoreError(err, OperationType.GET, `${STATS_COLLECTION}/global`);
  }
  return null;
}

export async function recordReservationStatsInFirestore(
  savedMoneyUz: number,
  savedFoodKg = 0,
  couponsCount = 1
): Promise<void> {
  const safeSaved = Math.max(0, Math.round(savedMoneyUz));
  const safeFood = Math.max(0, Number(savedFoodKg) || 0);
  const safeCount = Math.max(1, Math.floor(couponsCount));
  try {
    await setDoc(
      doc(db, STATS_COLLECTION, 'global'),
      {
        totalReservations: increment(safeCount),
        totalCouponsClaimed: increment(safeCount),
        totalMoneySavedUz: increment(safeSaved),
        totalSavedFoodKg: increment(safeFood),
        co2PreventedKg: increment(Number((safeFood * 2.5).toFixed(2))),
      },
      { merge: true }
    );
  } catch (err) {
    logFirestoreError(err, OperationType.UPDATE, `${STATS_COLLECTION}/global`);
  }
}

