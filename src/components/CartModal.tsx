import React, { useState, useEffect } from 'react';
import {
  X,
  Check,
  Minus,
  Plus,
  Trash2,
  Heart,
  ChevronRight,
  CreditCard,
  Banknote,
  ShieldCheck,
  ShoppingBag,
  ArrowLeft,
  CheckCircle2,
  PlusCircle,
} from 'lucide-react';
import { CartItem, Deal, UserCard, UserProfile } from '../types';
import { ProductImage } from './ProductImage';
import { resolveDealImage } from '../utils/studioImages';
import { playSound } from '../utils/sound';

interface CartModalProps {
  isOpen: boolean;
  items: CartItem[];
  allDeals: Deal[];
  wishlistIds: string[];
  cards: UserCard[];
  currentUser: UserProfile | null;
  onClose: () => void;
  onUpdateQuantity: (dealId: string, delta: number) => void;
  onToggleItemSelect: (dealId: string) => void;
  onToggleSelectAll: (selectAll: boolean) => void;
  onRemoveItem: (dealId: string) => void;
  onRemoveSelected: () => void;
  onToggleWishlist: (dealId: string) => void;
  onQuickAddDeal: (deal: Deal) => void;
  onOpenCardsModal: () => void;
  onCheckoutCart: (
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
  ) => Promise<string[]>;
}

const FREE_DELIVERY_THRESHOLD = 150000;

