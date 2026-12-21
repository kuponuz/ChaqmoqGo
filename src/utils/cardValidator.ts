export type SupportedCardType = 'uzcard' | 'humo' | 'visa' | 'mastercard';

export interface BinInfo {
  bankName: string;
  cardType: SupportedCardType;
}

// Uzbekistan (Uzcard / Humo) & International BIN registry
const BIN_PREFIXES: Array<{ prefix: string; bankName: string; cardType: SupportedCardType }> = [
  // Uzcard 8600 / 5614
  { prefix: '860002', bankName: 'Kapitalbank', cardType: 'uzcard' },
  { prefix: '860003', bankName: 'Milliy Bank (NBU)', cardType: 'uzcard' },
  { prefix: '860004', bankName: "Ipak Yo'li Bank", cardType: 'uzcard' },
  { prefix: '860005', bankName: 'Mikrokreditbank', cardType: 'uzcard' },
  { prefix: '860006', bankName: 'Xalq Banki', cardType: 'uzcard' },
  { prefix: '860008', bankName: 'Savdogarbank', cardType: 'uzcard' },
  { prefix: '860009', bankName: 'BRB (Qishloq Qurilish Bank)', cardType: 'uzcard' },
  { prefix: '860011', bankName: 'Milliy Bank (NBU)', cardType: 'uzcard' },
  { prefix: '860012', bankName: 'Agrobank', cardType: 'uzcard' },
  { prefix: '860013', bankName: 'Asakabank', cardType: 'uzcard' },
  { prefix: '860014', bankName: 'Agrobank', cardType: 'uzcard' },
  { prefix: '860020', bankName: 'SQB (Sanoat Qurilish Bank)', cardType: 'uzcard' },
  { prefix: '860030', bankName: 'Trastbank', cardType: 'uzcard' },
  { prefix: '860031', bankName: 'Anorbank', cardType: 'uzcard' },
  { prefix: '860033', bankName: 'Ipoteka Bank', cardType: 'uzcard' },
  { prefix: '860034', bankName: 'Orient Finans Bank', cardType: 'uzcard' },
  { prefix: '860038', bankName: 'Aloqabank', cardType: 'uzcard' },
  { prefix: '860048', bankName: 'Davr Bank', cardType: 'uzcard' },
  { prefix: '860049', bankName: 'Kapitalbank', cardType: 'uzcard' },
  { prefix: '860050', bankName: 'Hamkorbank', cardType: 'uzcard' },
  { prefix: '860051', bankName: 'Turonbank', cardType: 'uzcard' },
  { prefix: '860053', bankName: 'Tenge Bank', cardType: 'uzcard' },
  { prefix: '860055', bankName: 'Uzum Bank', cardType: 'uzcard' },
  { prefix: '860057', bankName: 'Octobank', cardType: 'uzcard' },
  { prefix: '860058', bankName: 'InfinBank', cardType: 'uzcard' },
  { prefix: '860060', bankName: 'TBC Bank', cardType: 'uzcard' },
  { prefix: '561404', bankName: "Ipak Yo'li Bank", cardType: 'uzcard' },
  { prefix: '561412', bankName: 'Agrobank', cardType: 'uzcard' },
  { prefix: '561420', bankName: 'SQB (Sanoat Qurilish Bank)', cardType: 'uzcard' },
  { prefix: '561468', bankName: 'Kapitalbank', cardType: 'uzcard' },

  // Humo 9860
  { prefix: '986001', bankName: 'Ipoteka Bank', cardType: 'humo' },
  { prefix: '986002', bankName: 'BRB (Qishloq Qurilish Bank)', cardType: 'humo' },
  { prefix: '986003', bankName: 'Kapitalbank', cardType: 'humo' },
  { prefix: '986004', bankName: "Ipak Yo'li Bank", cardType: 'humo' },
  { prefix: '986006', bankName: 'Xalq Banki', cardType: 'humo' },
  { prefix: '986008', bankName: 'Aloqabank', cardType: 'humo' },
  { prefix: '986009', bankName: 'Orient Finans Bank', cardType: 'humo' },
  { prefix: '986010', bankName: 'Hamkorbank', cardType: 'humo' },
  { prefix: '986011', bankName: 'Milliy Bank (NBU)', cardType: 'humo' },
  { prefix: '986012', bankName: 'Milliy Bank (NBU)', cardType: 'humo' },
  { prefix: '986013', bankName: 'Asakabank', cardType: 'humo' },
  { prefix: '986014', bankName: 'Agrobank', cardType: 'humo' },
  { prefix: '986016', bankName: 'Agrobank', cardType: 'humo' },
  { prefix: '986017', bankName: 'InfinBank', cardType: 'humo' },
  { prefix: '986018', bankName: 'Trastbank', cardType: 'humo' },
  { prefix: '986019', bankName: 'Turonbank', cardType: 'humo' },
  { prefix: '986020', bankName: 'SQB (Sanoat Qurilish Bank)', cardType: 'humo' },
  { prefix: '986021', bankName: 'Davr Bank', cardType: 'humo' },
  { prefix: '986023', bankName: 'Tenge Bank', cardType: 'humo' },
  { prefix: '986024', bankName: 'TBC Bank', cardType: 'humo' },
  { prefix: '986026', bankName: 'Anorbank', cardType: 'humo' },
  { prefix: '986031', bankName: 'Anorbank', cardType: 'humo' },
  { prefix: '986035', bankName: 'Uzum Bank', cardType: 'humo' },
  { prefix: '986055', bankName: 'Uzum Bank', cardType: 'humo' },
  { prefix: '986060', bankName: 'TBC Bank', cardType: 'humo' },

  // Visa Uzbekistan & International
  { prefix: '4008', bankName: 'Kapitalbank (Visa)', cardType: 'visa' },
  { prefix: '4062', bankName: "Ipak Yo'li Bank (Visa)", cardType: 'visa' },
  { prefix: '4187', bankName: 'Milliy Bank (Visa)', cardType: 'visa' },
  { prefix: '4198', bankName: 'Uzum / TBC (Visa)', cardType: 'visa' },
  { prefix: '4728', bankName: 'Anorbank (Visa)', cardType: 'visa' },

  // Mastercard Uzbekistan & International
  { prefix: '5241', bankName: 'Milliy Bank (Mastercard)', cardType: 'mastercard' },
  { prefix: '5300', bankName: 'Ipoteka Bank (Mastercard)', cardType: 'mastercard' },
  { prefix: '5440', bankName: 'Kapitalbank (Mastercard)', cardType: 'mastercard' },
  { prefix: '5576', bankName: "Ipak Yo'li Bank (Mastercard)", cardType: 'mastercard' },
];

