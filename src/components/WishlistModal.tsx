import React, { useState } from 'react';
import { X, Heart, Bell, BellOff, Trash2, Ticket, ShoppingBag, Flame } from 'lucide-react';
import { Deal } from '../types';
import { ProductImage } from './ProductImage';
import { resolveDealImage } from '../utils/studioImages';
import { playSound } from '../utils/sound';

interface WishlistModalProps {
  isOpen: boolean;
  onClose: () => void;
  wishlistDeals: Deal[];
  alertsEnabled: Record<string, boolean>;
  onToggleAlert: (dealId: string) => void;
  onRemoveFromWishlist: (dealId: string) => void;
  onClearWishlist: () => void;
  onClaimCoupon: (deal: Deal) => void;
  onAddToCart?: (deal: Deal, quantity?: number) => void;
  onOpenProductDetail?: (deal: Deal) => void;
}

export const WishlistModal: React.FC<WishlistModalProps> = ({
  isOpen,
  onClose,
  wishlistDeals,
  alertsEnabled,
  onToggleAlert,
  onRemoveFromWishlist,
  onClearWishlist,
  onClaimCoupon,
  onAddToCart,
  onOpenProductDetail,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);

  if (!isOpen) return null;

  const handleClose = () => {
    setConfirmClear(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 animate-fade-in"
      onClick={handleClose}
    >
      <div
        className="relative bg-white rounded-3xl max-w-xl w-full max-h-[88vh] shadow-2xl border border-[#D9B382]/30 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#0C0D0E] text-white p-4 flex items-center justify-between shadow-xs border-b border-[#D9B382]/25">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-neutral-900 border border-[#D9B382]/30 flex items-center justify-center text-rose-400 shrink-0">
              <Heart className="w-5 h-5 fill-rose-500 text-rose-500" />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-base text-white truncate">
                Sevimlilar
              </h3>
              <p className="text-[11px] text-[#D9B382] truncate">
                Saqlab qo'yilgan chegirmali tovarlar ({wishlistDeals.length})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-lg transition-colors cursor-pointer shrink-0"
            aria-label="Yopish"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content list */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAFAFA]">
          {wishlistDeals.length === 0 ? (
            <div className="text-center py-12 px-4 space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-rose-50 text-rose-400 flex items-center justify-center mx-auto">
                <Heart className="w-8 h-8" />
              </div>
              <div>
                <p className="text-sm font-bold text-neutral-800">
                  Sevimlilar ro'yxati hozircha bo'sh
                </p>
                <p className="text-xs text-neutral-500 mt-1 max-w-xs mx-auto">
                  Yoqqan mahsulotlardagi yurakcha belgisini bosing — ular shu yerda avtomatik saqlanadi.
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="inline-flex items-center justify-center px-5 py-2.5 bg-[#0C0D0E] hover:bg-neutral-800 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer"
              >
                Chegirmalarni ko'rish
              </button>
            </div>
          ) : (
            wishlistDeals.map((deal) => {
              const isAlertOn = alertsEnabled[deal.id] ?? true;
              const totalCount = deal.totalItems || deal.totalCoupons || 10;
              const remaining = Math.max(0, totalCount - (deal.claimedCoupons || 0));
              const imgSrc = resolveDealImage(deal);

              return (
                <div
                  key={deal.id}
                  className="bg-white rounded-2xl p-3 border border-neutral-200 shadow-xs flex items-start gap-3 hover:border-amber-400 transition-all"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenProductDetail) {
                        handleClose();
                        onOpenProductDetail(deal);
                      }
                    }}
                    className="w-18 h-20 sm:w-20 sm:h-22 rounded-xl overflow-hidden shrink-0 bg-neutral-100 border border-neutral-200 cursor-pointer"
                    title="Batafsil ko'rish"
                  >
                    <ProductImage
                      src={imgSrc}
                      alt={deal.title}
                      className="w-full h-full object-cover"
                    />
                  </button>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (onOpenProductDetail) {
                            handleClose();
                            onOpenProductDetail(deal);
                          }
                        }}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <h4 className="font-bold text-xs sm:text-sm text-neutral-900 line-clamp-1 hover:text-amber-700 transition-colors">
                          {deal.title}
                        </h4>
                        <p className="text-[11px] text-neutral-500 truncate">{deal.storeName}</p>
                      </button>

                      <button
                        type="button"
                        onClick={() => onRemoveFromWishlist(deal.id)}
                        className="p-1.5 text-neutral-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer shrink-0"
                        title="Sevimlilardan o'chirish"
                        aria-label="Sevimlilardan o'chirish"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center flex-wrap gap-1.5 mt-1">
                      <span className="font-extrabold text-xs sm:text-sm text-[#0C0D0E] tabular-nums">
                        {deal.discountPrice.toLocaleString()} so'm
                      </span>
                      <span className="text-[10px] text-neutral-400 line-through tabular-nums">
                        {deal.originalPrice.toLocaleString()} so'm
                      </span>
                      <span className="text-[10px] bg-rose-100 text-rose-700 font-bold px-1.5 py-0.5 rounded-md">
                        -{deal.discountPercent}%
                      </span>
                      {remaining <= 3 && remaining > 0 && (
                        <span className="text-[10px] bg-amber-50 text-amber-800 border border-amber-200 font-bold px-1.5 py-0.5 rounded-md inline-flex items-center gap-0.5">
                          <Flame className="w-2.5 h-2.5 text-amber-600" />
                          <span>{remaining} ta qoldi</span>
                        </span>
                      )}
                    </div>

                    {/* Controls row: Price alert + Cart + Book */}
                    <div className="flex items-center justify-between flex-wrap gap-2 mt-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          onToggleAlert(deal.id);
                          playSound('click');
                        }}
                        className={`text-[10px] font-bold flex items-center gap-1 px-2 py-1 rounded-full transition-colors cursor-pointer border ${
                          isAlertOn
                            ? 'bg-amber-50 text-amber-900 border-amber-200'
                            : 'bg-neutral-50 text-neutral-500 border-neutral-200'
                        }`}
                        title="Narx yanada arzonlashsa xabar berish"
                      >
                        {isAlertOn ? (
                          <Bell className="w-3 h-3 text-amber-600" />
                        ) : (
                          <BellOff className="w-3 h-3 text-neutral-400" />
                        )}
                        <span>{isAlertOn ? 'Narx xabari yoqilgan' : 'Narx xabari o\'chirilgan'}</span>
                      </button>

                      <div className="flex items-center gap-1.5">
                        {onAddToCart && (
                          <button
                            type="button"
                            onClick={() => {
                              onAddToCart(deal, 1);
                              playSound('claim');
                            }}
                            className="py-1.5 px-2.5 bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 font-bold rounded-xl text-[11px] transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <ShoppingBag className="w-3.5 h-3.5 text-amber-700" />
                            <span>Savatga</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onClaimCoupon(deal);
                            handleClose();
                          }}
                          className="py-1.5 px-3 bg-[#0C0D0E] hover:bg-neutral-800 text-white font-bold rounded-xl text-[11px] shadow-xs transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <Ticket className="w-3.5 h-3.5 text-amber-400" />
                          <span>Band qilish</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-3 bg-white border-t border-neutral-200 flex items-center justify-between gap-2">
          <div>
            {wishlistDeals.length > 0 && (
              confirmClear ? (
                <div className="inline-flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-2.5 py-1.5 rounded-xl text-[11px]">
                  <span className="font-bold text-rose-800">Barchasi o'chirilsinmi?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onClearWishlist();
                      setConfirmClear(false);
                    }}
                    className="px-2 py-0.5 bg-rose-600 text-white font-bold rounded-lg cursor-pointer"
                  >
                    Ha
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="px-1.5 py-0.5 text-neutral-600 font-semibold cursor-pointer"
                  >
                    Yo'q
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="py-2 px-3 text-rose-600 hover:bg-rose-50 font-semibold rounded-xl text-xs transition-colors cursor-pointer inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hammasini tozalash</span>
                </button>
              )
            )}
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="py-2 px-4 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-semibold rounded-xl text-xs transition-colors cursor-pointer"
          >
            Yopish
          </button>
        </div>
      </div>
    </div>
  );
};
