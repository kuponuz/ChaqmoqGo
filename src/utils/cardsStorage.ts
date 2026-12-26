import { UserCard } from '../types';
import {
  detectCardNetwork,
  lookupBinInfo,
  formatCardNumber,
  maskCardNumber,
  isValidLuhn,
  validateCardExpiry,
  validateCvv,
  validateCardInput,
  requiresCvv,
  sanitizeDigits,
  SupportedCardType,
} from './cardValidator';

export {
  detectCardNetwork,
  lookupBinInfo,
  formatCardNumber,
  maskCardNumber,
  isValidLuhn,
  validateCardExpiry,
  validateCvv,
  validateCardInput,
  requiresCvv,
  sanitizeDigits,
};

const STORAGE_KEY_PREFIX = 'aksiyago_linked_cards';

const LEGACY_DEMO_CARD_IDS = new Set(['card-demo-1', 'card-demo-2']);

function resolveStorageKey(userKey?: string): string {
  const clean = (userKey || 'guest').replace(/[^a-zA-Z0-9_-]/g, '') || 'guest';
  return `${STORAGE_KEY_PREFIX}_${clean}`;
}

export function sanitizeCardForStorage(card: UserCard): UserCard {
  const { cardNumber: _omit, ...safeCard } = card;
  const derivedLast4 = safeCard.last4 || safeCard.maskedNumber.replace(/\D/g, '').slice(-4);
  return {
    ...safeCard,
    last4: derivedLast4,
    isVerified: safeCard.isVerified ?? true,
    verificationMode: safeCard.verificationMode || 'local_validation',
  };
}

export function getStoredCards(userKey = 'guest'): UserCard[] {
  const storageKey = resolveStorageKey(userKey);
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const hadRawPan = parsed.some((c: any) => typeof c?.cardNumber === 'string' && c.cardNumber.length > 0);
      const filtered = parsed.filter((c: any) => !LEGACY_DEMO_CARD_IDS.has(c?.id));
      const hadDemoCards = filtered.length !== parsed.length;
      const sanitized = filtered.map(sanitizeCardForStorage);
      if (sanitized.length > 0 && !sanitized.some((c) => c.isDefault)) {
        sanitized[0].isDefault = true;
      }
      if (hadRawPan || hadDemoCards) {
        localStorage.setItem(storageKey, JSON.stringify(sanitized));
      }
      return sanitized;
    }
  } catch (err) {
    console.error('Error loading stored cards:', err);
  }
  return [];
}

export function saveStoredCards(cards: UserCard[], userKey = 'guest'): void {
  const storageKey = resolveStorageKey(userKey);
  try {
    const sanitized = cards.map(sanitizeCardForStorage);
    localStorage.setItem(storageKey, JSON.stringify(sanitized));
  } catch (err) {
    console.error('Error saving cards:', err);
  }
}

export function detectCardType(number: string): SupportedCardType {
  return detectCardNetwork(number) || 'uzcard';
}

export function detectBankName(number: string): string {
  return lookupBinInfo(number).bankName;
}