export const CartModal: React.FC<CartModalProps> = ({
  isOpen,
  items,
  allDeals,
  wishlistIds,
  cards,
  currentUser,
  onClose,
  onUpdateQuantity,
  onToggleItemSelect,
  onToggleSelectAll,
  onRemoveItem,
  onRemoveSelected,
  onToggleWishlist,
  onQuickAddDeal,
  onOpenCardsModal,
  onCheckoutCart,
}) => {
  const [step, setStep] = useState<'cart' | 'checkout' | 'success'>('cart');
  const [showUpsell, setShowUpsell] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card'>('cash');
  const [selectedCardId, setSelectedCardId] = useState<string>('');
  const [deliveryType, setDeliveryType] = useState<'pickup' | 'courier'>('pickup');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('Do\'kon manzilidan olib ketish');
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [bookingCodes, setBookingCodes] = useState<string[]>([]);

  useEffect(() => {
    if (isOpen) {
      setStep('cart');
      setCheckoutError('');
      if (currentUser?.nickname) {
        const cleanNick = currentUser.nickname.replace(/^@/, '').trim();
        const parts = cleanNick.split(/\s+/);
        setFirstName((prev) => prev || parts[0] || '');
        if (parts.length > 1) setLastName((prev) => prev || parts.slice(1).join(' '));
      }
      if (currentUser?.phoneNumber) setCustomerPhone(currentUser.phoneNumber);
      else if (!customerPhone) setCustomerPhone('+998 ');
    }
  }, [isOpen, currentUser]);

  useEffect(() => {
    if (cards.length > 0 && (!selectedCardId || !cards.some((c) => c.id === selectedCardId))) {
      const def = cards.find((c) => c.isDefault) || cards[0];
      setSelectedCardId(def.id);
    }
  }, [cards, selectedCardId]);

  if (!isOpen) return null;

  const totalItemsCount = items.reduce((acc, it) => acc + it.quantity, 0);
  const selectedItems = items.filter((it) => it.selected);
  const selectedQty = selectedItems.reduce((acc, it) => acc + it.quantity, 0);
  const originalSum = selectedItems.reduce((acc, it) => acc + it.deal.originalPrice * it.quantity, 0);
  const finalSum = selectedItems.reduce((acc, it) => acc + it.deal.discountPrice * it.quantity, 0);
  const discountSum = Math.max(0, originalSum - finalSum);
  const allSelected = items.length > 0 && items.every((it) => it.selected);

  const deliveryProgress = Math.min(100, Math.round((finalSum / FREE_DELIVERY_THRESHOLD) * 100));
  const deliveryRemaining = Math.max(0, FREE_DELIVERY_THRESHOLD - finalSum);
  const ringCircumference = 2 * Math.PI * 16;
  const ringOffset = ringCircumference - (deliveryProgress / 100) * ringCircumference;

  const activeCard = cards.find((c) => c.id === selectedCardId) || cards[0];

  const upsellDeals = allDeals
    .filter(
      (d) =>
        d.status === 'active' &&
        (d.claimedCoupons || 0) < (d.totalItems || d.totalCoupons || 10) &&
        !items.some((it) => it.deal.id === d.id)
    )
    .slice(0, 3);

  const handleConfirmOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedItems.length === 0) return;

    if (!firstName.trim()) {
      setCheckoutError('Iltimos, ismingizni kiriting');
      return;
    }
    if (!lastName.trim()) {
      setCheckoutError('Iltimos, familiyangizni kiriting');
      return;
    }
    if (customerPhone.replace(/\D/g, '').length < 9) {
      setCheckoutError('Iltimos, telefon raqamingizni to\'liq kiriting');
      return;
    }
    if (paymentMethod === 'card') {
      if (!activeCard) {
        setCheckoutError('Iltimos, avval bank kartangizni ulang');
        return;
      }
      if (activeCard.balance < finalSum) {
        setCheckoutError('Tanlangan kartada mablag\' yetarli emas. Boshqa karta yoki olganda to\'lashni tanlang.');
        return;
      }
    }

    setCheckoutError('');
    setSubmitting(true);
    try {
      const cardDetails =
        paymentMethod === 'card' && activeCard
          ? {
              cardType: activeCard.cardType,
              maskedNumber: activeCard.maskedNumber,
              bankName: activeCard.bankName,
            }
          : undefined;

      const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
      const codes = await onCheckoutCart(
        selectedItems,
        paymentMethod,
        fullName,
        customerPhone.trim(),
        deliveryType === 'pickup' ? 'Sotuvchi do\'konidan olib ketish' : deliveryAddress.trim(),
        cardDetails,
        {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          deliveryType,
          paymentSubType: paymentMethod === 'card' ? 'online_card' : 'on_delivery_cash_or_card',
        }
      );
      setBookingCodes(codes);
      setStep('success');
      playSound('win');
    } catch {
      setCheckoutError('Buyurtmani rasmiylashtirishda xatolik yuz berdi.');
      playSound('pop');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-2 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-slate-50 rounded-3xl w-full max-w-5xl shadow-2xl border border-slate-200 overflow-hidden animate-fade-in my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Bar */}
        <div className="bg-gradient-to-r from-[#0C0D0E] via-neutral-900 to-stone-950 border-b border-[#D9B382]/30 text-white px-5 sm:px-7 py-4 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => setStep('cart')}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                aria-label="Orqaga"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-[#D9B382]/30 flex items-center justify-center text-amber-400 shrink-0">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-white">
                {step === 'cart' && (
                  <>
                    Savatingiz,{' '}
                    <span className="text-amber-400 font-bold">
                      {totalItemsCount} mahsulot
                    </span>
                  </>
                )}
                {step === 'checkout' && 'Buyurtmani rasmiylashtirish'}
                {step === 'success' && 'Buyurtma muvaffaqiyatli rasmiylashtirildi'}
              </h2>
              <p className="text-[11px] text-neutral-300">
                Karta orqali onlayn yoki mahsulotni olganda to'lang (naqd / karta)
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Yopish"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          {step === 'cart' && items.length === 0 && (
            <div className="bg-white rounded-3xl border border-neutral-200 p-10 sm:p-14 text-center space-y-3 shadow-xs">
              <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
                <ShoppingBag className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-black text-neutral-900">Savatingiz hozircha bo'sh</h3>
              <p className="text-xs sm:text-sm text-neutral-500 max-w-md mx-auto">
                Bosh sahifadagi qaynoq aksiyalar va arzon narxdagi mahsulotlardan o'zingizga yoqqanini savatga qo'shing.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-2 px-6 py-2.5 bg-[#0C0D0E] hover:bg-neutral-800 text-white text-sm font-bold rounded-xl transition-colors cursor-pointer"
              >
                Xarid qilishga qaytish
              </button>
            </div>
          )}

          {step === 'cart' && items.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left Cart Items Card */}
              <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-xs">
                {/* Select All & Clear */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 text-xs sm:text-sm">
                  <button
                    type="button"
                    onClick={() => onToggleSelectAll(!allSelected)}
                    className="flex items-center gap-2.5 font-bold text-slate-800 cursor-pointer"
                  >
                    <span
                      className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors ${
                        allSelected
                          ? 'bg-[#0C0D0E] border-[#0C0D0E] text-amber-400'
                          : 'bg-white border-neutral-300'
                      }`}
                    >
                      {allSelected && <Check className="w-3.5 h-3.5" />}
                    </span>
                    <span>{allSelected ? 'Hammasini yechish' : 'Hammasini tanlash'}</span>
                  </button>

                  {selectedItems.length > 0 && (
                    <button
                      type="button"
                      onClick={onRemoveSelected}
                      className="text-neutral-500 hover:text-rose-600 font-semibold transition-colors cursor-pointer"
                    >
                      Tanlanganlarni o'chirish
                    </button>
                  )}
                </div>

                {/* Delivery subtitle */}
                <div>
                  <span className="text-[11px] text-neutral-500 block">ChaqmoqGo yetkazib berishi</span>
                  <h3 className="text-base font-black text-neutral-900">Ertaga yetkazib beramiz</h3>
                </div>

                {/* Items */}
                <div className="divide-y divide-neutral-100">
                  {items.map((item) => {
                    const isWishlisted = wishlistIds.includes(item.deal.id);
                    const imgSrc = resolveDealImage(item.deal);

                    return (
                      <div key={item.deal.id} className="py-4 first:pt-1 last:pb-1 flex gap-3 sm:gap-4">
                        {/* Checkbox */}
                        <button
                          type="button"
                          onClick={() => onToggleItemSelect(item.deal.id)}
                          className={`mt-7 w-5 h-5 rounded-md flex items-center justify-center border shrink-0 transition-colors cursor-pointer ${
                            item.selected
                              ? 'bg-[#0C0D0E] border-[#0C0D0E] text-amber-400'
                              : 'bg-white border-neutral-300'
                          }`}
                          aria-label="Tanlash"
                        >
                          {item.selected && <Check className="w-3.5 h-3.5" />}
                        </button>

                        {/* Thumbnail */}
                        <div className="w-20 h-24 sm:w-24 sm:h-28 rounded-2xl bg-neutral-100 overflow-hidden shrink-0 border border-neutral-200">
                          <ProductImage src={imgSrc} alt={item.deal.title} className="w-full h-full object-cover" />
                        </div>

                        {/* Details + Controls */}
                        <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                            <div className="min-w-0 space-y-1">
                              <span className="inline-block bg-amber-600 text-white text-[10px] font-black px-2 py-0.5 rounded-lg">
                                ARZON NARX KAFOLATI
                              </span>
                              <h4 className="text-xs sm:text-sm font-bold text-neutral-900 line-clamp-2">
                                {item.deal.title}
                                {item.selectedVariant ? ` (${item.selectedVariant})` : ''}
                              </h4>
                              <p className="text-xs text-neutral-500">
                                Sotuvchi: <span className="text-amber-700 font-semibold">{item.deal.storeName}</span>
                              </p>
                            </div>

                            {/* Price */}
                            <div className="sm:text-right shrink-0 tabular-nums">
                              <div className="text-sm sm:text-base font-black text-neutral-950">
                                {(item.deal.discountPrice * item.quantity).toLocaleString()} so'm
                              </div>
                              <div className="text-xs text-neutral-400 line-through">
                                {(item.deal.originalPrice * item.quantity).toLocaleString()} so'm
                              </div>
                            </div>
                          </div>

                          {/* Stepper + Wishlist & Delete */}
                          <div className="flex items-center justify-between pt-1">
                            <div className="inline-flex items-center border border-slate-200 rounded-xl bg-slate-50">
                              <button
                                type="button"
                                onClick={() => onUpdateQuantity(item.deal.id, -1)}
                                className="w-8 h-8 flex items-center justify-center text-slate-800 hover:bg-slate-200/70 rounded-l-xl cursor-pointer"
                                aria-label="Kamaytirish"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-9 text-center text-xs sm:text-sm font-black text-slate-900 tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateQuantity(item.deal.id, 1)}
                                disabled={
                                  item.quantity >=
                                  Math.max(
                                    1,
                                    (item.deal.totalItems || item.deal.totalCoupons || 10) -
                                      (item.deal.claimedCoupons || 0)
                                  )
                                }
                                className="w-8 h-8 flex items-center justify-center text-slate-800 hover:bg-slate-200/70 disabled:text-slate-300 rounded-r-xl cursor-pointer"
                                aria-label="Ko'paytirish"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onToggleWishlist(item.deal.id)}
                                className={`p-2 rounded-xl transition-colors cursor-pointer ${
                                  isWishlisted
                                    ? 'text-rose-600 bg-rose-50'
                                    : 'text-slate-400 hover:text-rose-600 hover:bg-slate-100'
                                }`}
                                title="Sevimlilar"
                              >
                                <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
                              </button>
                              <button
                                type="button"
                                onClick={() => onRemoveItem(item.deal.id)}
                                className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                title="O'chirish"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Upsell Banner inside Cart Card */}
                {upsellDeals.length > 0 && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setShowUpsell((v) => !v)}
                      className="w-full bg-neutral-100 hover:bg-amber-50 border border-neutral-200 rounded-2xl p-3 flex items-center justify-between gap-3 transition-colors cursor-pointer text-left"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-white overflow-hidden shrink-0 border border-neutral-200">
                          <ProductImage
                            src={resolveDealImage(upsellDeals[0])}
                            alt={upsellDeals[0].title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div>
                          <div className="text-xs sm:text-sm font-bold text-neutral-900">
                            Kerak bo'lib qolishi mumkin
                          </div>
                          <div className="text-[11px] text-neutral-500">
                            Siz uchun chegirmali tovarlar to'plami
                          </div>
                        </div>
                      </div>
                      <ChevronRight
                        className={`w-4 h-4 text-neutral-500 transition-transform ${
                          showUpsell ? 'rotate-90' : ''
                        }`}
                      />
                    </button>

                    {showUpsell && (
                      <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5 animate-fade-in">
                        {upsellDeals.map((d) => (
                          <div
                            key={d.id}
                            className="border border-neutral-200 rounded-2xl p-2.5 flex items-center gap-2.5 bg-white"
                          >
                            <div className="w-12 h-12 rounded-xl bg-neutral-100 overflow-hidden shrink-0">
                              <ProductImage src={resolveDealImage(d)} alt={d.title} className="w-full h-full object-cover" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-neutral-900 line-clamp-1">{d.title}</p>
                              <p className="text-xs font-black text-neutral-950 tabular-nums">
                                {d.discountPrice.toLocaleString()} so'm
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                onQuickAddDeal(d);
                                playSound('claim');
                              }}
                              className="px-2.5 py-1.5 bg-amber-50 hover:bg-[#0C0D0E] text-amber-800 hover:text-amber-400 text-[11px] font-bold rounded-xl transition-colors cursor-pointer shrink-0 border border-amber-200"
                            >
                              + Qo'shish
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Right Column: Free Delivery Ring + Order Summary */}
              <div className="lg:col-span-4 space-y-4">
                {/* Delivery Threshold Card */}
                <div className="bg-white rounded-3xl border border-neutral-200 overflow-hidden shadow-xs">
                  <div className="bg-amber-50 px-4 py-3 flex items-center justify-between gap-3 border-b border-amber-100">
                    <div className="flex items-center gap-3">
                      <svg className="w-10 h-10 -rotate-90 shrink-0" viewBox="0 0 40 40">
                        <circle
                          cx="20"
                          cy="20"
                          r="16"
                          fill="none"
                          stroke="#FDE68A"
                          strokeWidth="3.5"
                        />
                        <circle
                          cx="20"
                          cy="20"
                          r="16"
                          fill="none"
                          stroke="#D97706"
                          strokeWidth="3.5"
                          strokeDasharray={ringCircumference}
                          strokeDashoffset={ringOffset}
                          strokeLinecap="round"
                        />
                      </svg>
                      <div className="text-xs leading-snug">
                        {deliveryRemaining === 0 ? (
                          <span className="font-extrabold text-neutral-950">
                            Kuryer orqali bepul yetkazish faollashdi!
                          </span>
                        ) : (
                          <>
                            <span className="font-extrabold text-neutral-950 tabular-nums">
                              Yana {deliveryRemaining.toLocaleString()} so'mga tovar qo'shing
                            </span>{' '}
                            <span className="text-amber-900">va bepul kuryer yetkazishga ega bo'ling</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between text-xs text-neutral-600 font-medium">
                    <span>Do'kondan olib ketish har doim bepul</span>
                    <ChevronRight className="w-4 h-4 text-neutral-400" />
                  </div>
                </div>

                {/* Buyurtmangiz Card */}
                <div className="bg-white rounded-3xl border border-neutral-200 p-5 space-y-4 shadow-xs">
                  <h3 className="text-base font-black text-neutral-900">Buyurtmangiz</h3>

                  <div className="space-y-2.5 text-xs sm:text-sm">
                    <div className="flex items-center justify-between text-neutral-600">
                      <span>{selectedQty} tovar</span>
                      <span className="tabular-nums font-bold text-neutral-900">
                        {originalSum.toLocaleString()} so'm
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-neutral-600">
                      <span>Chegirmalar</span>
                      <span className="tabular-nums font-extrabold text-amber-700">
                        -{discountSum.toLocaleString()} so'm
                      </span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-neutral-100 flex items-baseline justify-between">
                    <span className="text-sm font-bold text-neutral-700">Jami</span>
                    <span className="text-xl font-black text-neutral-950 tabular-nums">
                      {finalSum.toLocaleString()} so'm
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={selectedItems.length === 0}
                    onClick={() => {
                      setStep('checkout');
                      playSound('click');
                    }}
                    className="w-full py-3.5 bg-[#0C0D0E] hover:bg-neutral-800 disabled:bg-neutral-300 text-white font-extrabold text-sm rounded-2xl transition-all shadow-md cursor-pointer"
                  >
                    Rasmiylashtirish
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Checkout with Cash / Linked Card */}
          {step === 'checkout' && (
            <form onSubmit={handleConfirmOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-8 space-y-4">
                {checkoutError && (
                  <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl p-3 text-xs font-bold">
                    {checkoutError}
                  </div>
                )}

                {/* Delivery method */}
                <div className="bg-white rounded-3xl border border-neutral-200 p-5 space-y-3 shadow-xs">
                  <h3 className="text-sm sm:text-base font-black text-neutral-900">
                    1. Yetkazib berish va qabul qilish usuli
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setDeliveryType('pickup')}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                        deliveryType === 'pickup'
                          ? 'border-[#0C0D0E] bg-amber-50/70'
                          : 'border-neutral-200 hover:border-neutral-300'
                      }`}
                    >
                      <div className="text-xs sm:text-sm font-extrabold text-neutral-900">
                        Do'kondan olib ketish
                      </div>
                      <div className="text-xs text-amber-700 font-bold mt-0.5">
                        Bepul • Sotuvchi manzilidan
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeliveryType('courier')}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                        deliveryType === 'courier'
                          ? 'border-[#0C0D0E] bg-amber-50/70'
                          : 'border-neutral-200 hover:border-neutral-300'
                      }`}
                    >
                      <div className="text-xs sm:text-sm font-extrabold text-neutral-900">
                        Kuryer orqali eshikkacha
                      </div>
                      <div className="text-xs text-neutral-500 mt-0.5">Kelishilgan vaqtda yetkaziladi</div>
                    </button>
                  </div>

                  {deliveryType === 'courier' && (
                    <input
                      type="text"
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="Yetkazib berish manzilini kiriting (ko'cha, uy, xonadon)"
                      className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white"
                      required
                    />
                  )}
                </div>

                {/* Recipient info: 3 separate fields */}
                <div className="bg-white rounded-3xl border border-neutral-200 p-5 space-y-3 shadow-xs">
                  <h3 className="text-sm sm:text-base font-black text-neutral-900">
                    2. Qabul qiluvchi
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-neutral-700 mb-1">
                        Ismingiz *
                      </label>
                      <input
                        type="text"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        placeholder="Masalan: Azizbek"
                        className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-neutral-700 mb-1">
                        Familiyangiz *
                      </label>
                      <input
                        type="text"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        placeholder="Masalan: Karimov"
                        className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-neutral-700 mb-1">
                        Telefon raqamingiz *
                      </label>
                      <input
                        type="tel"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="+998 90 123 45 67"
                        className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white"
                        required
                      />
                    </div>
                  </div>
                </div>

                {/* Payment Method: Karta orqali onlayn OR Olganda to'lash (naqd/karta) */}
                <div className="bg-white rounded-3xl border border-neutral-200 p-5 space-y-3 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm sm:text-base font-black text-neutral-900">
                      3. To'lov usuli
                    </h3>
                    <button
                      type="button"
                      onClick={onOpenCardsModal}
                      className="text-xs font-extrabold text-amber-700 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>Karta ulash / boshqarish</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('card')}
                      className={`p-3.5 rounded-2xl border flex items-center gap-3 text-left transition-all cursor-pointer ${
                        paymentMethod === 'card'
                          ? 'border-[#0C0D0E] bg-amber-50/70 ring-1 ring-[#0C0D0E]'
                          : 'border-neutral-200 hover:border-neutral-300'
                      }`}
                    >
                      <CreditCard className="w-5 h-5 text-amber-600 shrink-0" />
                      <div>
                        <div className="text-xs sm:text-sm font-extrabold text-neutral-900">
                          Karta orqali onlayn
                        </div>
                        <div className="text-[11px] text-neutral-500">Uzcard / Humo / Visa</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('cash')}
                      className={`p-3.5 rounded-2xl border flex items-center gap-3 text-left transition-all cursor-pointer ${
                        paymentMethod === 'cash'
                          ? 'border-[#0C0D0E] bg-amber-50/70 ring-1 ring-[#0C0D0E]'
                          : 'border-neutral-200 hover:border-neutral-300'
                      }`}
                    >
                      <Banknote className="w-5 h-5 text-amber-600 shrink-0" />
                      <div>
                        <div className="text-xs sm:text-sm font-extrabold text-neutral-900">
                          Olganda to'lash (naqd/karta)
                        </div>
                        <div className="text-[11px] text-neutral-500">
                          Mahsulotni qabul qilganda to'laysiz
                        </div>
                      </div>
                    </button>
                  </div>

                  {paymentMethod === 'card' && (
                    <div className="pt-2 space-y-2">
                      {cards.length === 0 ? (
                        <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-4 flex items-center justify-between gap-3">
                          <span className="text-xs text-neutral-600 font-medium">
                            Hozircha ulangan karta yo'q. Davom etish uchun karta ulang.
                          </span>
                          <button
                            type="button"
                            onClick={onOpenCardsModal}
                            className="px-3.5 py-2 bg-[#0C0D0E] text-white text-xs font-bold rounded-xl cursor-pointer shrink-0"
                          >
                            + Karta ulash
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {cards.map((c) => {
                            const selected = activeCard?.id === c.id;
                            return (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => setSelectedCardId(c.id)}
                                className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                                  selected
                                    ? 'border-[#0C0D0E] bg-amber-50/70'
                                    : 'border-neutral-200 hover:border-neutral-300'
                                }`}
                              >
                                <div className="flex items-center justify-between text-xs font-bold text-neutral-900">
                                  <span>{c.bankName} ({c.cardType.toUpperCase()})</span>
                                  {selected && <Check className="w-4 h-4 text-amber-600" />}
                                </div>
                                <div className="text-xs text-neutral-600 font-mono mt-0.5">{c.maskedNumber}</div>
                                <div className="text-[11px] text-amber-700 font-bold mt-1 tabular-nums">
                                  {c.verificationMode === 'live_gateway'
                                    ? '✓ Bank orqali tasdiqlangan'
                                    : `Sinov balansi: ${c.balance.toLocaleString()} so'm`}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Checkout Summary Column */}
              <div className="lg:col-span-4 bg-white rounded-3xl border border-neutral-200 p-5 space-y-4 shadow-xs">
                <h3 className="text-base font-black text-neutral-900">To'lov tafsiloti</h3>
                <div className="space-y-2 text-xs sm:text-sm">
                  <div className="flex justify-between text-neutral-600">
                    <span>Mahsulotlar ({selectedQty} dona)</span>
                    <span className="tabular-nums font-bold text-neutral-900">{originalSum.toLocaleString()} so'm</span>
                  </div>
                  <div className="flex justify-between text-neutral-600">
                    <span>Tejalgan summa</span>
                    <span className="tabular-nums font-extrabold text-amber-700">
                      -{discountSum.toLocaleString()} so'm
                    </span>
                  </div>
                  <div className="flex justify-between text-neutral-600">
                    <span>Yetkazib berish</span>
                    <span className="font-extrabold text-emerald-700">Bepul</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-neutral-100 flex items-baseline justify-between">
                  <span className="text-sm font-bold text-neutral-700">Jami to'lov</span>
                  <span className="text-xl font-black text-neutral-950 tabular-nums">
                    {finalSum.toLocaleString()} so'm
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 bg-[#0C0D0E] hover:bg-neutral-800 disabled:opacity-60 text-white font-extrabold text-sm rounded-2xl transition-all shadow-md cursor-pointer"
                >
                  {submitting ? 'Rasmiylashtirilmoqda...' : 'Buyurtmani tasdiqlash'}
                </button>

                <div className="flex items-center gap-1.5 text-[11px] text-neutral-500">
                  <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Buyurtma kodlari «Bandlar» bo'limida ham saqlanadi</span>
                </div>
              </div>
            </form>
          )}

          {/* Step 3: Order Success */}
          {step === 'success' && (
            <div className="bg-white rounded-3xl border border-neutral-200 p-8 sm:p-12 text-center space-y-4 max-w-xl mx-auto shadow-xs">
              <div className="w-16 h-16 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <h3 className="text-xl font-black text-neutral-900">
                Buyurtmangiz qabul qilindi!
              </h3>
              <p className="text-sm text-neutral-600">
                Ertaga yetkazib beriladi. Qabul qilish kodlaringiz:
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {bookingCodes.map((code) => (
                  <span
                    key={code}
                    className="px-4 py-2 rounded-xl bg-amber-50 border border-amber-200 text-neutral-950 font-mono font-black text-sm"
                  >
                    {code}
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="mt-2 px-6 py-3 bg-[#0C0D0E] hover:bg-neutral-800 text-white text-sm font-extrabold rounded-2xl transition-all cursor-pointer shadow-md"
              >
                Bosh sahifaga qaytish
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