export function sanitizeDigits(input: string, maxLength = 16): string {
  return String(input || '').replace(/\D/g, '').slice(0, maxLength);
}

export function detectCardNetwork(cardNumber: string): SupportedCardType | null {
  const clean = sanitizeDigits(cardNumber);
  if (!clean) return null;

  if (clean.startsWith('8600') || clean.startsWith('5614')) return 'uzcard';
  if (clean.startsWith('9860')) return 'humo';
  if (clean.startsWith('4')) return 'visa';

  if (clean.length >= 2) {
    const first2 = Number(clean.slice(0, 2));
    if (first2 >= 51 && first2 <= 55) return 'mastercard';
  }
  if (clean.length >= 4) {
    const first4 = Number(clean.slice(0, 4));
    if (first4 >= 2221 && first4 <= 2720) return 'mastercard';
  }

  return null;
}

export function lookupBinInfo(cardNumber: string): { bankName: string; binKnown: boolean; cardType: SupportedCardType | null } {
  const clean = sanitizeDigits(cardNumber);
  const cardType = detectCardNetwork(clean);

  // Longest prefix match first (6 digits, then 4 digits)
  for (const entry of BIN_PREFIXES) {
    if (entry.prefix.length === 6 && clean.startsWith(entry.prefix)) {
      return { bankName: entry.bankName, binKnown: true, cardType: entry.cardType };
    }
  }
  for (const entry of BIN_PREFIXES) {
    if (entry.prefix.length === 4 && clean.startsWith(entry.prefix)) {
      return { bankName: entry.bankName, binKnown: true, cardType: entry.cardType };
    }
  }

  if (cardType === 'uzcard') return { bankName: "Uzcard (O'zbekiston banki)", binKnown: false, cardType };
  if (cardType === 'humo') return { bankName: "Humo (O'zbekiston banki)", binKnown: false, cardType };
  if (cardType === 'visa') return { bankName: 'Visa International', binKnown: false, cardType };
  if (cardType === 'mastercard') return { bankName: 'Mastercard International', binKnown: false, cardType };

  return { bankName: "Noma'lum bank", binKnown: false, cardType: null };
}

export function isTrivialDummyNumber(clean: string): boolean {
  if (!clean || clean.length < 16) return false;
  // All identical digits e.g. 0000..., 1111..., 8888...
  if (/^(\d)\1{15}$/.test(clean)) return true;
  // Ascending/descending patterns in last 12 digits (e.g. 8600 0000 0000 0000 or 8600 1234 5678 9012)
  const tail = clean.slice(4);
  if (/^0{12}$/.test(tail)) return true;
  if ('01234567890123456'.includes(clean) || '98765432109876543'.includes(clean)) return true;
  return false;
}

export function isValidLuhn(cardNumber: string): boolean {
  const clean = sanitizeDigits(cardNumber);
  if (clean.length !== 16) return false;
  if (isTrivialDummyNumber(clean)) return false;

  let sum = 0;
  let shouldDouble = false;

  for (let i = clean.length - 1; i >= 0; i--) {
    let digit = Number(clean.charAt(i));
    if (Number.isNaN(digit)) return false;
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }

  return sum % 10 === 0;
}

