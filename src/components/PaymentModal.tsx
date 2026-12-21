import React, { useState, useEffect } from 'react';
import { 
  X, 
  Sparkles, 
  Zap, 
  Store, 
  CreditCard, 
  ShieldCheck, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  ArrowRight, 
  Check, 
  Receipt, 
  Lock, 
  Smartphone,
  Info
} from 'lucide-react';
import { Deal, UserCard } from '../types';
import { playSound } from '../utils/sound';
import {
  validateCardInput,
  lookupBinInfo,
  isValidLuhn,
} from '../utils/cardsStorage';

export interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  serviceType: 'vip_top' | 'instant_push' | 'home_banner';
  initialDealId?: string;
  deals: Deal[];
  storeName: string;
  storePhone?: string;
  cards?: UserCard[];
  onConfirmPayment: (details: {
    serviceType: string;
    dealId?: string;
    paymentMethod: 'click' | 'payme' | 'uzum' | 'card';
    cardNumber?: string;
    cardNumberMasked?: string;
    phoneNumber?: string;
    smsCode?: string;
  }) => Promise<any>;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  isOpen,
  onClose,
  serviceType,
  initialDealId,
  deals,
  storeName,
  storePhone = '+998 90 321 45 67',
  cards = [],
  onConfirmPayment,
}) => {
  // Steps: 'form' | 'sms' | 'receipt'
  const [step, setStep] = useState<'form' | 'sms' | 'receipt'>('form');

  // Service Pricing & Info
  const PRICING = {
    vip_top: {
      name: 'VIP Top Status',
      badge: '1 oy kafolatlangan',
      price: 20000,
      icon: Sparkles,
      color: 'amber',
      description: "Aksiyangizni qidiruv va katalogda 1-o'ringa ko'taradi hamda yorqin oltin rangli VIP nishoni beriladi.",
      duration: '30 kun',
    },
    instant_push: {
      name: 'Tezkor Push-Xabar',
      badge: 'Barcha xaridorlarga',
      price: 10000,
      icon: Zap,
      color: 'rose',
      description: "Ilovaning barcha faol foydalanuvchilariga ushbu chegirma haqida darhol xabarnoma (push) yetkaziladi.",
      duration: '1 marta',
    },
    home_banner: {
      name: 'Asosiy Sahifa Banneri',
      badge: 'Bosh sahifa vitrinasi',
      price: 15000,
      icon: Store,
      color: 'indigo',
      description: "ChaqmoqGo bosh sahifasida brendingiz va chegirmalaringiz uchun maxsus e'tiborli premium banner o'rnatiladi.",
      duration: '7 kun',
    },
  };

  const currentService = PRICING[serviceType] || PRICING.vip_top;

  // Selected Target Deal
  const [selectedDealId, setSelectedDealId] = useState<string>(initialDealId || (deals[0]?.id || ''));

  // Payment Methods
  const [paymentMethod, setPaymentMethod] = useState<'click' | 'payme' | 'uzum' | 'card'>('click');

  // Form Inputs
  const [phone, setPhone] = useState(storePhone);
  const [selectedSavedCard, setSelectedSavedCard] = useState<UserCard | null>(null);
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardHolder, setCardHolder] = useState("DO'KON EGASI");

  // SMS OTP States
  const [smsOtp, setSmsOtp] = useState('');
  const [smsOtpHint, setSmsOtpHint] = useState<string | null>(null);
  const [smsCountdown, setSmsCountdown] = useState(60);
  const [canResendSms, setCanResendSms] = useState(false);

  // Status
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [completedReceipt, setCompletedReceipt] = useState<any>(null);

  // Sync initial deal
  useEffect(() => {
    if (initialDealId) {
      setSelectedDealId(initialDealId);
    } else if (deals.length > 0 && !selectedDealId) {
      setSelectedDealId(deals[0].id);
    }
  }, [initialDealId, deals]);

  // Reset when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setStep('form');
      setErrorMessage('');
      setSmsOtp('');
      setSmsOtpHint(null);
      setCompletedReceipt(null);
      setSelectedSavedCard(null);
      setCardNumber('');
    }
  }, [isOpen, serviceType]);

  // Countdown timer for SMS
  useEffect(() => {
    let timer: any;
    if (step === 'sms' && smsCountdown > 0) {
      timer = setTimeout(() => setSmsCountdown((c) => c - 1), 1000);
    } else if (step === 'sms' && smsCountdown === 0) {
      setCanResendSms(true);
    }
    return () => clearTimeout(timer);
  }, [step, smsCountdown]);

  if (!isOpen) return null;

  // Format Card Number (XXXX XXXX XXXX XXXX)
  const handleCardNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, '').slice(0, 16);
    const parts = raw.match(/.{1,4}/g);
    setCardNumber(parts ? parts.join(' ') : raw);
  };

  // Format Expiry (MM/YY)
  const handleExpiryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, '').slice(0, 4);
    if (raw.length >= 2) {
      setCardExpiry(`${raw.slice(0, 2)}/${raw.slice(2)}`);
    } else {
      setCardExpiry(raw);
    }
  };

  // Step 1 -> Step 2: Request SMS OTP
  const handleProceedToOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (paymentMethod === 'card' && !selectedSavedCard) {
      const check = validateCardInput({
        cardNumber,
        expiry: cardExpiry,
        cardHolder,
      });
      if (!check.isValid) {
        setErrorMessage(check.error || "Karta ma'lumotlari haqiqiylik tekshiruvidan o'tmadi!");
        playSound('pop');
        return;
      }
    }

    setLoading(true);
    try {
      // Call backend to generate payment OTP
      const res = await fetch('/api/monetization/send-payment-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneNumber: phone,
          serviceType,
          amount: currentService.price,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setSmsOtpHint(data.codeHint || '4928');
        setSmsCountdown(60);
        setCanResendSms(false);
        setStep('sms');
        playSound('pop');
      } else {
        setErrorMessage(data.error || 'SMS kod yuborishda xatolik');
      }
    } catch {
      setErrorMessage("Server bilan bog'lanishda xatolik yuz berdi.");
    } finally {
      setLoading(false);
    }
  };

  // Step 2 -> Step 3: Verify OTP & Confirm Payment
  const handleConfirmPaymentOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanOtp = smsOtp.trim();
    if (!cleanOtp) {
      setErrorMessage('SMS orqali kelgan tasdiqlash kodini kiriting!');
      playSound('pop');
      return;
    }

    setLoading(true);
    try {
      const result = await onConfirmPayment({
        serviceType,
        dealId: serviceType !== 'home_banner' ? selectedDealId : undefined,
        paymentMethod,
        cardNumber:
          paymentMethod === 'card' && !selectedSavedCard
            ? cardNumber.replace(/\D/g, '')
            : undefined,
        cardNumberMasked:
          paymentMethod === 'card' && selectedSavedCard
            ? selectedSavedCard.maskedNumber
            : undefined,
        phoneNumber: phone,
        smsCode: cleanOtp,
      });

      if (result && result.success) {
        setCardNumber('');
        setCompletedReceipt(result.receipt || {
          receiptNumber: `CHK-2026-${Math.floor(10000 + Math.random() * 90000)}`,
          fiscalSign: '93820147',
          transactionId: `TRX-${Date.now().toString().slice(-6)}`,
          serviceName: currentService.name,
          amount: currentService.price,
          paymentMethod,
          dealTitle: deals.find((d) => d.id === selectedDealId)?.title || '',
          storeName,
          date: new Date().toISOString(),
          vatPercent: 12,
        });
        setStep('receipt');
        playSound('win');
      } else {
        setErrorMessage(result?.error || 'To\'lovni tasdiqlashda xatolik yuz berdi');
        playSound('pop');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Server bilan bog\'lanishda xatolik');
      playSound('pop');
    } finally {
      setLoading(false);
    }
  };

  // Detect card network & BIN dynamically
  const cleanDigits = cardNumber.replace(/\D/g, '');
  const detectedBin = lookupBinInfo(cleanDigits);
  const isUzcard = detectedBin.cardType === 'uzcard';
  const isHumo = detectedBin.cardType === 'humo';
  const manualCardLuhnValid = cleanDigits.length === 16 && isValidLuhn(cleanDigits);

  const selectedDeal = deals.find((d) => d.id === selectedDealId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0C0D0E]/75 backdrop-blur-sm animate-fade-in">
      <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-neutral-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Top Header */}
        <div className="px-5 py-4 border-b border-neutral-100 flex items-center justify-between bg-neutral-50/90">
          <div className="flex items-center gap-2.5">
            <div className={`w-9 h-9 rounded-2xl flex items-center justify-center ${
              serviceType === 'vip_top' 
                ? 'bg-amber-100 text-amber-700' 
                : serviceType === 'instant_push' 
                ? 'bg-rose-100 text-rose-700' 
                : 'bg-indigo-100 text-indigo-700'
            }`}>
              <currentService.icon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-sm text-slate-900 flex items-center gap-1.5">
                <span>To'lov Markazi</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  Xavfsiz To'lov
                </span>
              </h3>
              <p className="text-[11px] text-slate-500">
                {step === 'form' && 'To\'lov tizimi va e\'lonni tanlang'}
                {step === 'sms' && 'SMS tasdiqlash kodi'}
                {step === 'receipt' && 'To\'lov cheki va faollashtirish'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {/* STEP 1: Form & Payment Selection */}
          {step === 'form' && (
            <form onSubmit={handleProceedToOtp} className="space-y-4">
              {/* Highlight Service Card */}
              <div className={`p-4 rounded-2xl border-2 flex items-start justify-between gap-3 ${
                serviceType === 'vip_top'
                  ? 'bg-amber-50/70 border-amber-300 text-amber-950'
                  : serviceType === 'instant_push'
                  ? 'bg-rose-50/70 border-rose-300 text-rose-950'
                  : 'bg-indigo-50/70 border-indigo-300 text-indigo-950'
              }`}>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-black text-sm">{currentService.name}</h4>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/80 border border-current shadow-2xs">
                      {currentService.duration}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                    {currentService.description}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xl font-black text-slate-950">
                    {currentService.price.toLocaleString()}
                  </div>
                  <div className="text-[10px] font-semibold text-slate-500">so'm (QQS bilan)</div>
                </div>
              </div>

              {/* Deal Picker (For VIP Top and Push) */}
              {serviceType !== 'home_banner' && (
                <div>
                  <label className="block font-bold text-slate-800 mb-1.5">
                    {serviceType === 'vip_top' 
                      ? '⭐ VIP Top qilinadigan e\'loningizni tanlang:' 
                      : '⚡ Push-xabar yuboriladigan e\'loningizni tanlang:'}
                  </label>
                  {deals.length === 0 ? (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs">
                      Do'koningizda hali e'lonlar mavjud emas. Xizmat birinchi yaratilgan e'loningizga avtomatik biriktiriladi.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <select
                        value={selectedDealId}
                        onChange={(e) => setSelectedDealId(e.target.value)}
                        className="w-full bg-neutral-50 border border-neutral-300 rounded-xl p-2.5 font-bold text-neutral-900 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
                      >
                        {deals.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.title} — {d.discountPrice.toLocaleString()} so'm {d.isVipTop ? '(Hozir VIP)' : ''}
                          </option>
                        ))}
                      </select>

                      {/* Selected Deal Preview Card */}
                      {selectedDeal && (
                        <div className="p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl flex items-center gap-3">
                          <img
                            src={selectedDeal.imageUrl}
                            alt={selectedDeal.title}
                            className="w-12 h-12 rounded-lg object-cover border border-neutral-200 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <h5 className="font-extrabold text-xs text-neutral-900 truncate">
                              {selectedDeal.title}
                            </h5>
                            <div className="text-[11px] text-amber-700 font-bold tabular-nums">
                              {selectedDeal.discountPrice.toLocaleString()} so'm{' '}
                              <span className="text-neutral-400 line-through font-normal text-[10px]">
                                {selectedDeal.originalPrice.toLocaleString()} so'm
                              </span>
                            </div>
                          </div>
                          {selectedDeal.isVipTop && (
                            <span className="text-[10px] font-black bg-amber-400 text-slate-950 px-2 py-0.5 rounded shrink-0">
                              VIP AKTIV
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Home Banner Target Notice */}
              {serviceType === 'home_banner' && (
                <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-2xl flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                    <Store className="w-5 h-5" />
                  </div>
                  <div>
                    <h5 className="font-bold text-slate-900">{storeName}</h5>
                    <p className="text-[11px] text-indigo-900">
                      Do'koningiz va maxsus chegirmalaringiz bosh sahifada 1 hafta davomida namoyish etiladi.
                    </p>
                  </div>
                </div>
              )}

              {/* Payment Method Selector */}
              <div>
                <label className="block font-bold text-slate-800 mb-1.5">
                  To'lov usulini tanlang:
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {/* Click */}
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod('click');
                      playSound('click');
                    }}
                    className={`p-2.5 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                      paymentMethod === 'click'
                        ? 'border-blue-600 bg-blue-50 text-blue-900 font-black shadow-2xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <span className="w-6 h-6 rounded-full bg-blue-600 text-white font-black text-[10px] flex items-center justify-center">
                      C
                    </span>
                    <span className="text-[11px] font-extrabold">Click Up</span>
                  </button>

                  {/* Payme */}
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod('payme');
                      playSound('click');
                    }}
                    className={`p-2.5 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                      paymentMethod === 'payme'
                        ? 'border-teal-500 bg-teal-50 text-teal-900 font-black shadow-2xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <span className="w-6 h-6 rounded-full bg-teal-500 text-white font-black text-[10px] flex items-center justify-center">
                      P
                    </span>
                    <span className="text-[11px] font-extrabold">Payme</span>
                  </button>

                  {/* Uzum Bank */}
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod('uzum');
                      playSound('click');
                    }}
                    className={`p-2.5 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                      paymentMethod === 'uzum'
                        ? 'border-purple-600 bg-purple-50 text-purple-900 font-black shadow-2xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <span className="w-6 h-6 rounded-full bg-purple-600 text-white font-black text-[10px] flex items-center justify-center">
                      U
                    </span>
                    <span className="text-[11px] font-extrabold">Uzum Bank</span>
                  </button>

                  {/* Uzcard / Humo */}
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod('card');
                      playSound('click');
                    }}
                    className={`p-2.5 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                      paymentMethod === 'card'
                        ? 'border-[#0C0D0E] bg-amber-50 text-[#0C0D0E] font-black shadow-2xs'
                        : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300'
                    }`}
                  >
                    <CreditCard className="w-5 h-5 text-amber-600" />
                    <span className="text-[11px] font-extrabold">Uzcard / Humo</span>
                  </button>
                </div>
              </div>

              {/* Payment Details Input */}
              {paymentMethod === 'card' ? (
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                  {cards && cards.length > 0 && (
                    <div className="space-y-1.5 pb-2 border-b border-slate-200/80">
                      <span className="text-[10px] font-bold text-slate-700 block">
                        💳 Tasdiqlangan ulangan kartangizni tanlang:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {cards.map((c) => {
                          const isPicked = selectedSavedCard?.id === c.id;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                if (isPicked) {
                                  setSelectedSavedCard(null);
                                } else {
                                  setSelectedSavedCard(c);
                                  setCardNumber('');
                                  setCardExpiry(c.expiry);
                                  setCardHolder(c.cardHolder);
                                }
                                setErrorMessage('');
                                playSound('click');
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors shadow-2xs border ${
                                isPicked
                                  ? 'bg-[#0C0D0E] text-white border-[#0C0D0E]'
                                  : 'bg-white hover:bg-amber-50 border-neutral-300 text-neutral-800'
                              }`}
                            >
                              <span className="uppercase text-[9px] bg-amber-100 text-amber-900 px-1 py-0.2 rounded font-black">
                                {c.cardType}
                              </span>
                              <span>{c.bankName}</span>
                              <span className="opacity-75 font-mono">({c.maskedNumber.slice(-4)})</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {selectedSavedCard ? (
                    <div className="p-3 bg-white border border-emerald-300 rounded-xl flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-emerald-600" />
                          <span>{selectedSavedCard.bankName}</span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-600 mt-0.5">
                          {selectedSavedCard.maskedNumber} • {selectedSavedCard.expiry}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedSavedCard(null)}
                        className="text-[10px] font-bold text-amber-700 hover:underline cursor-pointer"
                      >
                        Boshqa karta kiritish
                      </button>
                    </div>
                  ) : (
                    <>
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="font-bold text-slate-800 text-[11px]">
                            Karta Raqami (16 xonali):
                          </label>
                          <div className="flex items-center gap-1 text-[10px] font-bold">
                            {isUzcard && <span className="bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded">Uzcard • {detectedBin.bankName}</span>}
                            {isHumo && <span className="bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">Humo • {detectedBin.bankName}</span>}
                            {!isUzcard && !isHumo && detectedBin.cardType && (
                              <span className="bg-slate-200 text-slate-800 px-1.5 py-0.5 rounded uppercase">{detectedBin.cardType}</span>
                            )}
                            {cleanDigits.length === 16 && (
                              <span className={manualCardLuhnValid ? 'text-emerald-700' : 'text-rose-600'}>
                                {manualCardLuhnValid ? '✓ Haqiqiy' : '✕ Xato'}
                              </span>
                            )}
                          </div>
                        </div>
                        <input
                          type="text"
                          value={cardNumber}
                          onChange={handleCardNumberChange}
                          placeholder="8600 / 9860 / 4... / 5..."
                          maxLength={19}
                          className="w-full bg-white border border-neutral-300 rounded-xl p-2.5 font-mono font-bold text-neutral-900 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block font-bold text-neutral-800 text-[11px] mb-1">
                            Muddati (MM/YY):
                          </label>
                          <input
                            type="text"
                            value={cardExpiry}
                            onChange={handleExpiryChange}
                            placeholder="12/28"
                            maxLength={5}
                            className="w-full bg-white border border-neutral-300 rounded-xl p-2.5 font-mono font-bold text-neutral-900 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-neutral-800 text-[11px] mb-1">
                            Karta egasi:
                          </label>
                          <input
                            type="text"
                            value={cardHolder}
                            onChange={(e) => setCardHolder(e.target.value.toUpperCase())}
                            placeholder="ISM FAMILIYA"
                            className="w-full bg-white border border-neutral-300 rounded-xl p-2.5 font-bold text-neutral-900 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
                          />
                        </div>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                /* Click / Payme / Uzum Phone Input */
                <div className="p-3.5 bg-neutral-50 border border-neutral-200 rounded-2xl space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-neutral-800 text-[11px]">
                      {paymentMethod === 'click' && 'Click hisobiga ulangan telefon raqam:'}
                      {paymentMethod === 'payme' && 'Payme hisobiga ulangan telefon raqam:'}
                      {paymentMethod === 'uzum' && 'Uzum hisobiga ulangan telefon raqam:'}
                    </label>
                    <span className="text-[10px] text-neutral-500 font-semibold">SMS tasdiqlash bilan</span>
                  </div>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+998 90 123 45 67"
                    className="w-full bg-white border border-neutral-300 rounded-xl p-2.5 font-bold text-neutral-900 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  />
                  <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                    <Info className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                    <span>To'lovni tasdiqlash uchun ushbu raqamga xavfsiz SMS tasdiqlash kodi yuboriladi.</span>
                  </div>
                </div>
              )}

              {/* Error Message */}
              {errorMessage && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Security Banner */}
              <div className="flex items-center justify-between text-[10px] text-neutral-500 pt-1 border-t border-neutral-100">
                <div className="flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-amber-600" />
                  <span>256-bit SSL Shifrlangan Xavfsiz Tranzaksiya</span>
                </div>
                <div className="flex items-center gap-1 text-neutral-600 font-bold">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
                  <span>Markaziy Bank Litsenziyasi</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-1/3 py-3 px-4 border border-slate-200 text-slate-700 font-bold rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className={`flex-1 py-3 px-4 font-black text-xs rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 ${
                    serviceType === 'vip_top'
                      ? 'bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-slate-950'
                      : serviceType === 'instant_push'
                      ? 'bg-rose-600 hover:bg-rose-700 text-white'
                      : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                  }`}
                >
                  {loading ? (
                    <span>So'rov yuborilmoqda...</span>
                  ) : (
                    <>
                      <span>To'lovga O'tish ({currentService.price.toLocaleString()} so'm)</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* STEP 2: SMS OTP Verification */}
          {step === 'sms' && (
            <form onSubmit={handleConfirmPaymentOtp} className="space-y-4">
              <div className="p-4 bg-neutral-50 border border-neutral-200 rounded-2xl text-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-[#0C0D0E] text-amber-400 flex items-center justify-center mx-auto">
                  <Smartphone className="w-6 h-6" />
                </div>
                <h4 className="font-extrabold text-sm text-neutral-900">
                  SMS Tasdiqlash Kodi
                </h4>
                <p className="text-neutral-600 text-[11px] max-w-xs mx-auto">
                  To'lovni yakunlash uchun <strong>{phone}</strong> raqamiga yuborilgan 4 xonali maxfiy kodni kiriting.
                </p>

                {/* SMS Gateway Simulated Delivery Notification */}
                {smsOtpHint && (
                  <div className="mt-2 py-1.5 px-3 bg-amber-50 border border-amber-300 text-amber-950 rounded-xl text-[11px] font-mono inline-block">
                    SMS Gateway (Eskiz.uz): Tasdiqlash kodi: <strong>{smsOtpHint}</strong>
                  </div>
                )}
              </div>

              {/* Pin Code Input */}
              <div>
                <label className="block text-center font-bold text-neutral-800 mb-2">
                  4 xonali kodni kiriting:
                </label>
                <div className="flex justify-center">
                  <input
                    type="text"
                    value={smsOtp}
                    onChange={(e) => setSmsOtp(e.target.value.slice(0, 6))}
                    placeholder="••••"
                    maxLength={6}
                    autoFocus
                    className="w-48 text-center text-2xl font-mono tracking-widest font-black py-3 px-4 border-2 border-[#0C0D0E] rounded-2xl bg-white shadow-inner focus:outline-none focus:ring-4 focus:ring-amber-200 text-neutral-900"
                  />
                </div>
              </div>

              {/* Countdown / Resend */}
              <div className="text-center text-[11px]">
                {smsCountdown > 0 ? (
                  <span className="text-neutral-500 flex items-center justify-center gap-1 tabular-nums">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Qayta yuborish: {smsCountdown} soniya</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleProceedToOtp}
                    className="text-amber-700 font-extrabold hover:underline cursor-pointer"
                  >
                    Kodni qaytadan yuborish
                  </button>
                )}
              </div>

              {/* Error */}
              {errorMessage && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setStep('form')}
                  className="w-1/3 py-3 px-4 border border-neutral-200 text-neutral-700 font-bold rounded-xl hover:bg-neutral-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Orqaga
                </button>
                <button
                  type="submit"
                  disabled={loading || !smsOtp.trim()}
                  className="flex-1 py-3 px-4 bg-[#0C0D0E] hover:bg-neutral-800 active:bg-neutral-900 text-white font-extrabold text-xs rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  {loading ? (
                    <span>Tekshirilmoqda...</span>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-amber-400" />
                      <span>To'lovni Tasdiqlash</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* STEP 3: Receipt & Activation Success */}
          {step === 'receipt' && completedReceipt && (
            <div className="space-y-4 animate-scale-up">
              {/* Success Badge */}
              <div className="text-center space-y-1.5 py-2">
                <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h4 className="font-black text-base text-slate-900">
                  To'lov Muvaffaqiyatli Amalga Oshirildi!
                </h4>
                <p className="text-[11px] text-emerald-800 font-semibold">
                  «{completedReceipt.serviceName}» xizmatingiz zudlik bilan faollashtirildi!
                </p>
              </div>

              {/* Official Fiscal Receipt (Elektron Fiskal Chek) */}
              <div className="bg-neutral-50 border-2 border-dashed border-neutral-300 rounded-2xl p-4 space-y-3 font-mono text-[11px] text-neutral-800 relative">
                <div className="flex items-center justify-between border-b border-dashed border-neutral-300 pb-2">
                  <div className="flex items-center gap-1.5 font-black text-xs text-neutral-900">
                    <Receipt className="w-4 h-4 text-amber-600" />
                    <span>ELEKTRON FISKAL CHEK</span>
                  </div>
                  <span className="text-[10px] font-bold text-neutral-500">
                    {completedReceipt.receiptNumber}
                  </span>
                </div>

                <div className="space-y-1 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-neutral-500">Do'kon:</span>
                    <span className="font-bold">{completedReceipt.storeName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-500">Xizmat turi:</span>
                    <span className="font-bold text-amber-800">{completedReceipt.serviceName}</span>
                  </div>
                  {completedReceipt.dealTitle && (
                    <div className="flex justify-between">
                      <span className="text-neutral-500">Aksiya:</span>
                      <span className="font-bold text-neutral-900 truncate max-w-[200px]">
                        {completedReceipt.dealTitle}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-neutral-500">To'lov usuli:</span>
                    <span className="font-bold uppercase">{completedReceipt.paymentMethod}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-500">Tranzaksiya ID:</span>
                    <span className="font-bold">{completedReceipt.transactionId}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-500">Fiskal belgi:</span>
                    <span className="font-bold">{completedReceipt.fiscalSign}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-500">Sana va vaqt:</span>
                    <span className="font-bold">
                      {new Date(completedReceipt.date).toLocaleString('uz-UZ')}
                    </span>
                  </div>
                </div>

                <div className="border-t border-dashed border-neutral-300 pt-2 flex items-center justify-between text-xs font-black">
                  <span>JAMI TO'LANDI (QQS 12%):</span>
                  <span className="text-sm text-[#0C0D0E] tabular-nums">
                    {Number(completedReceipt.amount).toLocaleString()} so'm
                  </span>
                </div>
              </div>

              {/* Close / Return Button */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-3.5 px-4 bg-[#0C0D0E] hover:bg-neutral-800 active:bg-neutral-900 text-white font-black text-xs rounded-xl shadow-lg transition-all cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Check className="w-4 h-4 text-amber-400" />
                  <span>Natijani Ko'rish va Yakunlash</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
