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
  limit
} from 'firebase/firestore';
import { db } from './firebase';
import { Deal, Store, Reservation, AppNotification, PlatformStats, UserProfile } from '../types';
import { INITIAL_DEALS, INITIAL_STORES, INITIAL_NOTIFICATIONS, INITIAL_STATS } from '../data/initialData';

// Firestore collection names
const DEALS_COLLECTION = 'deals';
const STORES_COLLECTION = 'stores';
const RESERVATIONS_COLLECTION = 'reservations';
const NOTIFICATIONS_COLLECTION = 'notifications';
const STATS_COLLECTION = 'stats';
const USERS_COLLECTION = 'users';

export async function initFirestoreSeed(): Promise<void> {
  try {
    const dealsSnap = await getDocs(collection(db, DEALS_COLLECTION));
    const deletedDealIds = getDeletedDealIds();
    if (dealsSnap.empty && deletedDealIds.length === 0) {
      console.log('Seeding initial deals into Firestore...');
      for (const deal of INITIAL_DEALS) {
        await setDoc(doc(db, DEALS_COLLECTION, deal.id), deal);
      }
    }

    const storesSnap = await getDocs(collection(db, STORES_COLLECTION));
    const deletedIds = getDeletedStoreIds();
    if (storesSnap.empty && deletedIds.length === 0) {
      console.log('Seeding initial stores into Firestore...');
      for (const store of INITIAL_STORES) {
        await setDoc(doc(db, STORES_COLLECTION, store.id), store);
      }
    }

    const notifsSnap = await getDocs(collection(db, NOTIFICATIONS_COLLECTION));
    if (notifsSnap.empty) {
      for (const n of INITIAL_NOTIFICATIONS) {
        await setDoc(doc(db, NOTIFICATIONS_COLLECTION, n.id), n);
      }
    }

    const statsDoc = doc(db, STATS_COLLECTION, 'global');
    await setDoc(statsDoc, INITIAL_STATS, { merge: true });
  } catch (err) {
    console.warn('Firestore initial check / seed error:', err);
  }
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
    } else {
      remoteDeals = INITIAL_DEALS;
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
    const merged = [...INITIAL_DEALS];
    cached.forEach((cd) => {
      if (!merged.some((r) => r.id === cd.id)) {
        merged.unshift(cd);
      }
    });
    return merged.filter(isDealNotDeleted);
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
    return INITIAL_STORES.filter((s) => !deletedStoreIds.has(s.id));
  } catch (err) {
    logFirestoreError(err, OperationType.GET, STORES_COLLECTION);
    return INITIAL_STORES.filter((s) => !deletedStoreIds.has(s.id));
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
    await setDoc(doc(db, USERS_COLLECTION, user.id), user);
  } catch (err) {
    console.warn('Firestore user save warning:', err);
  }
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