export function validateCardExpiry(expiry: string): { valid: boolean; error?: string; normalized?: string } {
  const trimmed = String(expiry || '').trim();
  const match = /^(\d{2})\/(\d{2})$/.exec(trimmed);
  if (!match) {
    return { valid: false, error: "Amal qilish muddatini MM/YY formatida kiriting (masalan: 09/28)." };
  }

  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);

  if (month < 1 || month > 12) {
    return { valid: false, error: "Karta oyi 01 dan 12 gacha bo'lishi kerak." };
  }

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  if (year < currentYear || (year === currentYear && month < currentMonth)) {
    return { valid: false, error: 'Ushbu bank kartasining amal qilish muddati tugagan!' };
  }

  if (year > currentYear + 15) {
    return { valid: false, error: "Amal qilish muddati yili noto'g'ri kiritilgan." };
  }

  return { valid: true, normalized: trimmed };
}

export function requiresCvv(cardType: SupportedCardType | null): boolean {
  return cardType === 'visa' || cardType === 'mastercard';
}

export function validateCvv(
  cvv: string | undefined,
  cardType: SupportedCardType | null
): { valid: boolean; required: boolean; error?: string } {
  const required = requiresCvv(cardType);
  const cleanCvv = String(cvv || '').replace(/\D/g, '');
  if (!required && !cleanCvv) {
    return { valid: true, required: false };
  }
  if (required && cleanCvv.length !== 3) {
    return {
      valid: false,
      required: true,
      error: `${cardType === 'visa' ? 'Visa' : 'Mastercard'} kartalari uchun 3 xonali CVV/CVC kodini kiriting.`,
    };
  }
  if (cleanCvv && cleanCvv.length !== 3) {
    return { valid: false, required, error: "CVV/CVC kodi 3 ta raqamdan iborat bo'lishi kerak." };
  }
  return { valid: true, required };
}

export function formatCardNumber(number: string): string {
  const clean = sanitizeDigits(number);
  const parts: string[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    parts.push(clean.slice(i, i + 4));
  }
  return parts.join(' ');
}

export function maskCardNumber(number: string): string {
  const clean = sanitizeDigits(number);
  if (clean.length < 8) return clean;
  return `${clean.slice(0, 4)} •••• •••• ${clean.slice(-4)}`;
}

export interface CardValidationResult {
  isValid: boolean;
  luhnValid: boolean;
  networkValid: boolean;
  expiryValid: boolean;
  cvvValid: boolean;
  holderValid: boolean;
  cardType: SupportedCardType | null;
  bankName: string;
  binKnown: boolean;
  maskedNumber: string;
  last4: string;
  bin6: string;
  error?: string;
}

export function validateCardInput(params: {
  cardNumber: string;
  expiry: string;
  cvv?: string;
  cardHolder?: string;
}): CardValidationResult {
  const clean = sanitizeDigits(params.cardNumber);
  const binInfo = lookupBinInfo(clean);
  const networkValid = binInfo.cardType !== null;
  const luhnValid = clean.length === 16 && isValidLuhn(clean);
  const expiryCheck = validateCardExpiry(params.expiry);
  const cvvCheck = validateCvv(params.cvv, binInfo.cardType);
  const holderTrimmed = String(params.cardHolder || '').trim();
  const holderValid = holderTrimmed.length >= 3;

  let error: string | undefined;
  if (clean.length !== 16) {
    error = "Karta raqami to'liq 16 ta raqamdan iborat bo'lishi shart!";
  } else if (!networkValid) {
    error = "Qo'llab-quvvatlanadigan karta tizimi aniqlanmadi (Uzcard 8600/5614, Humo 9860, Visa 4..., Mastercard 5...).";
  } else if (!luhnValid) {
    error = "Karta raqami haqiqiylik tekshiruvidan (Luhn algoritmi) o'tmadi. Raqamlarni qayta tekshiring!";
  } else if (!expiryCheck.valid) {
    error = expiryCheck.error;
  } else if (!cvvCheck.valid) {
    error = cvvCheck.error;
  } else if (!holderValid) {
    error = 'Karta egasining ism-sharifini kiriting.';
  }

  return {
    isValid: Boolean(!error && networkValid && luhnValid && expiryCheck.valid && cvvCheck.valid && holderValid),
    luhnValid,
    networkValid,
    expiryValid: expiryCheck.valid,
    cvvValid: cvvCheck.valid,
    holderValid,
    cardType: binInfo.cardType,
    bankName: binInfo.bankName,
    binKnown: binInfo.binKnown,
    maskedNumber: maskCardNumber(clean),
    last4: clean.slice(-4),
    bin6: clean.slice(0, 6),
    error,
  };
}
