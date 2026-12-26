import React, { useState, useEffect } from 'react';
import {
  X,
  CheckCircle2,
  ChevronRight,
  ChevronDown,
  Minus,
  Plus,
  Heart,
  MessageSquare,
  MapPin,
  Phone,
  Flame,
  ShoppingBag,
  ShieldCheck,
  Truck,
  Zap,
  Star,
} from 'lucide-react';
import { Deal } from '../types';
import { ProductImage } from './ProductImage';
import { resolveDealImage } from '../utils/studioImages';
import { playSound } from '../utils/sound';

interface ProductDetailModalProps {
  deal: Deal | null;
  isOpen: boolean;
  isWishlisted: boolean;
  onClose: () => void;
  onAddToCart: (deal: Deal, quantity: number, variant?: string) => void;
  onInstantBook: (deal: Deal) => void;
  onToggleWishlist: (dealId: string) => void;
  onOpenChat: (deal: Deal) => void;
}

const getVariantOptions = (deal: Deal): { label: string; options: string[] } | null => {
  const cat = (deal.category || '').toLowerCase();
  const title = (deal.title || '').toLowerCase();
  if (cat.includes('poyabzal') || title.includes('krossovka')) {
    return { label: "O'lcham", options: ['38', '39', '40', '41', '42'] };
  }
  if (cat.includes('kiyim') || title.includes('kurtka') || title.includes('futbolka')) {
    return { label: "O'lcham", options: ['M (46-48)', 'L (48-50)', 'XL (50-52)', 'XXL'] };
  }
  return null;
};

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  deal,
  isOpen,
  isWishlisted,
  onClose,
  onAddToCart,
  onInstantBook,
  onToggleWishlist,
  onOpenChat,
}) => {
  const [quantity, setQuantity] = useState(1);
  const [selectedVariant, setSelectedVariant] = useState<string | undefined>(undefined);
  const [showFullDetails, setShowFullDetails] = useState(false);

  useEffect(() => {
    if (deal) {
      setQuantity(1);
      setShowFullDetails(false);
      const variants = getVariantOptions(deal);
      setSelectedVariant(variants ? variants.options[0] : undefined);
    }
  }, [deal?.id, isOpen]);

  if (!isOpen || !deal) return null;

  const totalCount = deal.totalItems || deal.totalCoupons || 10;
  const remaining = Math.max(0, totalCount - (deal.claimedCoupons || 0));
  const variantConfig = getVariantOptions(deal);
  const monthlyPayment = Math.max(1000, Math.round(deal.discountPrice / 12));
  const reviewsCount = (deal.claimedCoupons || 0) * 9 + 14;
  const imageSrc = resolveDealImage(deal);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl w-full max-w-4xl shadow-2xl border border-slate-200 overflow-hidden animate-fade-in my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="px-5 sm:px-7 pt-5 pb-3.5 flex items-start justify-between gap-4 border-b border-neutral-100 bg-gradient-to-r from-amber-50/50 to-white">
          <div>
            <h2 className="text-lg sm:text-2xl font-black text-neutral-900 leading-snug">
              {deal.title}
            </h2>
            <div className="flex items-center gap-2 mt-1.5 text-xs text-neutral-600 flex-wrap">
              <span className="inline-flex items-center gap-1 text-amber-700 font-extrabold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>ORIGINAL</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-bold text-neutral-900">
                <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                <span>4.9 ({reviewsCount} sharh)</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-bold text-neutral-900">{deal.storeName}</span>
              <span aria-hidden="true">·</span>
              <span>{deal.region}, {deal.district}</span>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            aria-label="Yopish"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 2-Column Body */}
        <div className="p-5 sm:p-7 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Left Column: Product Photo + Details Toggle */}
          <div className="md:col-span-6 space-y-3">
            <div className="relative bg-slate-100 rounded-2xl aspect-[4/5] overflow-hidden border border-slate-200">
              <ProductImage
                src={imageSrc}
                alt={deal.title}
                className="w-full h-full object-cover"
                loading="eager"
              />
              <button
                onClick={() => onToggleWishlist(deal.id)}
                className={`absolute top-3 right-3 w-9 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                  isWishlisted
                    ? 'bg-rose-500 text-white shadow-md'
                    : 'bg-white/90 hover:bg-white text-slate-800 shadow-xs'
                }`}
                title="Sevimlilarga qo'shish"
              >
                <Heart className={`w-4.5 h-4.5 ${isWishlisted ? 'fill-current' : ''}`} />
              </button>
              <span className="absolute bottom-3 left-3 bg-rose-600 text-white text-[11px] font-black px-2.5 py-1 rounded-xl shadow-md">
                -{deal.discountPercent}% CHEGIRMA
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowFullDetails((v) => !v);
                playSound('click');
              }}
              className="w-full py-2.5 px-4 rounded-xl border border-neutral-200 hover:border-amber-500 bg-neutral-50 hover:bg-amber-50/40 text-xs sm:text-sm font-bold text-neutral-800 flex items-center justify-between transition-colors cursor-pointer"
            >
              <span>Mahsulot haqidagi bor ma'lumot</span>
              {showFullDetails ? (
                <ChevronDown className="w-4 h-4 text-amber-700" />
              ) : (
                <ChevronRight className="w-4 h-4 text-neutral-500" />
              )}
            </button>

            {showFullDetails && (
              <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-4 text-xs text-neutral-600 space-y-2.5 animate-fade-in">
                <p className="text-neutral-900 leading-relaxed font-medium">{deal.description}</p>
                <div className="pt-2 border-t border-neutral-200 space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>{deal.storeAddress} ({deal.region}, {deal.district})</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span className="font-bold text-neutral-900">{deal.storePhone}</span>
                  </div>
                  {deal.barcode && (
                    <div className="text-[11px] text-neutral-500 font-mono">
                      Shtrix-kod: <strong className="text-neutral-800">{deal.barcode}</strong>
                    </div>
                  )}
                  <div className="text-[11px] text-amber-800 font-bold">
                    {deal.fulfillmentModel === 'FBO'
                      ? 'FBO modeli: Markaziy ombordan avtomatik nazorat'
                      : 'FBS modeli: Sotuvchi omboridan to\'g\'ridan-to\'g\'ri topshiriladi'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenChat(deal);
                  }}
                  className="mt-1 inline-flex items-center gap-1.5 text-amber-700 hover:underline font-bold cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Sotuvchiga savol berish (Chat)</span>
                </button>
              </div>
            )}
          </div>

          {/* Right Column: Contiguous Purchase Module */}
          <div className="md:col-span-6 space-y-5">
            {/* Variant selector */}
            {variantConfig && (
              <div className="space-y-2">
                <p className="text-xs sm:text-sm text-neutral-600 font-medium">
                  {variantConfig.label}:{' '}
                  <span className="font-extrabold text-neutral-900">{selectedVariant}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {variantConfig.options.map((opt) => {
                    const active = selectedVariant === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setSelectedVariant(opt);
                          playSound('click');
                        }}
                        className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-all cursor-pointer whitespace-nowrap ${
                          active
                            ? 'border-[#0C0D0E] bg-amber-50 text-neutral-950 ring-1 ring-[#0C0D0E]'
                            : 'border-neutral-200 bg-white text-neutral-600 hover:border-neutral-400'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quantity Stepper */}
            <div className="space-y-2">
              <p className="text-xs sm:text-sm text-slate-600 font-medium">Miqdor:</p>
              <div className="flex items-center gap-3 flex-wrap">
                <div className="inline-flex items-center border border-slate-200 rounded-xl bg-slate-50">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                    className="w-10 h-10 flex items-center justify-center text-slate-900 disabled:text-slate-300 cursor-pointer"
                    aria-label="Kamaytirish"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center text-sm font-black text-slate-900 tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(remaining, q + 1))}
                    disabled={quantity >= remaining}
                    className="w-10 h-10 flex items-center justify-center text-slate-900 disabled:text-slate-300 cursor-pointer"
                    aria-label="Ko'paytirish"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <span
                  className={`inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-1 rounded-xl border ${
                    remaining <= 0
                      ? 'text-rose-700 bg-rose-50 border-rose-200'
                      : 'text-amber-700 bg-amber-50 border-amber-200'
                  }`}
                >
                  <Flame className={`w-3.5 h-3.5 ${remaining <= 0 ? 'text-rose-500' : 'text-amber-500'}`} />
                  <span>
                    {remaining <= 0
                      ? "Sotuvda yo'q"
                      : remaining <= 3
                      ? 'Oxirgilari qoldi!'
                      : `${remaining} dona mavjud`}
                  </span>
                </span>
              </div>
            </div>

            {/* Price Block */}
            <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-4 space-y-1">
              <div className="text-2xl sm:text-3xl font-black text-neutral-950 tabular-nums">
                {(deal.discountPrice * quantity).toLocaleString()} so'm
              </div>
              <div className="flex items-center gap-2 text-xs sm:text-sm text-neutral-500 tabular-nums">
                <span className="line-through">
                  {(deal.originalPrice * quantity).toLocaleString()} so'm
                </span>
                <span className="text-amber-700 font-extrabold">
                  Tejovingiz: {((deal.originalPrice - deal.discountPrice) * quantity).toLocaleString()} so'm
                </span>
              </div>
            </div>

            {/* Installment Bar */}
            <div className="bg-neutral-100 rounded-2xl p-3 flex items-center justify-between gap-2 border border-neutral-200">
              <div className="flex items-center gap-2 text-xs sm:text-sm">
                <span className="bg-amber-400 text-neutral-950 font-black px-2 py-0.5 rounded-lg tabular-nums">
                  Oyiga {monthlyPayment.toLocaleString()} so'mdan
                </span>
                <span className="text-neutral-600 font-medium">12 oy muddatli to'lov</span>
              </div>
              <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
            </div>

            {/* Delivery & Payment Guarantees */}
            <div className="space-y-2 text-xs text-neutral-600 pt-1">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  <strong className="text-neutral-900">Do'kondan o'zingiz borib olish (Bepul)</strong> — xaritadan yaqin do'konni toping
                </span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Karta orqali onlayn yoki olganda to'lash (naqd/karta)</span>
              </div>
            </div>

            {/* Primary & Secondary CTAs */}
            <div className="space-y-2.5 pt-1">
              {remaining <= 0 ? (
                <div className="w-full py-3.5 px-5 bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl text-center">
                  <span className="text-sm font-black block">Sotuvda yo'q</span>
                  <span className="text-[11px] text-rose-600">
                    Ombordagi qoldiq tugaganligi sababli buyurtma olish vaqtincha to'xtatildi
                  </span>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onAddToCart(deal, quantity, selectedVariant);
                      playSound('claim');
                      onClose();
                    }}
                    className="w-full py-3.5 px-5 bg-[#0C0D0E] hover:bg-neutral-800 active:scale-[0.99] text-white rounded-2xl transition-all cursor-pointer flex flex-col items-center justify-center shadow-md"
                  >
                    <span className="text-sm sm:text-base font-extrabold leading-tight flex items-center gap-2">
                      <ShoppingBag className="w-4 h-4 text-amber-400" />
                      <span>Savatga qo'shish</span>
                    </span>
                    <span className="text-[11px] text-neutral-300 mt-0.5">
                      Bron qilib, yaqin do'kondan olib keting
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onInstantBook(deal);
                    }}
                    className="w-full py-3 px-4 bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 font-extrabold text-xs sm:text-sm rounded-2xl transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Zap className="w-4 h-4 text-amber-600" />
                    <span>1 klikda band qilish (SMS orqali bron)</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
