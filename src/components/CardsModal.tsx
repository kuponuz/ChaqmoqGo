import React, { useState, useEffect } from 'react';
import {
  X,
  CreditCard,
  Plus,
  Trash2,
  CheckCircle2,
  ShieldCheck,
  Lock,
  Smartphone,
  AlertCircle,
  ArrowRight,
  Wallet,
  Star,
  Info,
  Loader2,
  BadgeCheck,
} from 'lucide-react';
import { UserCard } from '../types';
import {
  detectCardType,
  lookupBinInfo,
  formatCardNumber,
  isValidLuhn,
  validateCardExpiry,
  validateCardInput,
  requiresCvv,
  saveStoredCards,
} from '../utils/cardsStorage';
import { playSound } from '../utils/sound';

interface GatewayStatus {
  liveGatewayConnected: boolean;
  provider: string;
  testMode: boolean;
  capabilities: {
    luhnCheck: boolean;
    binLookup: boolean;
    expiryCheck: boolean;
    liveBankSmsOtp: boolean;
    liveBalanceCharge: boolean;
  };
}

interface CardsModalProps {
  isOpen: boolean;
  onClose: () => void;
  cards: UserCard[];
  onCardsChange: (cards: UserCard[]) => void;
  selectedCardId?: string;
  onSelectCard?: (card: UserCard) => void;
  selectMode?: boolean;
}

const UZBEK_BANKS = [
  'Agrobank',
  'Kapitalbank',
  'Uzum Bank',
  'SQB (Sanoat Qurilish Bank)',
  "Ipak Yo'li Bank",
  'Anorbank',
  'Milliy Bank (NBU)',
  'Ipoteka Bank',
  'Xalq Banki',
  'Asakabank',
  'Hamkorbank',
  'Orient Finans Bank',
  'Aloqabank',
  'TBC Bank',
  'Octobank',
  'InfinBank',
  'Trastbank',
  'Davr Bank',
  'Turonbank',
  'Tenge Bank',
  'BRB (Qishloq Qurilish Bank)',
  'Mikrokreditbank',
];

