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

const STORAGE_KEY = 'aksiyago_linked_cards';

// Initial demo cards (masked only — raw 16-digit PAN is never persisted in localStorage)
const INITIAL_DEMO_CARDS: UserCard[] = [
  {
    id: 'card-demo-1',
    maskedNumber: '8600 •••• •••• 4583',
    last4: '4583',
    bin6: '860012',
    cardHolder: 'NODIRBEK ALIMOV',
    expiry: '08/28',
    cardType: 'uzcard',
    bankName: 'Agrobank',
    balance: 1450000,
    isDefault: true,
    isVerified: true,
    verificationMode: 'local_validation',
    token: 'demo_tok_uzcard_4583',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'card-demo-2',
    maskedNumber: '9860 •••• •••• 9219',
    last4: '9219',
    bin6: '986003',
    cardHolder: 'NODIRBEK ALIMOV',
    expiry: '11/28',
    cardType: 'humo',
    bankName: 'Kapitalbank',
    balance: 890000,
    isDefault: false,
    isVerified: true,
    verificationMode: 'local_validation',
    token: 'demo_tok_humo_9219',
    createdAt: new Date().toISOString(),
  },
];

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

export function getStoredCards(): UserCard[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_DEMO_CARDS));
      return INITIAL_DEMO_CARDS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const hadRawPan = parsed.some((c: any) => typeof c?.cardNumber === 'string' && c.cardNumber.length > 0);
      const sanitized = parsed.map(sanitizeCardForStorage);
      if (hadRawPan) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
      }
      return sanitized;
    }
  } catch (err) {
    console.error('Error loading stored cards:', err);
  }
  return INITIAL_DEMO_CARDS;
}

export function saveStoredCards(cards: UserCard[]): void {
  try {
    const sanitized = cards.map(sanitizeCardForStorage);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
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
