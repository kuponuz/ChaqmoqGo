import React, { useState, useEffect } from 'react';
import { 
  X, 
  Clock, 
  CheckCircle2, 
  Copy, 
  Check, 
  MapPin, 
  Phone, 
  Sparkles, 
  CreditCard, 
  Banknote, 
  ShieldCheck, 
  AlertCircle,
  Ticket,
  ChevronRight,
  ArrowLeft,
  ExternalLink,
  ShoppingBag,
  Trash2
} from 'lucide-react';
import { Coupon, Deal, UserProfile, UserCard } from '../types';
import { playSound } from '../utils/sound';
import { ProductImage } from './ProductImage';
import { resolveDealImage } from '../utils/studioImages';

interface CouponModalProps {
  coupon: Coupon | null;
  selectedDeal?: Deal | null;
  isOpen: boolean;
  currentUser?: UserProfile | null;
  userCoupons?: Coupon[];
  cards?: UserCard[];
  onOpenCardsModal?: () => void;
  onClose: () => void;
  onConfirmReservation?: (
    paymentMethod: 'cash' | 'card', 
    customerName: string, 
    customerPhone: string,
    cardDetails?: { cardType: string; maskedNumber: string; bankName?: string },
    recipientMeta?: {
      firstName: string;
      lastName: string;
      paymentSubType: 'online_card' | 'on_delivery_cash_or_card';
    }
  ) => Promise<void>;
  onRedeem: (couponId: string) => Promise<void>;
  onSelectCoupon?: (coupon: Coupon | null) => void;
  onCancelReservation?: (couponId: string) => void;
}