export const CardsModal: React.FC<CardsModalProps> = ({
  isOpen,
  onClose,
  cards,
  onCardsChange,
  selectedCardId,
  onSelectCard,
  selectMode = false,
}) => {
  const [view, setView] = useState<'list' | 'add'>('list');
  const [addStep, setAddStep] = useState<'input' | 'otp'>('input');

  // Gateway status from backend
  const [gatewayStatus, setGatewayStatus] = useState<GatewayStatus | null>(null);

  // New card inputs (held strictly in memory during entry, never persisted)
  const [cardNumberRaw, setCardNumberRaw] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [cardBank, setCardBank] = useState('Agrobank');
  const [bankManuallySelected, setBankManuallySelected] = useState(false);

  // Verification challenge state
  const [challengeId, setChallengeId] = useState('');
  const [verificationMode, setVerificationMode] = useState<'live_gateway' | 'local_validation'>('local_validation');
  const [phoneMasked, setPhoneMasked] = useState<string | null>(null);
  const [smsOtp, setSmsOtp] = useState('');
  const [otpHint, setOtpHint] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(60);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successToast, setSuccessToast] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Fetch gateway status & reset form on open
  useEffect(() => {
    if (isOpen) {
      if (cards.length === 0) {
        setView('add');
      } else {
        setView('list');
      }
      setAddStep('input');
      setCardNumberRaw('');
      setCardExpiry('');
      setCardCvv('');
      setCardHolder('');
      setBankManuallySelected(false);
      setChallengeId('');
      setPhoneMasked(null);
      setSmsOtp('');
      setOtpHint(null);
      setErrorMessage('');
      setSuccessToast('');
      setConfirmDeleteId(null);

      fetch('/api/cards/gateway-status')
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data) setGatewayStatus(data);
        })
        .catch(() => {});
    }
  }, [isOpen, cards.length]);

  // OTP countdown
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (addStep === 'otp' && countdown > 0) {
      timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    }
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [addStep, countdown]);

  if (!isOpen) return null;

  const binInfo = lookupBinInfo(cardNumberRaw);
  const currentType = binInfo.cardType || detectCardType(cardNumberRaw);
  const needsCvv = requiresCvv(binInfo.cardType);
  const luhnPassed = cardNumberRaw.length === 16 && isValidLuhn(cardNumberRaw);
  const expiryPassed = cardExpiry.length === 5 && validateCardExpiry(cardExpiry).valid;

  const handleCardNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, '').substring(0, 16);
    setCardNumberRaw(raw);
    setErrorMessage('');
    if (raw.length >= 6) {
      const detected = lookupBinInfo(raw);
      if (detected.binKnown || !bankManuallySelected) {
        setCardBank(detected.bankName);
        if (detected.binKnown) setBankManuallySelected(false);
      }
    }
  };

  const handleExpiryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value.replace(/\D/g, '').substring(0, 4);
    if (val.length >= 3) {
      val = `${val.substring(0, 2)}/${val.substring(2)}`;
    }
    setCardExpiry(val);
    setErrorMessage('');
  };

  // Step 1: Validate card authenticity via server (Luhn + BIN + Expiry + optional Payme Gateway)
  const handleProceedToOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const clientCheck = validateCardInput({
      cardNumber: cardNumberRaw,
      expiry: cardExpiry,
      cvv: needsCvv ? cardCvv : undefined,
      cardHolder,
    });

    if (!clientCheck.isValid) {
      setErrorMessage(clientCheck.error || "Karta ma'lumotlari noto'g'ri kiritilgan.");
      playSound('pop');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/cards/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cardNumber: cardNumberRaw,
          expiry: cardExpiry,
          cvv: needsCvv ? cardCvv : undefined,
          cardHolder: cardHolder.trim(),
          bankNameOverride: cardBank,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        setErrorMessage(data.error || "Karta haqiqiyligi tasdiqlanmadi.");
        playSound('pop');
        return;
      }

      setChallengeId(data.challengeId);
      setVerificationMode(data.mode || 'local_validation');
      setPhoneMasked(data.phoneMasked || null);
      setOtpHint(data.otpHint || null);
      setCountdown(data.waitSeconds || 60);
      setSmsOtp('');
      setAddStep('otp');
      playSound('click');
    } catch {
      setErrorMessage("Server bilan bog'lanishda xatolik yuz berdi. Qaytadan urinib ko'ring.");
      playSound('pop');
    } finally {
      setSubmitting(false);
    }
  };

  // Step 2: Confirm OTP on server and save masked/tokenized card (never saving raw PAN/CVV)
  const handleVerifyOtpAndSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    const cleanCode = smsOtp.trim();
    if (cleanCode.length < 4) {
      setErrorMessage("SMS tasdiqlash kodini to'liq kiriting.");
      playSound('pop');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/cards/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId,
          code: cleanCode,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.success || !data.card) {
        setErrorMessage(data.error || "Tasdiqlash kodi noto'g'ri!");
        playSound('pop');
        return;
      }

      // Check duplicate masked + expiry card
      const alreadyExists = cards.some(
        (c) => c.maskedNumber === data.card.maskedNumber && c.expiry === data.card.expiry
      );
      if (alreadyExists) {
        setErrorMessage('Ushbu karta allaqachon ilovaga ulangan!');
        playSound('pop');
        return;
      }

      const newCard: UserCard = {
        id: data.card.id || `card-${Date.now()}`,
        maskedNumber: data.card.maskedNumber,
        last4: data.card.last4,
        bin6: data.card.bin6,
        cardHolder: data.card.cardHolder,
        expiry: data.card.expiry,
        cardType: data.card.cardType,
        bankName: data.card.bankName,
        balance: 1000000,
        isDefault: cards.length === 0,
        isVerified: true,
        verificationMode: data.card.verificationMode || verificationMode,
        token: data.card.token,
        createdAt: data.card.createdAt || new Date().toISOString(),
      };

      const updated = [...cards, newCard];
      onCardsChange(updated);
      saveStoredCards(updated);

      // Wipe sensitive inputs from React state immediately
      setCardNumberRaw('');
      setCardCvv('');
      setCardExpiry('');
      setSmsOtp('');
      setOtpHint(null);
      setChallengeId('');

      playSound('win');
      setSuccessToast(`«${newCard.bankName}» (${newCard.maskedNumber}) haqiqiyligi tasdiqlandi va ulandi!`);
      setTimeout(() => setSuccessToast(''), 4000);

      if (selectMode && onSelectCard) {
        onSelectCard(newCard);
        onClose();
      } else {
        setView('list');
        setAddStep('input');
      }
    } catch {
      setErrorMessage("Tasdiqlashda server xatoligi yuz berdi.");
      playSound('pop');
    } finally {
      setSubmitting(false);
    }
  };

  // Set default card
  const handleSetDefault = (cardId: string) => {
    const updated = cards.map((c) => ({
      ...c,
      isDefault: c.id === cardId,
    }));
    onCardsChange(updated);
    saveStoredCards(updated);
    playSound('click');
    setSuccessToast("Asosiy to'lov kartasi o'zgartirildi");
    setTimeout(() => setSuccessToast(''), 2500);
  };

  // Delete / Unlink card (inline confirm, no window.confirm)
  const handleDeleteCard = (cardId: string) => {
    let updated = cards.filter((c) => c.id !== cardId);
    if (updated.length > 0 && !updated.some((c) => c.isDefault)) {
      updated[0].isDefault = true;
    }
    onCardsChange(updated);
    saveStoredCards(updated);
    setConfirmDeleteId(null);
    playSound('pop');
    setSuccessToast('Karta ilovadan muvaffaqiyatli uzildi');
    setTimeout(() => setSuccessToast(''), 2500);
  };

  // Top up test balance (only in non-live mode)
  const handleTopUp = (cardId: string, amount: number) => {
    const updated = cards.map((c) =>
      c.id === cardId ? { ...c, balance: c.balance + amount } : c
    );
    onCardsChange(updated);
    saveStoredCards(updated);
    playSound('win');
    setSuccessToast(`Sinov balansiga +${amount.toLocaleString()} so'm qo'shildi`);
    setTimeout(() => setSuccessToast(''), 2500);
  };

  const getCardStyle = (type: string) => {
    switch (type) {
      case 'uzcard':
        return 'bg-gradient-to-tr from-sky-800 via-blue-900 to-indigo-950 text-white shadow-blue-950/40';
      case 'humo':
        return 'bg-gradient-to-tr from-amber-600 via-orange-600 to-rose-700 text-white shadow-orange-900/40';
      case 'visa':
        return 'bg-gradient-to-tr from-blue-900 via-indigo-950 to-slate-900 text-white shadow-indigo-950/40';
      case 'mastercard':
        return 'bg-gradient-to-tr from-neutral-900 via-stone-900 to-zinc-950 text-white shadow-black/40';
      default:
        return 'bg-gradient-to-tr from-[#0C0D0E] via-neutral-900 to-stone-900 text-white';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C0D0E]/80 backdrop-blur-xs p-3 sm:p-4 animate-fadeIn overflow-y-auto">
      <div className="relative bg-white rounded-3xl max-w-lg w-full p-5 sm:p-7 shadow-2xl border border-neutral-100 overflow-hidden my-6 max-h-[92vh] flex flex-col">
        {/* Top gradient ribbon */}
        <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-[#0C0D0E] via-amber-500 to-[#0C0D0E]" />

        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-neutral-100 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#0C0D0E] text-amber-400 flex items-center justify-center">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-neutral-900 leading-tight">
                {selectMode ? "To'lov Uchun Kartani Tanlang" : 'Mening Bank Kartalarim'}
              </h2>
              <p className="text-xs text-neutral-500 font-medium">
                Haqiqiylik tekshiruvi bilan Uzcard, Humo, Visa, Mastercard
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Gateway / Verification Status Banner */}
        <div
          className={`mb-3 px-3.5 py-2.5 rounded-2xl border text-[11px] flex items-start gap-2 ${
            gatewayStatus?.liveGatewayConnected
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-slate-50 border-slate-200 text-slate-700'
          }`}
        >
          {gatewayStatus?.liveGatewayConnected ? (
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          )}
          <div className="leading-snug">
            {gatewayStatus?.liveGatewayConnected ? (
              <span>
                <strong>Jonli Bank Protsessingi (Payme Subscribe API)</strong> ulangan. Haqiqiy karta raqami va bank SMS kodi orqali tekshiriladi.
              </span>
            ) : (
              <span>
                <strong>Haqiqiylik tekshiruvi faol:</strong> Karta raqami (Luhn), Bank BIN bazasi va muddati serverda tekshiriladi. Bank SMS va real pul yechish uchun Payme/Click merchant kaliti talab etiladi.
              </span>
            )}
          </div>
        </div>

        {/* Success toast */}
        {successToast && (
          <div className="mb-3 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl text-xs font-bold flex items-center gap-2 animate-fadeIn">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successToast}</span>
          </div>
        )}

        {/* Error message */}
        {errorMessage && (
          <div className="mb-3 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl text-xs font-semibold flex items-center gap-2 animate-fadeIn">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="overflow-y-auto flex-1 pr-1 space-y-4">
          {/* ======================================================== */}
          {/* VIEW 1: CARDS LIST */}
          {/* ======================================================== */}
          {view === 'list' && (
            <div className="space-y-4">
              {cards.length === 0 ? (
                <div className="text-center py-8 px-4 bg-slate-50 rounded-3xl border border-dashed border-slate-200">
                  <div className="w-14 h-14 mx-auto rounded-3xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
                    <Wallet className="w-7 h-7" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-800 mb-1">
                    Hozircha bank kartalari ulanmagan
                  </h3>
                  <p className="text-xs text-slate-500 mb-4 max-w-xs mx-auto">
                    Haqiqiy bank kartangizni kiriting — tizim uning haqiqiyligini tekshirib, xavfsiz token shaklida bog'laydi.
                  </p>
                  <button
                    onClick={() => {
                      setView('add');
                      playSound('click');
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0C0D0E] hover:bg-neutral-800 text-white text-xs font-black rounded-xl shadow-md transition-all cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4 text-amber-400" />
                    <span>Birinchi Kartani Ulash</span>
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-neutral-700">
                      Ulangan kartalar soni: {cards.length} ta
                    </span>
                    <button
                      onClick={() => {
                        setView('add');
                        setAddStep('input');
                        setErrorMessage('');
                        playSound('click');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold rounded-xl border border-amber-200 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Yangi karta ulash</span>
                    </button>
                  </div>

                  <div className="space-y-3.5">
                    {cards.map((card) => {
                      const isSelected = selectedCardId === card.id;
                      const isLiveVerified = card.verificationMode === 'live_gateway';
                      return (
                        <div
                          key={card.id}
                          className={`relative rounded-3xl p-4 sm:p-5 shadow-md border transition-all ${getCardStyle(card.cardType)} ${
                            isSelected ? 'ring-3 ring-amber-500 ring-offset-2' : ''
                          }`}
                        >
                          {/* Card top row */}
                          <div className="flex items-center justify-between gap-2 mb-4">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-black tracking-wider uppercase opacity-95">
                                {card.bankName}
                              </span>
                              {card.isDefault && (
                                <span className="bg-amber-400 text-slate-950 text-[9px] font-black px-2 py-0.5 rounded-full flex items-center gap-1 shadow-xs">
                                  <Star className="w-2.5 h-2.5 fill-slate-950" />
                                  <span>Asosiy</span>
                                </span>
                              )}
                              <span
                                className={`text-[9px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                                  isLiveVerified
                                    ? 'bg-emerald-400/25 text-emerald-100 border border-emerald-300/40'
                                    : 'bg-white/15 text-white/90 border border-white/20'
                                }`}
                              >
                                <BadgeCheck className="w-2.5 h-2.5" />
                                <span>{isLiveVerified ? 'Bank tasdiqlagan' : 'Luhn + BIN tekshirilgan'}</span>
                              </span>
                            </div>

                            <span className="text-xs font-black tracking-widest uppercase bg-white/20 backdrop-blur-xs px-2.5 py-0.5 rounded-lg border border-white/20 shrink-0">
                              {card.cardType.toUpperCase()}
                            </span>
                          </div>

                          {/* Chip and NFC symbol */}
                          <div className="flex items-center gap-3 mb-3">
                            <div className="w-8 h-6 rounded-md bg-gradient-to-br from-amber-200 via-amber-300 to-amber-400 border border-amber-500/40 shadow-2xs flex items-center justify-center">
                              <div className="w-4 h-3 border border-amber-600/50 rounded-xs" />
                            </div>
                            <span className="text-[10px] opacity-75 font-mono">TOKENIZED •••</span>
                          </div>

                          {/* Card number */}
                          <div className="text-base sm:text-lg font-mono font-bold tracking-widest mb-3 opacity-95">
                            {card.maskedNumber}
                          </div>

                          {/* Card bottom details */}
                          <div className="flex items-end justify-between text-xs pt-1 border-t border-white/15">
                            <div>
                              <span className="text-[9px] uppercase tracking-wider opacity-70 block">
                                Karta egasi
                              </span>
                              <span className="font-bold tracking-wide text-[11px] sm:text-xs">
                                {card.cardHolder}
                              </span>
                            </div>

                            <div className="text-right">
                              <span className="text-[9px] uppercase tracking-wider opacity-70 block">
                                Muddati
                              </span>
                              <span className="font-mono font-bold text-[11px] sm:text-xs">
                                {card.expiry}
                              </span>
                            </div>
                          </div>

                          {/* Balance & Actions Bar */}
                          <div className="mt-3.5 pt-2.5 border-t border-white/20 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 bg-black/25 backdrop-blur-xs px-2.5 py-1 rounded-xl text-[11px]">
                              <span className="opacity-80">
                                {isLiveVerified ? 'Holati:' : 'Sinov balansi:'}
                              </span>
                              <span className="font-black text-amber-300">
                                {isLiveVerified
                                  ? 'Faol (Payme)'
                                  : `${card.balance.toLocaleString()} so'm`}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              {selectMode ? (
                                <button
                                  onClick={() => {
                                    if (onSelectCard) onSelectCard(card);
                                    playSound('click');
                                  }}
                                  className="px-3 py-1 bg-white text-slate-900 font-extrabold text-[11px] rounded-xl hover:bg-slate-100 transition-colors cursor-pointer shadow-xs"
                                >
                                  {isSelected ? '✓ Tanlangan' : 'Shu kartani tanlash'}
                                </button>
                              ) : (
                                <>
                                  {!card.isDefault && (
                                    <button
                                      onClick={() => handleSetDefault(card.id)}
                                      className="px-2.5 py-1 bg-white/20 hover:bg-white/30 text-white font-bold text-[10px] rounded-lg transition-colors cursor-pointer"
                                      title="Asosiy to'lov kartasi qilish"
                                    >
                                      Asosiy qilish
                                    </button>
                                  )}

                                  {!isLiveVerified && (
                                    <button
                                      onClick={() => handleTopUp(card.id, 100000)}
                                      className="px-2.5 py-1 bg-amber-500/90 hover:bg-amber-500 text-neutral-950 font-bold text-[10px] rounded-lg transition-colors cursor-pointer"
                                      title="Sinov balansiga +100,000 so'm qo'shish"
                                    >
                                      +100k sinov
                                    </button>
                                  )}

                                  {confirmDeleteId === card.id ? (
                                    <div className="flex items-center gap-1 bg-rose-600 rounded-lg px-1.5 py-0.5 text-[10px] font-bold">
                                      <span>Uzilsinmi?</span>
                                      <button
                                        onClick={() => handleDeleteCard(card.id)}
                                        className="px-1.5 py-0.5 bg-white text-rose-700 rounded cursor-pointer"
                                      >
                                        Ha
                                      </button>
                                      <button
                                        onClick={() => setConfirmDeleteId(null)}
                                        className="px-1 text-white/90 cursor-pointer"
                                      >
                                        Yo'q
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      onClick={() => setConfirmDeleteId(card.id)}
                                      className="p-1 bg-rose-500/40 hover:bg-rose-500 text-white rounded-lg transition-colors cursor-pointer"
                                      title="Kartani uzish"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* VIEW 2: ADD / VERIFY REAL CARD */}
          {/* ======================================================== */}
          {view === 'add' && (
            <div className="space-y-4">
              {cards.length > 0 && (
                <button
                  onClick={() => {
                    setView('list');
                    setErrorMessage('');
                    playSound('click');
                  }}
                  className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <span>← Orqaga (Kartalar ro'yxatiga)</span>
                </button>
              )}

              {/* Dynamic Live Card Preview */}
              <div className={`relative rounded-3xl p-5 shadow-lg border transition-all ${getCardStyle(currentType)}`}>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-black tracking-wider uppercase opacity-90">
                    {cardBank || 'BANK KARTASI'}
                  </span>
                  <span className="text-xs font-black tracking-widest uppercase bg-white/20 backdrop-blur-xs px-2.5 py-0.5 rounded-lg border border-white/20">
                    {binInfo.cardType ? binInfo.cardType.toUpperCase() : 'KARTA'}
                  </span>
                </div>

                <div className="flex items-center gap-3 mb-3">
                  <div className="w-8 h-6 rounded-md bg-gradient-to-br from-amber-200 via-amber-300 to-amber-400 border border-amber-500/40 shadow-2xs flex items-center justify-center">
                    <div className="w-4 h-3 border border-amber-600/50 rounded-xs" />
                  </div>
                  <span className="text-[10px] opacity-75 font-mono">
                    {luhnPassed ? '✓ LUHN VALID' : 'NFC )))'}
                  </span>
                </div>

                <div className="text-base sm:text-lg font-mono font-bold tracking-widest mb-3 opacity-95">
                  {cardNumberRaw ? formatCardNumber(cardNumberRaw) : '8600 •••• •••• ••••'}
                </div>

                <div className="flex items-end justify-between text-xs pt-1 border-t border-white/15">
                  <div>
                    <span className="text-[9px] uppercase tracking-wider opacity-70 block">
                      Karta egasi
                    </span>
                    <span className="font-bold tracking-wide text-[11px] sm:text-xs">
                      {cardHolder || 'ISM FAMILIYA'}
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-[9px] uppercase tracking-wider opacity-70 block">
                      Muddati
                    </span>
                    <span className="font-mono font-bold text-[11px] sm:text-xs">
                      {cardExpiry || 'MM/YY'}
                    </span>
                  </div>
                </div>
              </div>

              {addStep === 'input' ? (
                <form onSubmit={handleProceedToOtp} className="space-y-3.5 text-xs">
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">
                      Karta raqami (16 ta raqam) *
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="cc-number"
                        value={formatCardNumber(cardNumberRaw)}
                        onChange={handleCardNumberChange}
                        placeholder="8600 / 9860 / 4... / 5..."
                        maxLength={19}
                        className={`w-full bg-neutral-50 border rounded-xl p-3 pr-24 text-sm font-mono font-bold text-neutral-900 focus:outline-none focus:ring-2 focus:bg-white ${
                          cardNumberRaw.length === 16
                            ? luhnPassed
                              ? 'border-emerald-500 focus:ring-emerald-500'
                              : 'border-rose-500 focus:ring-rose-500'
                            : 'border-neutral-200 focus:ring-amber-500'
                        }`}
                        required
                      />
                      <div className="absolute right-2.5 top-2.5 flex items-center gap-1">
                        {cardNumberRaw.length === 16 && (
                          <span
                            className={`text-[10px] font-black px-1.5 py-0.5 rounded ${
                              luhnPassed
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {luhnPassed ? 'Haqiqiy' : 'Xato'}
                          </span>
                        )}
                        <span className="text-[10px] font-black uppercase text-neutral-600 bg-neutral-200 px-2 py-0.5 rounded-md">
                          {binInfo.cardType || '?'}
                        </span>
                      </div>
                    </div>

                    {/* Live authenticity verification pills */}
                    <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-bold">
                      <span
                        className={`px-2 py-0.5 rounded-lg border ${
                          binInfo.cardType
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : 'bg-neutral-50 border-neutral-200 text-neutral-500'
                        }`}
                      >
                        {binInfo.cardType ? `✓ ${binInfo.cardType.toUpperCase()} (${binInfo.bankName})` : '• Karta tizimi (BIN)'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-lg border ${
                          luhnPassed
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : cardNumberRaw.length === 16
                            ? 'bg-rose-50 border-rose-200 text-rose-700'
                            : 'bg-neutral-50 border-neutral-200 text-neutral-500'
                        }`}
                      >
                        {luhnPassed
                          ? '✓ Luhn nazorati tasdiqlandi'
                          : cardNumberRaw.length === 16
                          ? '✕ Luhn nazorati xato'
                          : '• Luhn nazorat raqami'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-lg border ${
                          expiryPassed
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : 'bg-neutral-50 border-neutral-200 text-neutral-500'
                        }`}
                      >
                        {expiryPassed ? '✓ Muddati amalda' : '• Muddat tekshiruvi'}
                      </span>
                    </div>
                  </div>

                  <div className={`grid ${needsCvv ? 'grid-cols-3' : 'grid-cols-2'} gap-3`}>
                    <div>
                      <label className="block font-bold text-neutral-800 mb-1">
                        Muddati *
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="cc-exp"
                        value={cardExpiry}
                        onChange={handleExpiryChange}
                        placeholder="MM/YY"
                        maxLength={5}
                        className="w-full bg-neutral-50 border border-neutral-200 rounded-xl p-3 text-xs font-mono font-bold text-neutral-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white"
                        required
                      />
                    </div>

                    {needsCvv && (
                      <div>
                        <label className="block font-bold text-neutral-800 mb-1">
                          CVV/CVC *
                        </label>
                        <input
                          type="password"
                          inputMode="numeric"
                          autoComplete="cc-csc"
                          value={cardCvv}
                          onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 3))}
                          placeholder="•••"
                          maxLength={3}
                          className="w-full bg-neutral-50 border border-neutral-200 rounded-xl p-3 text-xs font-mono font-bold text-neutral-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white"
                          required
                        />
                      </div>
                    )}

                    <div>
                      <label className="block font-bold text-neutral-800 mb-1">
                        Bank *
                      </label>
                      <select
                        value={cardBank}
                        onChange={(e) => {
                          setCardBank(e.target.value);
                          setBankManuallySelected(true);
                        }}
                        className="w-full bg-neutral-50 border border-neutral-200 rounded-xl p-3 text-xs font-bold text-neutral-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white cursor-pointer"
                      >
                        {!UZBEK_BANKS.includes(cardBank) && (
                          <option value={cardBank}>{cardBank}</option>
                        )}
                        {UZBEK_BANKS.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-neutral-800 mb-1">
                      Karta egasining ismi-sharifi (kartadagidek) *
                    </label>
                    <input
                      type="text"
                      autoComplete="cc-name"
                      value={cardHolder}
                      onChange={(e) => setCardHolder(e.target.value.toUpperCase())}
                      placeholder="MASALAN: AZIZBEK KARIMOV"
                      className="w-full bg-neutral-50 border border-neutral-200 rounded-xl p-3 text-xs font-bold text-neutral-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white uppercase"
                      required
                    />
                  </div>

                  {/* Valid Luhn test presets (only shown when live gateway is NOT configured) */}
                  {!gatewayStatus?.liveGatewayConnected && (
                    <div className="bg-neutral-50 border border-neutral-200/90 rounded-2xl p-2.5 space-y-1.5">
                      <span className="text-[11px] font-bold text-neutral-700 block">
                        ⚡ Luhn-tasdiqlangan sinov kartalari (yoki o'z haqiqiy kartangizni kiriting):
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setCardNumberRaw('8600554433221192');
                            setCardExpiry('09/29');
                            setCardBank('Uzum Bank');
                            setCardHolder('AZIZBEK KARIMOV');
                            setErrorMessage('');
                            playSound('click');
                          }}
                          className="px-2.5 py-1 bg-white border border-neutral-200 hover:border-[#0C0D0E] rounded-lg text-[10px] font-bold text-neutral-800 cursor-pointer"
                        >
                          Uzcard 8600 (Uzum Bank)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCardNumberRaw('9860120099887768');
                            setCardExpiry('10/28');
                            setCardBank('Milliy Bank (NBU)');
                            setCardHolder('AZIZBEK KARIMOV');
                            setErrorMessage('');
                            playSound('click');
                          }}
                          className="px-2.5 py-1 bg-white border border-neutral-200 hover:border-amber-500 rounded-lg text-[10px] font-bold text-neutral-800 cursor-pointer"
                        >
                          Humo 9860 (NBU)
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="p-3 bg-amber-50/70 border border-amber-200/80 rounded-2xl flex items-start gap-2.5">
                    <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <p className="text-[11px] text-amber-950 leading-relaxed font-medium">
                      To'liq 16 xonali karta raqami va CVV brauzer xotirasida saqlanmaydi — tekshiruvdan so'ng faqat niqoblangan raqam va xavfsiz token saqlanadi.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3.5 px-4 bg-[#0C0D0E] hover:bg-neutral-800 disabled:opacity-60 active:scale-[0.99] text-white font-black text-xs rounded-2xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                        <span>Serverda karta haqiqiyligi tekshirilmoqda...</span>
                      </>
                    ) : (
                      <>
                        <span>Haqiqiyligini Tekshirish va Kod Olish</span>
                        <ArrowRight className="w-4 h-4 text-amber-400" />
                      </>
                    )}
                  </button>
                </form>
              ) : (
                /* OTP STEP */
                <form onSubmit={handleVerifyOtpAndSave} className="space-y-4 text-xs">
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-center space-y-2">
                    <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-800 mx-auto flex items-center justify-center">
                      <Smartphone className="w-5 h-5" />
                    </div>
                    <h4 className="font-bold text-slate-900">
                      {verificationMode === 'live_gateway'
                        ? 'Bank SMS Tasdiqlash Kodi Yuborildi'
                        : 'Tekshiruv Kodi Tayyor'}
                    </h4>
                    <p className="text-xs text-slate-600">
                      {verificationMode === 'live_gateway' && phoneMasked
                        ? `Payme protsessingi orqali ${phoneMasked} raqamiga bank SMS kodi yuborildi.`
                        : "Karta raqami (Luhn), bank BIN va muddati tasdiqlandi. Ulashni yakunlash uchun tasdiqlash kodini kiriting."}
                    </p>

                    {otpHint && (
                      <div
                        className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-200/80 text-amber-950 rounded-lg font-mono font-black text-xs cursor-pointer hover:bg-amber-300"
                        onClick={() => {
                          setSmsOtp(otpHint);
                          playSound('click');
                        }}
                        title="Bosganda kod avtomatik kiritiladi"
                      >
                        <span>Tekshiruv kodi:</span>
                        <span className="underline">{otpHint}</span>
                        <span className="text-[10px] font-sans font-normal">(bosib kiriting)</span>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block font-bold text-slate-800 mb-1 text-center">
                      Tasdiqlash kodini kiriting *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={smsOtp}
                      onChange={(e) => setSmsOtp(e.target.value.replace(/\D/g, '').substring(0, 6))}
                      placeholder="••••"
                      maxLength={6}
                      className="w-40 mx-auto block text-center bg-neutral-50 border-2 border-[#0C0D0E] rounded-2xl p-3 text-xl font-mono font-black tracking-widest text-neutral-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      required
                      autoFocus
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-neutral-500">
                    <button
                      type="button"
                      onClick={() => {
                        setAddStep('input');
                        setErrorMessage('');
                      }}
                      className="hover:text-neutral-800 underline cursor-pointer"
                    >
                      ← Ma'lumotlarni o'zgartirish
                    </button>
                    <span>
                      {countdown > 0 ? `Amal qilish muddati: ${countdown}s` : 'Kod muddati tugashi mumkin'}
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3.5 px-4 bg-[#0C0D0E] hover:bg-neutral-800 disabled:opacity-60 active:scale-[0.99] text-white font-black text-xs rounded-2xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                        <span>Tasdiqlanmoqda...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-amber-400" />
                        <span>Tasdiqlash va Kartani Ulash</span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