export const CouponModal: React.FC<CouponModalProps> = ({ 
  coupon, 
  selectedDeal,
  isOpen, 
  currentUser,
  userCoupons = [],
  cards = [],
  onOpenCardsModal,
  onClose, 
  onConfirmReservation,
  onRedeem,
  onSelectCoupon,
  onCancelReservation
}) => {
  const [activeTab, setActiveTab] = useState<'all' | 'active' | 'used'>('all');
  const [copied, setCopied] = useState(false);
  const [redeeming, setRedeeming] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);

  // Form states for booking when selectedDeal is provided
  const [bookingStep, setBookingStep] = useState<'form' | 'sms'>('form');
  const [smsProvider, setSmsProvider] = useState<'Eskiz.uz' | 'PlayMobile' | 'Firebase Auth'>('Eskiz.uz');
  const [smsDeliveryStatus, setSmsDeliveryStatus] = useState<string>('DELIVRD');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card'>('cash');
  const [selectedCardId, setSelectedCardId] = useState<string>('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [smsCode, setSmsCode] = useState('');
  const [sentCodeHint, setSentCodeHint] = useState<string | null>(null);
  const [smsCountdown, setSmsCountdown] = useState(180); // 3 minutes
  const [canResendSms, setCanResendSms] = useState(false);
  const [formError, setFormError] = useState('');

  // Sync default card when cards change
  useEffect(() => {
    if (cards && cards.length > 0) {
      if (!selectedCardId || !cards.some((c) => c.id === selectedCardId)) {
        const def = cards.find((c) => c.isDefault) || cards[0];
        setSelectedCardId(def.id);
      }
    }
  }, [cards, selectedCardId]);

  const activeSelectedCard = cards.find((c) => c.id === selectedCardId) || cards[0];

  // Reset booking step when modal opens/closes
  useEffect(() => {
    if (!isOpen) {
      setBookingStep('form');
      setSmsCode('');
      setSentCodeHint(null);
      setFormError('');
    }
  }, [isOpen]);

  // Countdown timer for SMS resend
  useEffect(() => {
    let timer: any;
    if (bookingStep === 'sms' && smsCountdown > 0) {
      timer = setTimeout(() => setSmsCountdown((c) => c - 1), 1000);
    } else if (bookingStep === 'sms' && smsCountdown === 0) {
      setCanResendSms(true);
    }
    return () => clearTimeout(timer);
  }, [bookingStep, smsCountdown]);

  // Auto-populate user details when modal opens or user changes
  useEffect(() => {
    if (currentUser) {
      if (currentUser.nickname) {
        const cleanNick = currentUser.nickname.replace(/^@/, '').trim();
        const parts = cleanNick.split(/\s+/);
        setFirstName((prev) => prev || parts[0] || '');
        if (parts.length > 1) setLastName((prev) => prev || parts.slice(1).join(' '));
      }
      if (currentUser.phoneNumber) setCustomerPhone(currentUser.phoneNumber);
    } else {
      if (!customerPhone) setCustomerPhone('+998 ');
    }
  }, [currentUser, isOpen]);

  // Format phone number during input
  const handlePhoneInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let input = e.target.value.replace(/\D/g, '');
    if (input.startsWith('998')) {
      input = input.substring(3);
    }
    input = input.substring(0, 9);

    let formatted = '';
    if (input.length > 0) {
      formatted = '+998 ';
      if (input.length <= 2) {
        formatted += `(${input}`;
      } else if (input.length <= 5) {
        formatted += `(${input.substring(0, 2)}) ${input.substring(2)}`;
      } else if (input.length <= 7) {
        formatted += `(${input.substring(0, 2)}) ${input.substring(2, 5)}-${input.substring(5)}`;
      } else {
        formatted += `(${input.substring(0, 2)}) ${input.substring(2, 5)}-${input.substring(5, 7)}-${input.substring(7, 9)}`;
      }
    }
    setCustomerPhone(formatted);
    setFormError('');
  };

  // Countdown timer for individual active coupon
  const [timeLeft, setTimeLeft] = useState<{ hours: number; minutes: number; seconds: number }>({
    hours: 23,
    minutes: 59,
    seconds: 59,
  });

  useEffect(() => {
    if (!coupon) return;

    const updateCountdown = () => {
      const expires = new Date(coupon.expiresAt).getTime();
      const now = Date.now();
      const diff = Math.max(0, expires - now);

      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      setTimeLeft({ hours, minutes, seconds });
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [coupon]);

  if (!isOpen) return null;

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    playSound('click');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRedeemClick = async (couponId: string) => {
    setRedeeming(true);
    await onRedeem(couponId);
    playSound('claim');
    setRedeeming(false);
  };

  // Step 1: Send SMS code to user phone
  const handleSendSmsCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!firstName.trim()) {
      setFormError('Iltimos, ismingizni kiriting!');
      playSound('pop');
      return;
    }
    if (!lastName.trim()) {
      setFormError('Iltimos, familiyangizni kiriting!');
      playSound('pop');
      return;
    }

    const cleanPhone = customerPhone.replace(/\D/g, '');
    if (cleanPhone.length < 9) {
      setFormError('Iltimos, to\'liq telefon raqamingizni kiriting (+998 XX XXX-XX-XX)!');
      playSound('pop');
      return;
    }

    if (paymentMethod === 'card') {
      if (!activeSelectedCard) {
        setFormError("Karta orqali to'lash uchun avval bank kartangizni ulang yoki 'Olganda to'lash' usulini tanlang.");
        playSound('pop');
        return;
      }
    }

    setFormError('');
    setBookingLoading(true);
    try {
      const res = await fetch('/api/reservations/send-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneNumber: customerPhone,
          dealId: selectedDeal?.id,
          dealTitle: selectedDeal?.title,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setSentCodeHint(data.code || '7777');
        setBookingStep('sms');
        setSmsCountdown(60);
        setCanResendSms(false);
        playSound('pop');
      } else {
        setFormError(data.error || 'SMS kod yuborishda xatolik yuz berdi.');
      }
    } catch {
      setFormError('Server bilan aloqa o\'rnatilmadi. Iltimos qaytadan urinib ko\'ring.');
    } finally {
      setBookingLoading(false);
    }
  };

  // Step 2: Verify SMS code with PostgreSQL and complete reservation
  const handleVerifyAndBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!smsCode.trim()) {
      setFormError('Iltimos, SMS orqali yuborilgan 4 xonali kodni kiriting!');
      playSound('pop');
      return;
    }

    setFormError('');
    setBookingLoading(true);
    const cardDetails = (paymentMethod === 'card' && activeSelectedCard) ? {
      cardType: activeSelectedCard.cardType,
      maskedNumber: activeSelectedCard.maskedNumber,
      bankName: activeSelectedCard.bankName,
    } : undefined;

    const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();

    try {
      const res = await fetch('/api/reservations/verify-and-book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dealId: selectedDeal?.id,
          phoneNumber: customerPhone,
          code: smsCode.trim(),
          customerName: fullName,
          paymentMethod,
          cardDetails,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        playSound('win');
        if (onConfirmReservation) {
          await onConfirmReservation(paymentMethod, fullName, customerPhone, cardDetails, {
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            paymentSubType: paymentMethod === 'card' ? 'online_card' : 'on_delivery_cash_or_card',
          });
        }
      } else {
        setFormError(data.error || 'Tasdiqlash kodi noto\'g\'ri!');
        playSound('pop');
      }
    } catch {
      setFormError('Tasdiqlashda xatolik yuz berdi. Qayta urinib ko\'ring.');
    } finally {
      setBookingLoading(false);
    }
  };

  const padZero = (n: number) => String(n).padStart(2, '0');

  // Filter coupons by tab
  const filteredCoupons = userCoupons.filter((c) => {
    if (activeTab === 'active') return c.status === 'active' || c.status === 'reserved';
    if (activeTab === 'used') return c.status === 'used' || c.status === 'completed';
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-4 animate-fadeIn overflow-y-auto">
      <div className="relative bg-white rounded-3xl max-w-lg w-full p-5 sm:p-7 shadow-2xl border border-slate-100 overflow-hidden my-6 max-h-[92vh] flex flex-col">
        {/* Top ribbon banner */}
        <div className="absolute top-0 left-0 right-0 h-2.5 bg-gradient-to-r from-[#0C0D0E] via-amber-500 to-[#0C0D0E]" />

        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-colors cursor-pointer z-10"
        >
          <X className="w-5 h-5" />
        </button>

        {/* ======================================================== */}
        {/* VIEW 1: BOOKING FORM (When user clicked "Band qilish" on a deal) */}
        {/* ======================================================== */}
        {selectedDeal ? (
          <div className="overflow-y-auto flex-1 pr-1">
            <div className="text-center mt-2 mb-3">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-100 text-amber-900 rounded-full text-xs font-bold mb-2">
                <Sparkles className="w-3.5 h-3.5 text-amber-700" />
                <span>Chegirmali Narxda Band Qilish (Bron)</span>
              </div>
              <h3 className="text-base sm:text-lg font-black text-neutral-900 leading-snug">
                {selectedDeal.title}
              </h3>
              <p className="text-xs text-neutral-500 mt-1 font-semibold">{selectedDeal.storeName}</p>
            </div>

            {/* Product thumbnail preview */}
            <div className="relative rounded-2xl overflow-hidden mb-3 border border-neutral-200 h-36 bg-neutral-100">
              <ProductImage
                src={resolveDealImage(selectedDeal)}
                alt={selectedDeal.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute top-2 right-2 bg-amber-600 text-white font-black text-xs px-2.5 py-1 rounded-full shadow-md">
                -{selectedDeal.discountPercent}% CHEGIRMA
              </div>
              <div className="absolute bottom-2 left-2 bg-black/75 backdrop-blur-xs text-white text-[11px] px-2.5 py-1 rounded-lg font-medium flex items-center gap-1">
                <MapPin className="w-3 h-3 text-amber-400" />
                <span>{selectedDeal.region || 'Toshkent'}, {selectedDeal.district}</span>
              </div>
            </div>

            {/* Price overview */}
            <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-3 mb-3 flex items-center justify-between text-xs">
              <div>
                <span className="text-neutral-400 text-[10px] block line-through tabular-nums">
                  Asl narxi: {selectedDeal.originalPrice.toLocaleString()} so'm
                </span>
                <span className="text-base sm:text-lg font-black text-neutral-950 block tabular-nums">
                  {selectedDeal.discountPrice.toLocaleString()} so'm
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-amber-700 font-bold block">Siz tejaysiz:</span>
                <span className="text-xs sm:text-sm font-extrabold text-amber-600 tabular-nums">
                  +{selectedDeal.savedMoney.toLocaleString()} so'm
                </span>
              </div>
            </div>

            {formError && (
              <div className="mb-3 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {bookingStep === 'form' ? (
              <form onSubmit={handleSendSmsCode} className="space-y-3.5 text-xs">
                {/* Payment Method Selector */}
                <div>
                  <label className="block font-bold text-slate-800 mb-1.5">
                    To'lov usuli *
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentMethod('card');
                        playSound('click');
                      }}
                      className={`p-3 rounded-2xl border-2 text-left flex flex-col gap-1 transition-all cursor-pointer ${
                        paymentMethod === 'card'
                          ? 'border-[#0C0D0E] bg-amber-50/70 text-neutral-950 font-bold shadow-xs'
                          : 'border-neutral-200 bg-neutral-50 text-neutral-600 hover:bg-neutral-100'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <CreditCard className="w-4 h-4 text-amber-600" />
                        <span className="text-xs font-bold">Karta orqali onlayn</span>
                      </div>
                      <span className="text-[10px] text-neutral-500 font-normal leading-tight">
                        Uzcard / Humo / Visa
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPaymentMethod('cash');
                        playSound('click');
                      }}
                      className={`p-3 rounded-2xl border-2 text-left flex flex-col gap-1 transition-all cursor-pointer ${
                        paymentMethod === 'cash'
                          ? 'border-[#0C0D0E] bg-amber-50/70 text-neutral-950 font-bold shadow-xs'
                          : 'border-neutral-200 bg-neutral-50 text-neutral-600 hover:bg-neutral-100'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <Banknote className="w-4 h-4 text-amber-600" />
                        <span className="text-xs font-bold">Olganda to'lash</span>
                      </div>
                      <span className="text-[10px] text-neutral-500 font-normal leading-tight">
                        Naqd yoki karta orqali
                      </span>
                    </button>
                  </div>

                  {/* Dynamic Linked Card Details when Card is selected */}
                  {paymentMethod === 'card' && (
                    <div className="mt-2.5 p-3 bg-gradient-to-r from-amber-50/90 via-orange-50/70 to-neutral-50 border border-amber-200/90 rounded-2xl animate-fadeIn space-y-2">
                      {cards && cards.length > 0 ? (
                        <>
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-bold text-neutral-700 flex items-center gap-1">
                              <span>💳</span>
                              <span>To'lov kartasi:</span>
                            </span>
                            {onOpenCardsModal && (
                              <button
                                type="button"
                                onClick={() => {
                                  onOpenCardsModal();
                                  playSound('click');
                                }}
                                className="text-amber-700 hover:text-amber-900 font-bold text-[10px] underline cursor-pointer"
                              >
                                + Boshqa karta ulash
                              </button>
                            )}
                          </div>

                          {/* Selected Card preview pill */}
                          {activeSelectedCard && (
                            <div className="p-2.5 bg-white rounded-xl border border-amber-300 shadow-2xs flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className={`w-9 h-6 rounded-md flex items-center justify-center text-[9px] font-black uppercase text-white shadow-2xs ${
                                  activeSelectedCard.cardType === 'humo' 
                                    ? 'bg-gradient-to-r from-amber-500 to-rose-600' 
                                    : 'bg-gradient-to-r from-blue-700 to-indigo-900'
                                }`}>
                                  {activeSelectedCard.cardType}
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-bold text-neutral-900 text-[11px]">
                                      {activeSelectedCard.bankName}
                                    </span>
                                    <span className="font-mono text-[10px] text-neutral-500">
                                      {activeSelectedCard.maskedNumber}
                                    </span>
                                  </div>
                                  <span className="text-[10px] text-amber-800 font-bold block">
                                    {activeSelectedCard.verificationMode === 'live_gateway'
                                      ? '✓ Bank orqali tasdiqlangan (Payme)'
                                      : '✓ Ulangan (onlayn shlyuz ulanishi kutilmoqda)'}
                                  </span>
                                </div>
                              </div>

                              {cards.length > 1 && (
                                <select
                                  value={selectedCardId}
                                  onChange={(e) => {
                                    setSelectedCardId(e.target.value);
                                    playSound('click');
                                  }}
                                  className="text-[10px] bg-neutral-50 border border-neutral-200 rounded-lg px-2 py-1 font-bold text-neutral-800 cursor-pointer outline-none"
                                >
                                  {cards.map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {c.bankName} ({c.maskedNumber.slice(-4)})
                                    </option>
                                  ))}
                                </select>
                              )}
                            </div>
                          )}

                          <div className="flex items-center justify-between text-[10px] text-neutral-500 pt-0.5">
                            <span className="text-emerald-700 font-medium">✓ Xavfsiz tranzaksiya (Komissiya 0%)</span>
                            <span className="font-bold text-neutral-700 tabular-nums">Yechiladi: {selectedDeal?.discountPrice.toLocaleString()} so'm</span>
                          </div>
                        </>
                      ) : (
                        <div className="text-center py-2 space-y-2">
                          <p className="text-[11px] text-amber-800 font-bold">
                            ⚠️ Ilovaga hali bank kartasi ulanmagan
                          </p>
                          <p className="text-[10px] text-neutral-500">
                            Uzcard yoki Humo kartangizni ulab, to'lovni 1 bosishda oson amalga oshiring.
                          </p>
                          {onOpenCardsModal && (
                            <button
                              type="button"
                              onClick={() => {
                                onOpenCardsModal();
                                playSound('click');
                              }}
                              className="px-4 py-2 bg-[#0C0D0E] hover:bg-neutral-800 text-white rounded-xl font-black text-[11px] shadow-xs cursor-pointer inline-flex items-center gap-1.5"
                            >
                              <CreditCard className="w-3.5 h-3.5 text-amber-400" />
                              <span>+ Bank Kartasini Ulash</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {paymentMethod === 'cash' && (
                    <div className="mt-2 p-2.5 bg-amber-50/70 border border-amber-200/80 rounded-xl text-[11px] text-amber-950 font-medium flex items-center gap-2">
                      <span className="text-base">💵</span>
                      <span>Mahsulotni olganda naqd pul yoki karta orqali to'laysiz. Tovaringiz 24 soatga saqlanadi.</span>
                    </div>
                  )}
                </div>

                {/* Qabul qiluvchi: 3 separate boxes */}
                <div className="space-y-2">
                  <span className="block font-bold text-neutral-800 text-[11px]">
                    Qabul qiluvchi ma'lumotlari *
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-bold text-neutral-700 mb-1 text-[11px]">
                        Ismingiz *
                      </label>
                      <input
                        type="text"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        placeholder="Masalan: Nodirbek"
                        className="w-full bg-neutral-50 border border-neutral-200 rounded-xl p-2.5 text-xs text-neutral-900 font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white"
                        required
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-neutral-700 mb-1 text-[11px]">
                        Familiyangiz *
                      </label>
                      <input
                        type="text"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        placeholder="Masalan: Karimov"
                        className="w-full bg-neutral-50 border border-neutral-200 rounded-xl p-2.5 text-xs text-neutral-900 font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-neutral-700 mb-1 text-[11px]">
                      Telefon raqamingiz *
                    </label>
                    <input
                      type="tel"
                      value={customerPhone}
                      onChange={handlePhoneInputChange}
                      placeholder="+998 (90) 123-45-67"
                      className="w-full bg-neutral-50 border border-neutral-200 rounded-xl p-2.5 text-xs text-neutral-900 font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white"
                      required
                    />
                  </div>
                </div>

                {/* SMS Gateway Provider Selector */}
                <div className="bg-neutral-50/80 border border-neutral-200/90 rounded-2xl p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold text-neutral-700">
                    <span className="flex items-center gap-1">
                      <span>📡</span>
                      <span>SMS Gateway Provayderi:</span>
                    </span>
                    <span className="text-[10px] text-amber-800 font-semibold bg-amber-100/80 px-2 py-0.5 rounded-md">
                      O'zbekiston & Global
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {(['Eskiz.uz', 'PlayMobile', 'Firebase Auth'] as const).map((prov) => (
                      <button
                        key={prov}
                        type="button"
                        onClick={() => {
                          setSmsProvider(prov);
                          playSound('click');
                        }}
                        className={`py-1.5 px-2 rounded-xl text-[10px] font-bold border transition-all cursor-pointer text-center ${
                          smsProvider === prov
                            ? 'bg-[#0C0D0E] text-white border-[#0C0D0E] shadow-xs scale-101'
                            : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-100 hover:text-neutral-900'
                        }`}
                      >
                        {prov}
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] text-neutral-500 leading-tight">
                    {smsProvider === 'Eskiz.uz' && "Eskiz.uz REST API orqali O'zbekiston raqamlariga tezkor OTP yetkaziladi."}
                    {smsProvider === 'PlayMobile' && "PlayMobile SMS Gateway korporativ shlyuzi orqali 4 xonali kod jo'natiladi."}
                    {smsProvider === 'Firebase Auth' && "Google Firebase Phone Authentication orqali bepul va xavfsiz kod yuboriladi."}
                  </p>
                </div>

                <div className="bg-amber-50/80 border border-amber-200/80 rounded-xl p-2.5 text-[11px] text-amber-900 leading-relaxed flex items-start gap-2">
                  <span className="text-base leading-none">📱</span>
                  <span>Band qilish uchun telefoningizga <strong>SMS tasdiqlash kodi</strong> yuboriladi va ma'lumotlar <strong>PostgreSQL</strong> bazasiga saqlanadi.</span>
                </div>

                <div className="pt-2 space-y-2">
                  <button
                    type="submit"
                    disabled={bookingLoading}
                    className="w-full py-3.5 bg-[#0C0D0E] hover:bg-neutral-800 text-white rounded-2xl font-extrabold text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-99 disabled:opacity-50"
                  >
                    {bookingLoading ? (
                      <span>SMS kod yuborilmoqda...</span>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 text-amber-400" />
                        <span>SMS Kod Olish va Band Qilish</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-xl font-semibold text-xs transition-colors cursor-pointer"
                  >
                    Bekor qilish
                  </button>
                </div>
              </form>
            ) : (
              /* SMS Verification Step */
              <form onSubmit={handleVerifyAndBook} className="space-y-4 text-xs animate-fadeIn">
                {/* Incoming SMS Simulation Preview Notification */}
                {sentCodeHint && (
                  <div className="bg-[#0C0D0E] text-white rounded-2xl p-3 border border-[#D9B382]/30 shadow-md flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                        📱
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[10px] text-amber-300">
                          <span className="font-bold">{smsProvider}</span>
                          <span>•</span>
                          <span>Status: {smsDeliveryStatus}</span>
                        </div>
                        <p className="text-xs font-bold text-white truncate">
                          Tasdiqlash kodi: <span className="text-amber-400 font-mono font-black text-sm">{sentCodeHint}</span>
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSmsCode(sentCodeHint);
                        playSound('click');
                      }}
                      className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-neutral-950 text-[10px] font-black rounded-lg shrink-0 cursor-pointer"
                    >
                      Kiritish
                    </button>
                  </div>
                )}

                <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 text-center space-y-2">
                  <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto shadow-xs">
                    <Phone className="w-6 h-6" />
                  </div>
                  <h4 className="font-extrabold text-sm text-neutral-900">
                    SMS Tasdiqlash Kodi
                  </h4>
                  <p className="text-xs text-neutral-600">
                    Tasdiqlash kodi <strong className="text-neutral-950 font-bold">{customerPhone}</strong> raqamiga yuborildi.
                  </p>
                  <div className="inline-flex items-center gap-2 bg-neutral-100 text-neutral-700 px-3 py-1 rounded-full text-[11px] font-semibold">
                    <span>📡 Provayder: {smsProvider}</span>
                    <span>•</span>
                    <span className="text-amber-700 font-bold">Muddati: {Math.floor(smsCountdown / 60)}:{String(smsCountdown % 60).padStart(2, '0')}</span>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-neutral-800 text-center mb-2">
                    4 xonali SMS kodni kiriting:
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={smsCode}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '').slice(0, 4);
                      setSmsCode(val);
                      setFormError('');
                    }}
                    placeholder="••••"
                    autoFocus
                    className="w-52 mx-auto block bg-neutral-50 border-2 border-[#0C0D0E] focus:border-amber-600 rounded-2xl p-3 text-center text-2xl font-mono font-black tracking-widest text-neutral-900 focus:outline-none focus:ring-4 focus:ring-amber-500/20 shadow-xs"
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] px-1 text-neutral-500">
                  <button
                    type="button"
                    onClick={() => {
                      setBookingStep('form');
                      setFormError('');
                      playSound('click');
                    }}
                    className="text-amber-700 hover:text-amber-900 font-semibold cursor-pointer flex items-center gap-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Raqamni o'zgartirish</span>
                  </button>

                  <div>
                    {canResendSms ? (
                      <button
                        type="button"
                        onClick={handleSendSmsCode}
                        className="text-amber-700 hover:text-amber-900 font-bold cursor-pointer underline"
                      >
                        Kodni qayta yuborish
                      </button>
                    ) : (
                      <span>Qayta yuborish ({Math.floor(smsCountdown / 60)}:{String(smsCountdown % 60).padStart(2, '0')})</span>
                    )}
                  </div>
                </div>

                <div className="pt-2 space-y-2">
                  <button
                    type="submit"
                    disabled={bookingLoading || smsCode.length < 4}
                    className="w-full py-3.5 bg-[#0C0D0E] hover:bg-neutral-800 text-white rounded-2xl font-extrabold text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-99 disabled:opacity-50"
                  >
                    {bookingLoading ? (
                      <span>PostgreSQL bazasiga saqlanmoqda...</span>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4 text-amber-400" />
                        <span>Kodni Tasdiqlash va PostgreSQL ga Band Qilish</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setBookingStep('form');
                      setFormError('');
                    }}
                    className="w-full py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-xl font-semibold text-xs transition-colors cursor-pointer"
                  >
                    Orqaga
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : coupon ? (
          /* ======================================================== */
          /* VIEW 2: SINGLE COUPON / QR TICKET VIEW */
          /* ======================================================== */
          <div className="overflow-y-auto flex-1 pr-1">
            {/* Back button to list if user has multiple coupons */}
            {userCoupons.length > 1 && onSelectCoupon && (
              <button
                onClick={() => onSelectCoupon(null)}
                className="inline-flex items-center gap-1 text-xs font-bold text-neutral-900 bg-amber-50 hover:bg-amber-100 px-3 py-1.5 rounded-xl border border-amber-200 mb-3 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Barcha bandliklarimga qaytish</span>
              </button>
            )}

            {/* Ticket Header */}
            <div className="text-center mt-1 mb-3">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-100 text-amber-950 rounded-full text-xs font-bold mb-2">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-700" />
                <span>ChaqmoqGo Rasmiy Band Qilish Chiptasi</span>
              </div>
              <h3 className="text-base sm:text-lg font-black text-neutral-900 leading-snug">
                {coupon.dealTitle}
              </h3>
              <p className="text-xs text-neutral-500 mt-0.5 font-medium">{coupon.storeName}</p>
            </div>

            {/* Payment Method Badge */}
            <div className="bg-neutral-50 rounded-2xl p-2.5 mb-3 border border-neutral-200 text-xs flex items-center justify-between">
              <span className="text-neutral-500 font-medium">To'lov usuli:</span>
              <span className="font-bold flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 text-neutral-900 border border-amber-200 text-xs">
                {coupon.paymentMethod === 'card' ? (
                  <>
                    <CreditCard className="w-3.5 h-3.5 text-amber-600" />
                    <span>
                      Karta orqali onlayn {coupon.cardDetails ? `(${coupon.cardDetails.cardType.toUpperCase()} ${coupon.cardDetails.maskedNumber})` : '(Uzcard/Humo)'} — To'langan
                    </span>
                  </>
                ) : (
                  <>
                    <Banknote className="w-3.5 h-3.5 text-amber-600" />
                    <span>Olganda to'lash (naqd/karta)</span>
                  </>
                )}
              </span>
            </div>

            {/* QR Code Container */}
            <div className="bg-neutral-50 border-2 border-dashed border-amber-300 rounded-2xl p-4 text-center my-3 relative">
              <div className="w-44 h-44 mx-auto bg-white p-2 rounded-xl shadow-xs border border-neutral-200 flex items-center justify-center">
                <img
                  src={coupon.qrDataUrl || `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=KUPONUZ-${coupon.bookingCode || coupon.code}`}
                  alt="Booking QR Code"
                  className="w-full h-full object-contain"
                />
              </div>

              {/* Booking Code with Copy */}
              <div className="mt-3 flex items-center justify-center gap-2">
                <span className="text-xs text-neutral-500 font-semibold">Bron kodi:</span>
                <span className="text-base font-mono font-extrabold text-amber-400 tracking-wider bg-[#0C0D0E] px-3 py-1 rounded-lg">
                  {coupon.bookingCode || coupon.code}
                </span>
                <button
                  onClick={() => handleCopy(coupon.bookingCode || coupon.code || '')}
                  className="p-1.5 bg-white border border-neutral-200 hover:border-amber-500 rounded-lg text-neutral-600 hover:text-amber-700 cursor-pointer transition-colors"
                  title="Kodni nusxalash"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>

              {coupon.status === 'completed' || coupon.status === 'used' ? (
                <div className="absolute inset-0 bg-[#0C0D0E]/92 backdrop-blur-xs rounded-2xl flex flex-col items-center justify-center text-white p-4">
                  <CheckCircle2 className="w-12 h-12 text-amber-400 mb-2" />
                  <span className="text-base font-extrabold">Qabul Qilindi & To'landi!</span>
                  <span className="text-xs text-neutral-300 mt-1">Ushbu mahsulot do'konda muvaffaqiyatli xarid qilindi.</span>
                </div>
              ) : null}
            </div>

            {/* Price breakdown */}
            <div className="grid grid-cols-3 gap-2 bg-amber-50/60 border border-amber-200/70 rounded-2xl p-2.5 text-center my-3">
              <div>
                <span className="text-[10px] text-neutral-400 font-semibold block">Asl narxi</span>
                <span className="text-xs font-bold text-neutral-500 line-through tabular-nums">
                  {coupon.originalPrice.toLocaleString()} so'm
                </span>
              </div>
              <div className="border-x border-amber-200/70">
                <span className="text-[10px] text-neutral-700 font-bold block">Chegirmada</span>
                <span className="text-sm font-extrabold text-neutral-950 tabular-nums">
                  {coupon.discountPrice.toLocaleString()} so'm
                </span>
              </div>
              <div>
                <span className="text-[10px] text-amber-700 font-bold block">Tejov</span>
                <span className="text-xs font-extrabold text-amber-600 tabular-nums">
                  +{coupon.savedMoney.toLocaleString()} so'm
                </span>
              </div>
            </div>

            {/* Countdown timer */}
            {(coupon.status === 'active' || coupon.status === 'reserved') && (
              <div className="flex items-center justify-between bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-xs mb-3 text-amber-900">
                <div className="flex items-center gap-1.5 font-bold">
                  <Clock className="w-4 h-4 text-amber-600" />
                  <span>Do'konda saqlanish vaqti:</span>
                </div>
                <div className="font-mono font-extrabold bg-amber-200/70 text-amber-950 px-2 py-0.5 rounded tabular-nums">
                  {padZero(timeLeft.hours)}:{padZero(timeLeft.minutes)}:{padZero(timeLeft.seconds)}
                </div>
              </div>
            )}

            {/* Store details */}
            <div className="space-y-2 text-xs text-neutral-600 border-t border-neutral-100 pt-3 mb-4">
              <div className="flex items-start gap-2">
                <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                <span className="text-neutral-800">
                  {coupon.region ? `${coupon.region}, ` : ''}{coupon.district}: {coupon.storeAddress}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span className="font-semibold text-neutral-800">{coupon.storePhone}</span>
                </div>
                <a
                  href={`tel:${coupon.storePhone}`}
                  className="px-3 py-1 bg-amber-100 hover:bg-amber-200 text-neutral-900 rounded-lg font-bold text-[11px] transition-colors"
                >
                  Qo'ng'iroq qilish
                </a>
              </div>
            </div>

            {/* Cashier / Customer Actions */}
            <div className="space-y-2">
              {(coupon.status === 'active' || coupon.status === 'reserved') && (
                <button
                  onClick={() => handleRedeemClick(coupon.id)}
                  disabled={redeeming}
                  className="w-full py-3 bg-[#0C0D0E] hover:bg-neutral-800 text-white rounded-xl font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {redeeming ? (
                    <span>Tasdiqlanmoqda...</span>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-amber-400" />
                      <span>Kassir: To'lovni Qabul Qilish & Yakunlash</span>
                    </>
                  )}
                </button>
              )}

              <button
                onClick={onClose}
                className="w-full py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-xl font-semibold text-xs transition-colors cursor-pointer"
              >
                Yopish
              </button>
            </div>
          </div>
        ) : (
          /* ======================================================== */
          /* VIEW 3: ALL RESERVATIONS LIST ("Band qilinganlar" main menu) */
          /* ======================================================== */
          <div className="flex flex-col flex-1 overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center gap-2.5 pb-3 border-b border-neutral-100 mt-1">
              <div className="w-9 h-9 rounded-xl bg-[#0C0D0E] text-amber-400 flex items-center justify-center">
                <Ticket className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-neutral-900 text-base">
                  Mening Band Qilgan Buyurtmalarim
                </h3>
                <p className="text-[11px] text-neutral-400">
                  Do'konlarda chegirma bilan olish uchun chiptalaringiz
                </p>
              </div>
            </div>

            {/* Filter Tabs */}
            <div className="flex bg-neutral-100 p-1 rounded-xl my-3 text-xs">
              <button
                onClick={() => setActiveTab('all')}
                className={`flex-1 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                  activeTab === 'all'
                    ? 'bg-white text-neutral-950 shadow-xs'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Barchasi ({userCoupons.length})
              </button>
              <button
                onClick={() => setActiveTab('active')}
                className={`flex-1 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                  activeTab === 'active'
                    ? 'bg-[#0C0D0E] text-white shadow-xs'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Faol chiptalar ({userCoupons.filter((c) => c.status === 'active' || c.status === 'reserved').length})
              </button>
              <button
                onClick={() => setActiveTab('used')}
                className={`flex-1 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                  activeTab === 'used'
                    ? 'bg-white text-neutral-950 shadow-xs'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Ishlatilganlar ({userCoupons.filter((c) => c.status === 'used' || c.status === 'completed').length})
              </button>
            </div>

            {/* List of Coupons */}
            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {filteredCoupons.length === 0 ? (
                <div className="text-center py-10 px-4 bg-neutral-50 rounded-2xl border border-neutral-200">
                  <Ticket className="w-12 h-12 text-neutral-300 mx-auto mb-2" />
                  <h4 className="text-sm font-bold text-neutral-800">
                    {userCoupons.length === 0
                      ? "Sizda hali band qilingan mahsulotlar yo'q"
                      : "Bu toifada kuponlar topilmadi"}
                  </h4>
                  <p className="text-xs text-neutral-400 mt-1 max-w-xs mx-auto leading-relaxed">
                    Istalgan aksiya kartochkasidagi <strong>"Band qilish"</strong> tugmasini bosib, tovarlarni 24 soatga chegirmali narxda saqlab qo'yishingiz mumkin!
                  </p>
                  <button
                    onClick={onClose}
                    className="mt-4 px-4 py-2 bg-[#0C0D0E] hover:bg-neutral-800 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
                  >
                    Aksiyalarni ko'rish
                  </button>
                </div>
              ) : (
                filteredCoupons.map((c) => {
                  const isCompleted = c.status === 'completed' || c.status === 'used';
                  return (
                    <div
                      key={c.id}
                      className={`p-3.5 rounded-2xl border transition-all ${
                        isCompleted
                          ? 'bg-neutral-50 border-neutral-200 opacity-75'
                          : 'bg-white border-amber-200 shadow-xs hover:border-amber-400 hover:shadow-md'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 mb-1">
                            <span className="font-mono text-xs font-extrabold text-amber-400 bg-[#0C0D0E] px-2 py-0.5 rounded">
                              {c.bookingCode || c.code}
                            </span>
                            <span className={`text-[10px] font-bold px-2 py-0.2 rounded-full ${
                              isCompleted 
                                ? 'bg-neutral-200 text-neutral-700' 
                                : 'bg-emerald-100 text-emerald-800'
                            }`}>
                              {isCompleted ? 'Ishlatilgan' : 'Faol (24s)'}
                            </span>
                          </div>

                          <h4 className="font-extrabold text-xs sm:text-sm text-neutral-900 leading-snug line-clamp-1">
                            {c.dealTitle}
                          </h4>
                          <p className="text-[11px] text-neutral-500 truncate mt-0.5">
                            {c.storeName} • {c.region || 'Toshkent'}
                          </p>

                          <div className="flex items-center gap-2 mt-2">
                            <span className="font-extrabold text-xs text-neutral-950 tabular-nums">
                              {c.discountPrice.toLocaleString()} so'm
                            </span>
                            <span className="text-[10px] text-neutral-400 line-through tabular-nums">
                              {c.originalPrice.toLocaleString()} so'm
                            </span>
                            <span className="text-[10px] text-amber-700 font-bold bg-amber-50 px-1.5 rounded tabular-nums">
                              +{c.savedMoney.toLocaleString()} so'm tejov
                            </span>
                          </div>
                        </div>

                        {/* View QR / Ticket Action */}
                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          <button
                            onClick={() => {
                              if (onSelectCoupon) onSelectCoupon(c);
                              playSound('click');
                            }}
                            className="px-3 py-2 bg-[#0C0D0E] hover:bg-neutral-800 text-white text-xs font-bold rounded-xl shadow-xs transition-transform active:scale-95 flex items-center gap-1 cursor-pointer"
                          >
                            <span>QR Kod</span>
                            <ChevronRight className="w-3.5 h-3.5 text-amber-400" />
                          </button>

                          <button
                            onClick={() => handleCopy(c.bookingCode || c.code || '')}
                            className="text-[10px] text-neutral-500 hover:text-amber-700 flex items-center gap-1 cursor-pointer pt-0.5"
                          >
                            <Copy className="w-3 h-3" />
                            <span>Nusxalash</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer Close */}
            <div className="pt-3 border-t border-slate-100 mt-2">
              <button
                onClick={onClose}
                className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition-colors cursor-pointer"
              >
                Yopish
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
