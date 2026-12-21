import React, { useState, useRef, useEffect } from 'react';
import { 
  Store, 
  PlusCircle, 
  Sparkles, 
  Zap, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  Copy, 
  Check, 
  Phone, 
  MapPin, 
  DollarSign, 
  MessageSquare,
  CreditCard,
  Banknote,
  Search,
  ShieldCheck,
  Tag,
  Shirt,
  Smartphone,
  Glasses,
  Watch,
  Tv,
  Utensils,
  Plus,
  Trash2,
  Image as ImageIcon,
  UploadCloud,
  X,
  Receipt,
  Package,
  Barcode,
  Building2,
  UserCheck
} from 'lucide-react';
import { Deal, Store as StoreType, Reservation, MonetizationTransaction, UserCard } from '../types';
import { UZBEKISTAN_REGIONS, CATEGORIES } from '../data/initialData';
import { playSound } from '../utils/sound';
import { PaymentModal } from './PaymentModal';

interface VendorViewProps {
  deals: Deal[];
  stores: StoreType[];
  reservations?: Reservation[];
  cards?: UserCard[];
  onDealCreated: (newDeal: Deal) => void;
  onUpdateDealStock?: (dealId: string, newTotalItems: number) => Promise<void>;
  onServicePurchased: (details: any, dealId?: string) => Promise<any>;
  onOpenChat: (deal: Deal) => void;
  onConfirmRedeemReservation?: (bookingCode: string) => Promise<boolean>;
}

const generateUzBarcode = () =>
  `47800${Math.floor(10000000 + Math.random() * 89999999)}`;

const SELLER_TYPE_LABELS: Record<'MChJ' | 'YaTT' | 'self_employed', string> = {
  MChJ: 'MChJ',
  YaTT: 'YaTT',
  self_employed: "O'zini o'zi band qilgan",
};

export const VendorView: React.FC<VendorViewProps> = ({
  deals,
  stores,
  reservations = [],
  cards = [],
  onDealCreated,
  onUpdateDealStock,
  onServicePurchased,
  onOpenChat,
  onConfirmRedeemReservation,
}) => {
  const [activeTab, setActiveTab] = useState<'create' | 'my_deals' | 'cashier' | 'services'>('create');
  
  // Seller Legal Status & Fulfillment Model
  const [sellerType, setSellerType] = useState<'MChJ' | 'YaTT' | 'self_employed'>(() => {
    try {
      const saved = localStorage.getItem('aksiyago_seller_type');
      if (saved === 'MChJ' || saved === 'YaTT' || saved === 'self_employed') return saved;
    } catch {}
    return 'YaTT';
  });
  const [fulfillmentModel, setFulfillmentModel] = useState<'FBO' | 'FBS'>('FBS');

  // New Deal Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [barcode, setBarcode] = useState(() => generateUzBarcode());
  const [category, setCategory] = useState('Kiyim');
  const [originalPrice, setOriginalPrice] = useState('450000');
  const [discountPrice, setDiscountPrice] = useState('220000');
  const [storeName, setStoreName] = useState('Zara & Men Style Toshkent');
  const [storePhone, setStorePhone] = useState('+998 90 321 45 67');
  const [storeAddress, setStoreAddress] = useState('Amir Temur shoh ko\'chasi, 42');
  const [region, setRegion] = useState('Toshkent shahri');
  const [district, setDistrict] = useState('Yunusobod');
  const [uploadedImage, setUploadedImage] = useState<string>('');
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [totalItems, setTotalItems] = useState('15');

  // Live Inventory Management ("Tovarlar (Qoldiqlar)")
  const [editingStockId, setEditingStockId] = useState<string | null>(null);
  const [stockInputVal, setStockInputVal] = useState<string>('');
  const [updatingStockId, setUpdatingStockId] = useState<string | null>(null);

  const handleSellerTypeChange = (nextType: 'MChJ' | 'YaTT' | 'self_employed') => {
    setSellerType(nextType);
    try {
      localStorage.setItem('aksiyago_seller_type', nextType);
    } catch {}
    playSound('click');
  };

  // SMS Gateway for Deal/E'lon posting
  const [isSmsModalOpen, setIsSmsModalOpen] = useState(false);
  const [smsProvider, setSmsProvider] = useState<'Eskiz.uz' | 'PlayMobile' | 'Firebase Auth'>('Eskiz.uz');
  const [smsDeliveryStatus, setSmsDeliveryStatus] = useState('DELIVRD');
  const [smsOtpCode, setSmsOtpCode] = useState('');
  const [smsCodeHint, setSmsCodeHint] = useState<string | null>(null);
  const [smsCountdown, setSmsCountdown] = useState(180);
  const [canResendSms, setCanResendSms] = useState(false);
  const [smsLoading, setSmsLoading] = useState(false);
  const [smsError, setSmsError] = useState('');

  // Monetization Payment Modal States
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentServiceType, setPaymentServiceType] = useState<'vip_top' | 'instant_push' | 'home_banner'>('vip_top');
  const [paymentTargetDealId, setPaymentTargetDealId] = useState<string | undefined>(undefined);
  const [transactions, setTransactions] = useState<MonetizationTransaction[]>([]);
  const [viewingReceipt, setViewingReceipt] = useState<any | null>(null);

  // Fetch transactions on mount & refresh
  const fetchTransactions = async () => {
    try {
      const res = await fetch('/api/monetization/transactions');
      if (res.ok) {
        const data = await res.json();
        setTransactions(data);
      }
    } catch (e) {
      console.warn('Error fetching transactions:', e);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, []);

  // Countdown timer for Vendor SMS
  useEffect(() => {
    let timer: any;
    if (isSmsModalOpen && smsCountdown > 0) {
      timer = setTimeout(() => setSmsCountdown((c) => c - 1), 1000);
    } else if (isSmsModalOpen && smsCountdown === 0) {
      setCanResendSms(true);
    }
    return () => clearTimeout(timer);
  }, [isSmsModalOpen, smsCountdown]);

  // Handle file upload from mobile gallery / computer
  const processImageFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setFormError('Faqat rasm fayllarini yuklash mumkin (JPG, PNG, WEBP)');
      playSound('pop');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setFormError('Rasm hajmi juda katta (maksimal 15 MB). Boshqa rasm tanlang.');
      playSound('pop');
      return;
    }

    setFormError('');
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        // Optimize using canvas to stay well under Firestore 1MB document limit
        const maxDim = 800;
        let width = img.width;
        let height = img.height;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL('image/jpeg', 0.75);
          setUploadedImage(compressed);
          playSound('click');
        } else {
          setUploadedImage(e.target?.result as string);
          playSound('click');
        }
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processImageFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processImageFile(file);
    }
  };

  const handleRemoveImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    setUploadedImage('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    playSound('pop');
  };

  // AI SMM Generator State
  const [generatingSmm, setGeneratingSmm] = useState(false);
  const [generatedSmmText, setGeneratedSmmText] = useState('');
  const [copiedSmm, setCopiedSmm] = useState(false);

  // Submitting Deal
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState(false);

  // Cashier Verification State
  const [cashierCodeInput, setCashierCodeInput] = useState('');
  const [cashierVerificationMessage, setCashierVerificationMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [cashierLoading, setCashierLoading] = useState(false);

  // Purchasing Monetization Service
  const [purchasing, setPurchasing] = useState(false);
  const [serviceMessage, setServiceMessage] = useState('');

  // AI SMM handler
  const handleGenerateSmm = async () => {
    if (!title) {
      setFormError('Iltimos, avval tovar yoki e\'lon nomini kiriting!');
      playSound('pop');
      return;
    }
    setFormError('');

    setGeneratingSmm(true);
    playSound('spin');

    try {
      const res = await fetch('/api/gemini/generate-smm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          originalPrice,
          discountPrice,
          category,
          storeName,
          region,
          district,
        }),
      });

      const data = await res.json();
      if (data.text) {
        setGeneratedSmmText(data.text);
        playSound('win');
      }
    } catch (err) {
      console.error('SMM matn yaratishda xatolik:', err);
    } finally {
      setGeneratingSmm(false);
    }
  };

  const handleCopySmm = () => {
    navigator.clipboard.writeText(generatedSmmText);
    setCopiedSmm(true);
    playSound('click');
    setTimeout(() => setCopiedSmm(false), 2000);
  };

  // Submit Deal Form - Step 1: Validate and initiate SMS OTP dispatch
  const handleSubmitDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !originalPrice || !discountPrice || !storePhone) {
      setFormError('Iltimos, barcha majburiy maydonlarni to\'ldiring!');
      playSound('pop');
      return;
    }
    if (!uploadedImage) {
      setFormError('Iltimos, mahsulot rasmini telefon yoki kompyuteringizdan yuklang (+ tugmasini bosing)!');
      playSound('pop');
      return;
    }

    const cleanPhone = storePhone.replace(/\D/g, '');
    if (cleanPhone.length < 9) {
      setFormError('Iltimos, do\'kon telefon raqamini to\'liq kiriting (+998 XX XXX-XX-XX)!');
      playSound('pop');
      return;
    }

    setFormError('');
    setSmsLoading(true);

    try {
      const res = await fetch('/api/sms/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneNumber: storePhone,
          purpose: 'deal_creation',
          provider: smsProvider,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setSmsCodeHint(data.code || '7777');
        setSmsDeliveryStatus(data.status || 'DELIVRD');
        setSmsCountdown(180);
        setCanResendSms(false);
        setIsSmsModalOpen(true);
        playSound('claim');
      } else {
        setFormError(data.error || 'SMS kod yuborishda xatolik yuz berdi.');
      }
    } catch {
      setFormError('SMS Gateway provayderi bilan aloqa o\'rnatilmadi.');
    } finally {
      setSmsLoading(false);
    }
  };

  // Step 5: Verify SMS OTP & publish deal to database
  const handleVerifyOtpAndPublishDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!smsOtpCode.trim()) {
      setSmsError('Iltimos, SMS orqali yuborilgan 4 xonali kodni kiriting!');
      playSound('pop');
      return;
    }

    setSmsError('');
    setSubmitting(true);

    try {
      // Verify OTP
      const verifyRes = await fetch('/api/sms/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneNumber: storePhone,
          code: smsOtpCode.trim(),
          purpose: 'deal_creation',
        }),
      });

      const verifyData = await verifyRes.json();
      if (!verifyRes.ok || !verifyData.verified) {
        setSmsError(verifyData.error || 'Tasdiqlash kodi noto\'g\'ri!');
        playSound('pop');
        setSubmitting(false);
        return;
      }

      // Publish deal
      const res = await fetch('/api/deals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description: description.trim() || `${title} — ChaqmoqGo platformasidagi chegirmali mahsulot.`,
          barcode: barcode.trim() || generateUzBarcode(),
          fulfillmentModel,
          sellerType,
          originalPrice,
          discountPrice,
          savedFoodKg: 1,
          category,
          imageUrl: uploadedImage,
          storeName,
          storePhone,
          storeAddress,
          region,
          district,
          totalItems: Number(totalItems) || 10,
          lat: 41.3111,
          lng: 69.2797,
        }),
      });

      if (res.ok) {
        const created = await res.json();
        await onDealCreated(created);
        setIsSmsModalOpen(false);
        setSubmitSuccess(true);
        setTitle('');
        setDescription('');
        setBarcode(generateUzBarcode());
        setUploadedImage('');
        setSmsOtpCode('');
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
        playSound('win');
        setTimeout(() => {
          setSubmitSuccess(false);
          setActiveTab('my_deals');
        }, 1800);
      } else {
        const errData = await res.json().catch(() => ({}));
        setSmsError(errData.error || 'E\'lonni joylashda xatolik yuz berdi. Barcha maydonlarni tekshiring.');
        playSound('pop');
      }
    } catch (err) {
      setSmsError('E\'lonni joylashda xatolik yuz berdi. Qaytadan urinib ko\'ring.');
    } finally {
      setSubmitting(false);
    }
  };

  // Cashier Verify Handler
  const handleCashierVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = cashierCodeInput.trim().toUpperCase();
    if (!code) return;

    setCashierLoading(true);
    setCashierVerificationMessage(null);

    if (onConfirmRedeemReservation) {
      const success = await onConfirmRedeemReservation(code);
      if (success) {
        setCashierVerificationMessage({
          text: `Kod «${code}» tasdiqlandi! To'lov muvaffaqiyatli qabul qilindi va mahsulot xaridorga topshirildi.`,
          type: 'success',
        });
        playSound('win');
        setCashierCodeInput('');
      } else {
        setCashierVerificationMessage({
          text: `«${code}» kodi bo'yicha faol bron topilmadi yoki allaqachon foydalanilgan.`,
          type: 'error',
        });
        playSound('pop');
      }
    }
    setCashierLoading(false);
  };

  // Open Monetization Payment Gateway Modal
  const handleOpenPayment = (service: 'vip_top' | 'instant_push' | 'home_banner', dealId?: string) => {
    setPaymentServiceType(service);
    setPaymentTargetDealId(dealId);
    setIsPaymentModalOpen(true);
    playSound('click');
  };

  // Confirm Payment from Modal with full transaction persistence
  const handleConfirmPaymentFromModal = async (details: any) => {
    try {
      const res = await onServicePurchased(details);
      await fetchTransactions();
      playSound('win');
      setServiceMessage(`«${details.serviceType === 'vip_top' ? 'VIP Top Status' : details.serviceType === 'instant_push' ? 'Tezkor Push-Xabar' : 'Asosiy Sahifa Banneri'}» xizmatingiz muvaffaqiyatli faollashtirildi!`);
      setTimeout(() => setServiceMessage(''), 5000);
      return res;
    } catch (err: any) {
      console.error('Xizmat to\'lashda xatolik:', err);
      throw err;
    }
  };

  // Purchase Monetization Service (legacy fallback)
  const handleBuyService = async (serviceType: string, dealId?: string) => {
    handleOpenPayment(serviceType as any, dealId);
  };

  const myDeals = deals.filter(
    (d) =>
      d.storeName === storeName ||
      d.storePhone === storePhone ||
      d.storeId === 'store-vendor-custom' ||
      d.storeId === 'store-1'
  );

  return (
    <div className="space-y-6 pb-16">
      {/* Top Store Info Card */}
      <div className="bg-gradient-to-r from-[#0C0D0E] via-neutral-900 to-stone-950 border border-[#D9B382]/30 text-white rounded-3xl p-6 shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-[#D9B382]/30 flex items-center justify-center text-amber-400">
            <Store className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-extrabold text-white">{storeName}</h2>
              <span className="bg-amber-500/20 text-amber-300 text-[11px] font-bold px-2 py-0.5 rounded-full border border-amber-400/30">
                Hamkor Do'kon
              </span>
              <span className="bg-[#D9B382]/20 text-[#D9B382] text-[11px] font-bold px-2 py-0.5 rounded-full border border-[#D9B382]/30">
                {SELLER_TYPE_LABELS[sellerType]}
              </span>
            </div>
            <p className="text-xs text-neutral-300 mt-1 flex items-center gap-2 flex-wrap">
              <span>📍 {region}, {district} ({storeAddress})</span>
              <span>•</span>
              <span>📞 {storePhone}</span>
            </p>
          </div>
        </div>

        {/* Quick stats */}
        <div className="flex items-center gap-3">
          <div className="bg-white/5 border border-white/10 rounded-xl px-3.5 py-2 text-center">
            <span className="text-[10px] text-neutral-400 block">Tovarlar soni</span>
            <span className="text-base font-extrabold text-white tabular-nums">{myDeals.length} ta</span>
          </div>
          <div className="bg-white/5 border border-white/10 rounded-xl px-3.5 py-2 text-center">
            <span className="text-[10px] text-neutral-400 block">To'lov: Karta / Olganda</span>
            <span className="text-base font-extrabold text-amber-400">Faol</span>
          </div>
        </div>
      </div>

      {/* Tabs navigation */}
      <div className="flex items-center gap-2 border-b border-neutral-200 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('create')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
            activeTab === 'create'
              ? 'bg-[#0C0D0E] text-white shadow-xs'
              : 'bg-white text-neutral-600 hover:bg-neutral-100 border border-neutral-200'
          }`}
        >
          <PlusCircle className="w-4 h-4 text-amber-500" />
          <span>Mahsulot Kartochkasi Qo'shish</span>
        </button>

        <button
          onClick={() => setActiveTab('my_deals')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
            activeTab === 'my_deals'
              ? 'bg-[#0C0D0E] text-white shadow-xs'
              : 'bg-white text-neutral-600 hover:bg-neutral-100 border border-neutral-200'
          }`}
        >
          <Package className="w-4 h-4 text-amber-500" />
          <span>Tovarlar (Qoldiqlar) ({myDeals.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('cashier')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
            activeTab === 'cashier'
              ? 'bg-[#0C0D0E] text-white shadow-xs'
              : 'bg-neutral-100 text-neutral-900 hover:bg-neutral-200 border border-neutral-200'
          }`}
        >
          <ShieldCheck className="w-4 h-4 text-amber-500" />
          <span>Kassir: Bronni Tekshirish</span>
        </button>

        <button
          onClick={() => setActiveTab('services')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
            activeTab === 'services'
              ? 'bg-amber-600 text-white shadow-xs'
              : 'bg-amber-50 text-amber-900 hover:bg-amber-100 border border-amber-200'
          }`}
        >
          <Sparkles className="w-4 h-4 text-amber-500" />
          <span>Pullik Xizmatlar (VIP)</span>
        </button>
      </div>

      {/* Service feedback */}
      {serviceMessage && (
        <div className="bg-emerald-100 border border-emerald-300 text-emerald-900 rounded-2xl p-4 text-xs font-bold flex items-center gap-2 animate-fade-in">
          <CheckCircle2 className="w-5 h-5 text-emerald-700" />
          <span>{serviceMessage}</span>
        </div>
      )}

      {/* TAB 1: Create Deal Form + AI SMM Post Generator */}
      {activeTab === 'create' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Form Column */}
          <div className="lg:col-span-7 bg-white rounded-3xl p-6 shadow-xs border border-slate-200">
            <div className="mb-5">
              <h3 className="text-lg font-extrabold text-slate-900">
                Yangi Chegirmali E'lon Joylashtirish
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Kiyim-kechak, telefon, soat, maishiy texnika yoki taomlar aksiyasini e'lon qiling
              </p>
            </div>

            {formError && (
              <div className="mb-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-3 text-xs font-semibold flex items-center justify-between">
                <span>{formError}</span>
                <button type="button" onClick={() => setFormError('')} className="text-rose-500 hover:text-rose-700 font-bold ml-2">✕</button>
              </div>
            )}

            {submitSuccess ? (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-8 text-center space-y-2">
                <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                <h4 className="text-base font-extrabold text-emerald-950">
                  E'loningiz tekshiruvga yuborildi!
                </h4>
                <p className="text-xs text-emerald-700">
                  E'lon Super Admin paneliga tekshiruvga tushdi. Admin tasdiqlaganidan so'ng darhol saytda barcha xaridorlarga ko'rinadi.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmitDeal} className="space-y-4 text-xs">
                {/* 1. Ro'yxatdan o'tish (Sotuvchi maqomi) */}
                <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-neutral-800 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-amber-600" />
                      <span>1. Ro‘yxatdan o‘tish maqomi:</span>
                    </span>
                    <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md">
                      Soliq shakli
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'MChJ', label: 'MChJ', sub: 'Yuridik shaxs' },
                        { id: 'YaTT', label: 'YaTT', sub: 'Yakka tadbirkor' },
                        { id: 'self_employed', label: "O'zini o'zi band", sub: 'Jismoniy shaxs' },
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => handleSellerTypeChange(st.id)}
                        className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                          sellerType === st.id
                            ? 'bg-[#0C0D0E] text-white border-[#0C0D0E] shadow-xs'
                            : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                        }`}
                      >
                        <div className="font-extrabold text-[11px] flex items-center gap-1">
                          <UserCheck className={`w-3 h-3 shrink-0 ${sellerType === st.id ? 'text-amber-400' : ''}`} />
                          <span className="truncate">{st.label}</span>
                        </div>
                        <div
                          className={`text-[10px] mt-0.5 truncate ${
                            sellerType === st.id ? 'text-amber-300' : 'text-neutral-400'
                          }`}
                        >
                          {st.sub}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. Mahsulot kartochkasi: Title, Description, Barcode */}
                <div className="space-y-3 bg-white border border-neutral-200 rounded-2xl p-3.5">
                  <div className="font-extrabold text-neutral-800 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-amber-600" />
                    <span>2. Mahsulot kartochkasi ma'lumotlari:</span>
                  </div>

                  <div>
                    <label className="block font-bold text-neutral-700 mb-1">
                      Mahsulot nomi *
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Masalan: Erkaklar qishki issiq kurtkasi yoki Smartfon zaryadlagichi"
                      className="w-full bg-neutral-50 border border-neutral-200 rounded-xl p-3 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white"
                      required
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-neutral-700 mb-1">
                      Mahsulot tavsifi
                    </label>
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Xususiyatlari, materiali, o'lchami va kafolati haqida qisqacha ma'lumot..."
                      className="w-full bg-neutral-50 border border-neutral-200 rounded-xl p-2.5 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white resize-none"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-neutral-700 mb-1 flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        <Barcode className="w-3.5 h-3.5 text-amber-600" />
                        <span>Shtrix-kod (Barcode) *</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setBarcode(generateUzBarcode());
                          playSound('click');
                        }}
                        className="text-[11px] font-bold text-amber-700 hover:underline cursor-pointer"
                      >
                        Yangi generatsiya
                      </button>
                    </label>
                    <input
                      type="text"
                      value={barcode}
                      onChange={(e) => setBarcode(e.target.value.replace(/\s+/g, ''))}
                      placeholder="4780012345678"
                      className="w-full bg-neutral-50 border border-neutral-200 rounded-xl p-2.5 font-mono font-bold text-neutral-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white"
                      required
                    />
                  </div>
                </div>

                {/* 3. Ishlash sxemasini tanlash (FBO vs FBS) */}
                <div className="bg-amber-50/40 border border-amber-200/80 rounded-2xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between flex-wrap gap-1">
                    <span className="font-extrabold text-neutral-900 flex items-center gap-1.5">
                      <Package className="w-3.5 h-3.5 text-amber-600" />
                      <span>3. Ishlash sxemasi (Qoldiq nazorati):</span>
                    </span>
                    <span className="text-[10px] font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded-md">
                      Topshirish punkti hali yo'q — do'kondan / kuryer
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setFulfillmentModel('FBS');
                        playSound('click');
                      }}
                      className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                        fulfillmentModel === 'FBS'
                          ? 'bg-white border-[#0C0D0E] shadow-xs ring-2 ring-amber-500/20'
                          : 'bg-white/70 border-neutral-200 hover:border-amber-400'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-black text-neutral-900">FBS — O'z omboringizdan</span>
                        {fulfillmentModel === 'FBS' && (
                          <span className="text-[10px] font-black bg-[#0C0D0E] text-amber-400 px-2 py-0.5 rounded-full">
                            Tavsiya
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-neutral-600 leading-relaxed">
                        Mahsulot do'koningizda turadi. Sotuv bo'lgan sari soni ayirilib boradi, qoldiq <strong>0</strong> ga tushganda vitrinadan <strong>avtomatik yashiriladi</strong>.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setFulfillmentModel('FBO');
                        playSound('click');
                      }}
                      className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                        fulfillmentModel === 'FBO'
                          ? 'bg-white border-[#0C0D0E] shadow-xs ring-2 ring-amber-500/20'
                          : 'bg-white/70 border-neutral-200 hover:border-amber-400'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-black text-neutral-900">FBO — Avtomatik nazorat</span>
                        {fulfillmentModel === 'FBO' && (
                          <span className="text-[10px] font-black bg-[#0C0D0E] text-amber-400 px-2 py-0.5 rounded-full">
                            Faol
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-neutral-600 leading-relaxed">
                        Kiritilgan son bazada saqlanadi. Har xaridda 1 tadan kamayadi, <strong>0 ta</strong> qolgan zahoti <strong>"Sotuvda yo'q"</strong> chiqadi va buyurtma to'xtaydi.
                      </p>
                    </button>
                  </div>
                </div>

                {/* Category & Quantity */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-neutral-700 mb-1">
                      Toifa *
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full bg-neutral-50 border border-neutral-200 rounded-xl p-3 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
                    >
                      {CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-neutral-700 mb-1">
                      {fulfillmentModel === 'FBO'
                        ? 'Ombordagi soni (dona) *'
                        : "O'z omboringizdagi soni (dona) *"}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={totalItems}
                      onChange={(e) => setTotalItems(e.target.value)}
                      className="w-full bg-neutral-50 border border-neutral-200 rounded-xl p-3 text-neutral-900 font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 tabular-nums"
                      required
                    />
                  </div>
                </div>

                {/* Pricing: Original & Discount */}
                <div className="grid grid-cols-2 gap-3 bg-amber-50/50 p-3.5 rounded-2xl border border-amber-200/70">
                  <div>
                    <label className="block font-bold text-neutral-700 mb-1">
                      Asl narxi (so'm) *
                    </label>
                    <input
                      type="number"
                      value={originalPrice}
                      onChange={(e) => setOriginalPrice(e.target.value)}
                      className="w-full bg-white border border-neutral-200 rounded-xl p-2.5 text-neutral-900 font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 tabular-nums"
                      required
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-amber-900 mb-1">
                      Chegirmali narx (so'm) *
                    </label>
                    <input
                      type="number"
                      value={discountPrice}
                      onChange={(e) => setDiscountPrice(e.target.value)}
                      className="w-full bg-white border border-amber-400 rounded-xl p-2.5 text-neutral-950 font-extrabold focus:outline-none focus:ring-2 focus:ring-amber-500 tabular-nums"
                      required
                    />
                  </div>

                  <div className="col-span-2 flex items-center justify-between text-xs">
                    <span className="font-bold text-neutral-600 tabular-nums">
                      Mijoz tejaydigan summa: {(Number(originalPrice) - Number(discountPrice)).toLocaleString()} so'm
                    </span>
                    <span className="text-xs font-extrabold text-amber-800 bg-amber-100 px-2.5 py-1 rounded-lg tabular-nums">
                      Chegirma: {Math.max(0, Math.round(((Number(originalPrice) - Number(discountPrice)) / Number(originalPrice)) * 100))}%
                    </span>
                  </div>
                </div>

                {/* Region & District Selection */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-neutral-700 mb-1">
                      Viloyat / Shahar *
                    </label>
                    <select
                      value={region}
                      onChange={(e) => setRegion(e.target.value)}
                      className="w-full bg-neutral-50 border border-neutral-200 rounded-xl p-3 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    >
                      {UZBEKISTAN_REGIONS.filter((r) => r !== 'Barcha viloyatlar').map((r) => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-neutral-700 mb-1">
                      Tuman yoki Shaxar *
                    </label>
                    <input
                      type="text"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      placeholder="Masalan: Yunusobod tumani"
                      className="w-full bg-neutral-50 border border-neutral-200 rounded-xl p-3 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      required
                    />
                  </div>
                </div>

                {/* Phone & Address */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-neutral-700 mb-1 flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-amber-600" />
                      <span>Bog'lanish Telefoni *</span>
                    </label>
                    <input
                      type="text"
                      value={storePhone}
                      onChange={(e) => setStorePhone(e.target.value)}
                      placeholder="+998 90 123 45 67"
                      className="w-full bg-neutral-50 border border-neutral-200 rounded-xl p-3 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-neutral-700 mb-1 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-amber-600" />
                      <span>Do'kon Manzili *</span>
                    </label>
                    <input
                      type="text"
                      value={storeAddress}
                      onChange={(e) => setStoreAddress(e.target.value)}
                      placeholder="Amir Temur shoh ko'chasi, 42"
                      className="w-full bg-neutral-50 border border-neutral-200 rounded-xl p-3 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      required
                    />
                  </div>
                </div>

                {/* Payment methods accepted */}
                <div className="bg-neutral-50 p-3 rounded-xl border border-neutral-200">
                  <span className="block font-bold text-neutral-700 mb-1.5">Qabul qilinadigan to'lov turlari:</span>
                  <div className="flex items-center gap-4 text-xs">
                    <label className="flex items-center gap-1.5 font-semibold text-neutral-800">
                      <input type="checkbox" defaultChecked disabled className="rounded text-amber-600" />
                      <span>💵 Naqd pulda</span>
                    </label>
                    <label className="flex items-center gap-1.5 font-semibold text-neutral-800">
                      <input type="checkbox" defaultChecked disabled className="rounded text-amber-600" />
                      <span>💳 Karta orqali (Uzcard / Humo)</span>
                    </label>
                  </div>
                </div>

                {/* Mahsulot Rasmi — Kvadrat Upload Dizayn */}
                <div>
                  <label className="block font-bold text-neutral-700 mb-1.5 flex items-center justify-between">
                    <span>Mahsulot Rasmi *</span>
                    {uploadedImage && (
                      <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        ✓ Rasm yuklandi
                      </span>
                    )}
                  </label>

                  {/* Hidden file input for phone gallery or computer */}
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />

                  {/* Kvadrat Dizayn (Square Box) with + in the middle */}
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    className={`relative w-44 h-44 sm:w-52 sm:h-52 aspect-square rounded-3xl cursor-pointer border-2 transition-all duration-200 flex flex-col items-center justify-center overflow-hidden group select-none shadow-xs ${
                      uploadedImage
                        ? 'border-[#0C0D0E] bg-neutral-900 shadow-md ring-2 ring-amber-500/20'
                        : isDragging
                        ? 'border-amber-600 bg-amber-100/70 scale-102 border-dashed'
                        : 'border-dashed border-neutral-300 hover:border-amber-500 bg-neutral-50 hover:bg-amber-50/40'
                    }`}
                  >
                    {uploadedImage ? (
                      <>
                        {/* Image Preview */}
                        <img
                          src={uploadedImage}
                          alt="Tanlangan mahsulot rasmi"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />

                        {/* Hover Overlay */}
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white p-3 text-center">
                          <div className="w-10 h-10 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center mb-1 text-white">
                            <Plus className="w-6 h-6 stroke-[2.5]" />
                          </div>
                          <span className="text-xs font-bold">Rasmni almashtirish</span>
                          <span className="text-[10px] text-white/85">Galereyadan yangisini tanlash</span>
                        </div>

                        {/* Remove Image Button */}
                        <button
                          type="button"
                          onClick={handleRemoveImage}
                          title="Rasmni o'chirish"
                          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-rose-600/90 hover:bg-rose-700 text-white flex items-center justify-center shadow-lg transition-transform hover:scale-110 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <div className="flex flex-col items-center justify-center p-4 text-center">
                        {/* Big + in circle center */}
                        <div className="w-14 h-14 rounded-2xl bg-[#0C0D0E] group-hover:bg-amber-600 text-amber-400 group-hover:text-white flex items-center justify-center shadow-md group-hover:scale-110 transition-all mb-2.5">
                          <Plus className="w-8 h-8 stroke-[3]" />
                        </div>

                        <span className="text-xs font-extrabold text-neutral-800 group-hover:text-amber-700 transition-colors">
                          Rasm qo'shish
                        </span>
                        <span className="text-[11px] text-neutral-500 mt-1 leading-tight max-w-[170px]">
                          Galereya yoki kompyuterdan tanlash uchun bosing
                        </span>
                        <span className="mt-2 text-[10px] font-bold text-amber-800 bg-amber-100/70 px-2 py-0.5 rounded-full">
                          + Tanlash
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Submit button with SMS Gateway integration */}
                <button
                  type="submit"
                  disabled={submitting || smsLoading}
                  className="w-full py-3.5 bg-[#0C0D0E] hover:bg-neutral-800 text-white rounded-2xl font-black text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {smsLoading ? (
                    <span>SMS kod yuborilmoqda...</span>
                  ) : (
                    <>
                      <Zap className="w-4 h-4 text-amber-400 fill-amber-400" />
                      <span>E'lonni SMS orqali Tasdiqlash va Joylash</span>
                    </>
                  )}
                </button>
              </form>
            )}

            {/* Vendor Deal SMS Verification Modal */}
            {isSmsModalOpen && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-3 sm:p-4 animate-fadeIn">
                <div className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-neutral-100 space-y-4">
                  <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
                        📱
                      </div>
                      <div>
                        <h4 className="font-black text-sm text-neutral-900">E'lonni SMS Tasdiqlash</h4>
                        <p className="text-[11px] text-neutral-500">SMS Gateway orqali tekshirish</p>
                      </div>
                    </div>
                    <button
                      onClick={() => setIsSmsModalOpen(false)}
                      className="p-1 rounded-full text-neutral-400 hover:text-neutral-700 cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* SMS Gateway Provider Selection */}
                  <div className="bg-neutral-50 p-2.5 rounded-2xl border border-neutral-200 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-neutral-700">
                      <span>SMS Gateway Provayderi:</span>
                      <span className="text-[10px] text-amber-800 bg-amber-100/70 px-2 py-0.5 rounded-md font-semibold">
                        O'zbekiston Shlyuzi
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['Eskiz.uz', 'PlayMobile', 'Firebase Auth'] as const).map((prov) => (
                        <button
                          key={prov}
                          type="button"
                          onClick={() => setSmsProvider(prov)}
                          className={`py-1 px-2 rounded-xl text-[10px] font-bold border transition-all text-center ${
                            smsProvider === prov
                              ? 'bg-[#0C0D0E] text-white border-[#0C0D0E] shadow-xs'
                              : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-100'
                          }`}
                        >
                          {prov}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Simulated Incoming SMS notification */}
                  {smsCodeHint && (
                    <div className="bg-[#0C0D0E] text-white rounded-2xl p-3 border border-[#D9B382]/30 shadow-md flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] text-amber-300 font-bold">
                          {smsProvider} • Status: {smsDeliveryStatus}
                        </div>
                        <p className="text-xs font-bold text-white truncate">
                          E'lon kodi: <span className="text-amber-400 font-mono font-black text-sm">{smsCodeHint}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSmsOtpCode(smsCodeHint)}
                        className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-neutral-950 text-[10px] font-black rounded-lg cursor-pointer shrink-0"
                      >
                        Kiritish
                      </button>
                    </div>
                  )}

                  <p className="text-xs text-neutral-600 text-center">
                    Tasdiqlash kodi do'kon raqamingiz <strong className="text-neutral-900 font-bold">{storePhone}</strong> ga yuborildi.
                  </p>

                  {smsError && (
                    <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-semibold flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{smsError}</span>
                    </div>
                  )}

                  {/* 4 Digit OTP Code input */}
                  <div>
                    <label className="block text-center text-xs font-bold text-neutral-700 mb-1.5">
                      4 xonali SMS kodni kiriting:
                    </label>
                    <input
                      type="text"
                      maxLength={4}
                      value={smsOtpCode}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '').slice(0, 4);
                        setSmsOtpCode(val);
                        setSmsError('');
                      }}
                      placeholder="••••"
                      autoFocus
                      className="w-48 mx-auto block bg-neutral-50 border-2 border-[#0C0D0E] focus:border-amber-600 rounded-2xl p-3 text-center text-2xl font-mono font-black tracking-widest text-neutral-900 focus:outline-none focus:ring-4 focus:ring-amber-500/20 shadow-xs"
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-neutral-500 px-1">
                    <span>Muddati: {Math.floor(smsCountdown / 60)}:{String(smsCountdown % 60).padStart(2, '0')}</span>
                    {canResendSms ? (
                      <button
                        type="button"
                        onClick={handleSubmitDeal}
                        className="text-amber-700 hover:text-amber-900 font-bold underline cursor-pointer"
                      >
                        Qayta yuborish
                      </button>
                    ) : (
                      <span>Kodni kutish</span>
                    )}
                  </div>

                  <div className="space-y-2 pt-2">
                    <button
                      type="button"
                      onClick={handleVerifyOtpAndPublishDeal}
                      disabled={submitting || smsOtpCode.length < 4}
                      className="w-full py-3 bg-[#0C0D0E] hover:bg-neutral-800 text-white rounded-xl font-black text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {submitting ? (
                        <span>Tekshirilmoqda va Saqlanmoqda...</span>
                      ) : (
                        <>
                          <ShieldCheck className="w-4 h-4 text-amber-400" />
                          <span>Kodni Tasdiqlash va E'lonni Joylash</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsSmsModalOpen(false)}
                      className="w-full py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-xl font-semibold text-xs transition-colors cursor-pointer"
                    >
                      Bekor qilish
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* AI SMM Generator Assistant */}
          <div className="lg:col-span-5 bg-gradient-to-br from-amber-50 to-orange-50 rounded-3xl p-6 border border-amber-200 shadow-xs flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center gap-2 text-amber-900 font-extrabold text-sm mb-1">
                <Sparkles className="w-4 h-4 text-amber-600" />
                <span>AI Telegram / Instagram SMM Yordamchisi</span>
              </div>
              <p className="text-xs text-amber-900/80 leading-relaxed">
                Gemini AI e'loningiz uchun Telegram kanalingizga yoki Instagram sahifangizga mos chiroyli, jozibador reklama postini bir zumda tayyorlab beradi.
              </p>

              <button
                type="button"
                onClick={handleGenerateSmm}
                disabled={generatingSmm}
                className="mt-4 w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                {generatingSmm ? (
                  <span>AI Post Yozmoqda...</span>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Telegram Post Matnini Generatsiya Qilish</span>
                  </>
                )}
              </button>

              {generatedSmmText && (
                <div className="mt-4 bg-white rounded-2xl p-4 border border-amber-200 shadow-xs space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-500 border-b border-slate-100 pb-2">
                    <span className="font-bold text-slate-800">Tayyor reklama posti:</span>
                    <button
                      onClick={handleCopySmm}
                      className="text-amber-700 hover:text-amber-900 font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      {copiedSmm ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-700">Nusxalandi!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Nusxa olish</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-xs text-slate-800 whitespace-pre-line leading-relaxed font-mono">
                    {generatedSmmText}
                  </p>
                </div>
              )}
            </div>

            <div className="bg-amber-100/60 rounded-2xl p-3 text-[11px] text-amber-900">
              💡 <strong>Maslahat:</strong> Chegirma 40% dan yuqori bo'lgan mahsulotlar 3 barobar tezroq xarid qilinadi!
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Tovarlar (Qoldiqlar) — Live Inventory Tracking */}
      {activeTab === 'my_deals' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="font-extrabold text-base text-slate-900">
                Tovarlar (Qoldiqlar) ({myDeals.length})
              </h3>
              <p className="text-xs text-slate-500">
                Jonli qoldiq nazorati: har xaridda soni kamayadi, 0 ta qolganida "Sotuvda yo'q" bo'lib vitrinadan yashiriladi
              </p>
            </div>
            <button
              onClick={() => setActiveTab('create')}
              className="px-3.5 py-2 bg-[#0C0D0E] hover:bg-neutral-800 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5 text-amber-400" />
              <span>Yangi mahsulot</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {myDeals.map((deal) => {
              const totalStock = deal.totalItems || deal.totalCoupons || 10;
              const soldCount = deal.claimedCoupons || 0;
              const remainingStock = Math.max(0, totalStock - soldCount);
              const isOutOfStock = remainingStock <= 0;
              const isLowStock = remainingStock > 0 && remainingStock <= 3;
              const stockPercent = Math.min(100, Math.round((remainingStock / Math.max(1, totalStock)) * 100));
              const model = deal.fulfillmentModel || 'FBS';
              const isEditingThis = editingStockId === deal.id;
              const isSavingThis = updatingStockId === deal.id;

              return (
                <div
                  key={deal.id}
                  className={`bg-white rounded-2xl border p-4 shadow-xs flex flex-col justify-between space-y-3 ${
                    isOutOfStock ? 'border-rose-300 bg-rose-50/20' : 'border-slate-200'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1.5 mb-2 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
                            deal.status === 'active'
                              ? 'bg-emerald-100 text-emerald-800'
                              : deal.status === 'pending_review'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {deal.status === 'active'
                            ? 'Faol'
                            : deal.status === 'pending_review'
                            ? 'Moderatsiyada'
                            : 'Rad etilgan'}
                        </span>

                        <span className="text-[10px] font-extrabold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md border border-slate-200">
                          {model}
                        </span>
                      </div>

                      {deal.isVipTop && (
                        <span className="text-[10px] font-bold bg-amber-400 text-slate-950 px-2 py-0.5 rounded">
                          VIP TOP
                        </span>
                      )}
                    </div>

                    <h4 className="font-extrabold text-sm text-slate-900 line-clamp-1">
                      {deal.title}
                    </h4>

                    {deal.barcode && (
                      <div className="text-[10px] font-mono text-slate-500 mt-0.5 flex items-center gap-1">
                        <Barcode className="w-3 h-3 text-slate-400" />
                        <span>{deal.barcode}</span>
                      </div>
                    )}

                    <p className="text-xs text-neutral-900 font-extrabold mt-1 tabular-nums">
                      {deal.discountPrice.toLocaleString()} so'm{' '}
                      <span className="text-neutral-400 line-through text-[11px] font-normal">
                        {deal.originalPrice.toLocaleString()} so'm
                      </span>
                    </p>
                  </div>

                  {/* Live Stock Tracking Section */}
                  <div className="bg-neutral-50 border border-neutral-200/80 rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-neutral-700">Ombor qoldig'i:</span>
                      {isOutOfStock ? (
                        <span className="bg-rose-600 text-white font-black text-[10px] px-2 py-0.5 rounded-full">
                          Sotuvda yo'q (0 dona)
                        </span>
                      ) : isLowStock ? (
                        <span className="bg-amber-500 text-neutral-950 font-black text-[10px] px-2 py-0.5 rounded-full">
                          Kam qoldi: {remainingStock} dona
                        </span>
                      ) : (
                        <span className="bg-emerald-100 text-emerald-900 font-extrabold text-[10px] px-2 py-0.5 rounded-full">
                          Qoldiq: {remainingStock} dona
                        </span>
                      )}
                    </div>

                    <div className="w-full h-1.5 bg-neutral-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isOutOfStock
                            ? 'bg-rose-500'
                            : isLowStock
                            ? 'bg-amber-600'
                            : 'bg-[#0C0D0E]'
                        }`}
                        style={{ width: `${stockPercent}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-neutral-500 font-medium tabular-nums">
                      <span>Jami: <strong className="text-neutral-800">{totalStock}</strong></span>
                      <span>Sotildi/Band: <strong className="text-neutral-800">{soldCount}</strong></span>
                      <span>Qoldi: <strong className={isOutOfStock ? 'text-rose-600' : 'text-amber-700'}>{remainingStock}</strong></span>
                    </div>

                    {isOutOfStock && (
                      <p className="text-[10px] text-rose-700 font-semibold leading-snug">
                        Vitrinadan avtomatik yashirilgan. Qayta chiqarish uchun ombor sonini oshiring.
                      </p>
                    )}

                    {/* Quick Restock / Edit Stock Controls */}
                    {onUpdateDealStock && (
                      <div className="pt-1.5 border-t border-neutral-200/70">
                        {isEditingThis ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={soldCount}
                              value={stockInputVal}
                              onChange={(e) => setStockInputVal(e.target.value)}
                              className="w-20 bg-white border border-amber-500 rounded-lg px-2 py-1 text-xs font-bold text-neutral-900 focus:outline-none tabular-nums"
                            />
                            <button
                              type="button"
                              disabled={isSavingThis}
                              onClick={async () => {
                                const parsed = Math.max(soldCount, parseInt(stockInputVal, 10) || totalStock);
                                setUpdatingStockId(deal.id);
                                await onUpdateDealStock(deal.id, parsed);
                                setUpdatingStockId(null);
                                setEditingStockId(null);
                              }}
                              className="px-2.5 py-1 bg-[#0C0D0E] hover:bg-neutral-800 text-white text-[10px] font-bold rounded-lg cursor-pointer"
                            >
                              {isSavingThis ? '...' : 'Saqlash'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingStockId(null)}
                              className="px-2 py-1 bg-neutral-200 text-neutral-700 text-[10px] font-bold rounded-lg cursor-pointer"
                            >
                              Bekor
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isSavingThis}
                                onClick={async () => {
                                  setUpdatingStockId(deal.id);
                                  await onUpdateDealStock(deal.id, totalStock + 1);
                                  setUpdatingStockId(null);
                                }}
                                className="px-2 py-1 bg-white hover:bg-amber-50 border border-neutral-200 text-neutral-900 rounded-lg text-[10px] font-extrabold cursor-pointer"
                              >
                                +1 dona
                              </button>
                              <button
                                type="button"
                                disabled={isSavingThis}
                                onClick={async () => {
                                  setUpdatingStockId(deal.id);
                                  await onUpdateDealStock(deal.id, totalStock + 5);
                                  setUpdatingStockId(null);
                                }}
                                className="px-2 py-1 bg-white hover:bg-amber-50 border border-neutral-200 text-neutral-900 rounded-lg text-[10px] font-extrabold cursor-pointer"
                              >
                                +5 dona
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingStockId(deal.id);
                                setStockInputVal(String(totalStock));
                              }}
                              className="text-[10px] font-bold text-neutral-600 hover:text-amber-700 underline cursor-pointer"
                            >
                              Tahrirlash
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-neutral-100 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-neutral-500 text-[11px]">
                        Xaridor savollari:
                      </span>

                      <button
                        onClick={() => onOpenChat(deal)}
                        className="p-1.5 px-2 bg-neutral-100 hover:bg-amber-50 text-neutral-700 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        title="Xaridorlar savollari"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Chat</span>
                      </button>
                    </div>

                    {/* Monetization Actions for this deal */}
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      {deal.isVipTop ? (
                        <div className="col-span-1 bg-amber-100 text-amber-950 font-black text-[10px] py-1.5 px-2 rounded-xl flex items-center justify-center gap-1 shadow-2xs border border-amber-300">
                          <Sparkles className="w-3 h-3 text-amber-600 shrink-0" />
                          <span>VIP Top Faol</span>
                        </div>
                      ) : (
                        <button
                          onClick={() => handleOpenPayment('vip_top', deal.id)}
                          className="col-span-1 bg-amber-500 hover:bg-amber-600 active:scale-95 text-slate-950 font-black text-[10px] py-1.5 px-2 rounded-xl flex items-center justify-center gap-1 shadow-xs transition-transform cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3 shrink-0" />
                          <span>VIP (20,000 so'm)</span>
                        </button>
                      )}

                      <button
                        onClick={() => handleOpenPayment('instant_push', deal.id)}
                        className="col-span-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 active:scale-95 font-bold text-[10px] py-1.5 px-2 rounded-xl flex items-center justify-center gap-1 transition-transform cursor-pointer"
                      >
                        <Zap className="w-3 h-3 text-rose-600 shrink-0" />
                        <span>Push (10k)</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: Cashier Reservation Verification */}
      {activeTab === 'cashier' && (
        <div className="max-w-2xl mx-auto bg-white rounded-3xl p-6 sm:p-8 border border-neutral-200 shadow-xs space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-[#0C0D0E] text-amber-400 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-extrabold text-neutral-900">
              Kassir: Xaridor Bronini Tekshirish
            </h3>
            <p className="text-xs text-neutral-500 max-w-md mx-auto">
              Xaridor do'koningizga kelganda ko'rsatgan bron kodini (masalan: <code className="bg-neutral-100 px-1.5 py-0.5 rounded font-bold text-amber-700">KU-BR-5291</code>) kiriting va to'lovni tasdiqlang.
            </p>
          </div>

          <form onSubmit={handleCashierVerify} className="space-y-3">
            <div className="relative">
              <input
                type="text"
                value={cashierCodeInput}
                onChange={(e) => setCashierCodeInput(e.target.value)}
                placeholder="Bron kodini kiriting (KU-BR-...)"
                className="w-full bg-neutral-50 border-2 border-neutral-200 focus:border-[#0C0D0E] rounded-2xl py-3.5 pl-4 pr-32 text-sm font-mono font-bold tracking-wider uppercase text-neutral-900 focus:outline-none focus:bg-white"
              />
              <button
                type="submit"
                disabled={cashierLoading || !cashierCodeInput.trim()}
                className="absolute right-2 top-2 bottom-2 px-4 bg-[#0C0D0E] hover:bg-neutral-800 disabled:bg-neutral-300 text-white rounded-xl font-bold text-xs transition-colors cursor-pointer"
              >
                {cashierLoading ? 'Tekshirilmoqda...' : 'Tasdiqlash'}
              </button>
            </div>
          </form>

          {cashierVerificationMessage && (
            <div
              className={`p-4 rounded-2xl text-xs font-semibold flex items-center gap-2.5 ${
                cashierVerificationMessage.type === 'success'
                  ? 'bg-emerald-50 border border-emerald-300 text-emerald-900'
                  : 'bg-rose-50 border border-rose-300 text-rose-900'
              }`}
            >
              {cashierVerificationMessage.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
              )}
              <span>{cashierVerificationMessage.text}</span>
            </div>
          )}

          {/* Quick List of Active Reservations */}
          <div className="pt-4 border-t border-neutral-100">
            <h4 className="font-bold text-xs text-neutral-700 mb-3">
              So'nggi band qilingan buyurtmalar:
            </h4>
            {reservations.length === 0 ? (
              <p className="text-xs text-neutral-400 italic">Hozircha faol bronlar yo'q.</p>
            ) : (
              <div className="space-y-2">
                {reservations.slice(0, 5).map((res) => (
                  <div
                    key={res.id}
                    className="flex items-center justify-between p-3 rounded-xl border border-neutral-200 bg-neutral-50 text-xs"
                  >
                    <div>
                      <div className="font-bold text-neutral-900">{res.dealTitle}</div>
                      <div className="text-[11px] text-neutral-500 mt-0.5">
                        Mijoz: {res.customerName} ({res.customerPhone}) • Kod: <span className="font-mono font-bold text-amber-700">{res.bookingCode}</span>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="font-extrabold text-neutral-950 block tabular-nums">
                        {res.discountPrice.toLocaleString()} so'm
                      </span>
                      <span className="text-[10px] text-neutral-500 capitalize">
                        {res.paymentMethod === 'card' ? '💳 Karta' : '💵 Naqd'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Pullik Xizmatlar (Monetizatsiya - Strict max 20,000 UZS) */}
      {activeTab === 'services' && (
        <div className="space-y-6">
          <div className="bg-amber-50 border border-amber-200 rounded-3xl p-6 text-amber-950">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-5 h-5 text-amber-600" />
              <h3 className="font-extrabold text-lg">
                Do'konni Rivojlantirish Xizmatlari
              </h3>
            </div>
            <p className="text-xs text-amber-900 leading-relaxed max-w-2xl">
              Aksiyalaringizni minglab xaridorlarga birinchi bo'lib ko'rsating. Barcha pullik xizmatlar narxi do'konlar uchun qulay va 20,000 so'mdan oshmasligi qat'iy belgilangan!
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* VIP Top Status */}
            <div className="bg-white rounded-3xl p-6 border-2 border-amber-300 shadow-md flex flex-col justify-between space-y-4 relative">
              <div className="absolute -top-3 right-4 bg-amber-500 text-slate-950 text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                Ommabop
              </div>

              <div>
                <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mb-3">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h4 className="font-extrabold text-base text-slate-900">
                  VIP Top Status
                </h4>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Aksiyangizni qidiruv va katalogda 1-o'ringa ko'taradi hamda oltin rangli VIP nishoni beriladi.
                </p>

                <div className="mt-4 pt-3 border-t border-slate-100">
                  <span className="text-2xl font-black text-slate-900">20,000</span>
                  <span className="text-xs text-slate-500 ml-1">so'm / oy</span>
                </div>
              </div>

              <button
                onClick={() => handleOpenPayment('vip_top')}
                className="w-full py-3.5 px-4 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-slate-950 font-black text-xs rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <CreditCard className="w-4 h-4" />
                <span>To'lov Qilish (20,000 so'm)</span>
              </button>
            </div>

            {/* Instant Push */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs flex flex-col justify-between space-y-4">
              <div>
                <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center mb-3">
                  <Zap className="w-6 h-6" />
                </div>
                <h4 className="font-extrabold text-base text-slate-900">
                  Tezkor Push-Xabar
                </h4>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Ilovadagi barcha xaridorlar smartfoniga sizning chegirmangiz haqida zudlik bilan bildirishnoma yuboriladi.
                </p>

                <div className="mt-4 pt-3 border-t border-slate-100">
                  <span className="text-2xl font-black text-slate-900">10,000</span>
                  <span className="text-xs text-slate-500 ml-1">so'm / 1 marta</span>
                </div>
              </div>

              <button
                onClick={() => handleOpenPayment('instant_push')}
                className="w-full py-3.5 px-4 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white font-black text-xs rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <CreditCard className="w-4 h-4" />
                <span>Push Yuborish (10,000 so'm)</span>
              </button>
            </div>

            {/* Home Banner */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs flex flex-col justify-between space-y-4">
              <div>
                <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center mb-3">
                  <Store className="w-6 h-6" />
                </div>
                <h4 className="font-extrabold text-base text-slate-900">
                  Asosiy Sahifa Banneri
                </h4>
                <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
                  ChaqmoqGo bosh sahifasining eng yuqori qismida do'koningiz rasmi va logotipi 1 hafta davomida namoyish etiladi.
                </p>

                <div className="mt-4 pt-3 border-t border-neutral-100">
                  <span className="text-2xl font-black text-neutral-900 tabular-nums">15,000</span>
                  <span className="text-xs text-neutral-500 ml-1">so'm / 1 hafta</span>
                </div>
              </div>

              <button
                onClick={() => handleOpenPayment('home_banner')}
                className="w-full py-3.5 px-4 bg-[#0C0D0E] hover:bg-neutral-800 text-white font-black text-xs rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <CreditCard className="w-4 h-4 text-amber-400" />
                <span>Banner Olish (15,000 so'm)</span>
              </button>
            </div>
          </div>

          {/* Transactions and Fiscal Receipts Table */}
          <div className="bg-white rounded-3xl p-6 border border-neutral-200 shadow-xs space-y-4 mt-8">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-black text-sm text-neutral-900">
                    To'lovlar Tarixi va Elektron Fiskal Cheklar
                  </h4>
                  <p className="text-[11px] text-neutral-500">
                    Click, Payme, Uzum va Karta orqali amalga oshirilgan barcha xizmatlar hisoboti
                  </p>
                </div>
              </div>

              <button
                onClick={fetchTransactions}
                className="text-[11px] font-bold text-amber-700 hover:underline cursor-pointer"
              >
                Yangilash
              </button>
            </div>

            {transactions.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-100 text-slate-500 text-xs">
                Hozircha hech qanday pullik xizmat to'lanmagan. Yuqoridagi xizmatlardan birini tanlang.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-400 font-bold text-[10px] uppercase tracking-wider">
                      <th className="pb-3 pl-2">Chek / ID</th>
                      <th className="pb-3">Xizmat</th>
                      <th className="pb-3">Aksiya / Ob'ekt</th>
                      <th className="pb-3">To'lov Usuli</th>
                      <th className="pb-3">Summa</th>
                      <th className="pb-3">Sana</th>
                      <th className="pb-3">Status</th>
                      <th className="pb-3 pr-2 text-right">Chek</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 pl-2 font-mono text-[11px] font-bold text-slate-700">
                          {tx.receiptNumber || tx.id}
                        </td>
                        <td className="py-3 font-bold text-slate-900">
                          <span className="flex items-center gap-1.5">
                            {tx.serviceType === 'vip_top' && <Sparkles className="w-3.5 h-3.5 text-amber-500" />}
                            {tx.serviceType === 'instant_push' && <Zap className="w-3.5 h-3.5 text-rose-500" />}
                            {tx.serviceType === 'home_banner' && <Store className="w-3.5 h-3.5 text-indigo-500" />}
                            <span>{tx.serviceName}</span>
                          </span>
                        </td>
                        <td className="py-3 text-slate-600 max-w-[150px] truncate">
                          {tx.dealTitle || tx.storeName || 'Hamkor Do\'kon'}
                        </td>
                        <td className="py-3 font-semibold uppercase text-slate-700 text-[11px]">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 font-mono">
                            {tx.paymentMethod}
                          </span>
                        </td>
                        <td className="py-3 font-extrabold text-slate-900">
                          {Number(tx.price).toLocaleString()} so'm
                        </td>
                        <td className="py-3 text-slate-500 text-[11px]">
                          {new Date(tx.createdAt).toLocaleDateString('uz-UZ')}
                        </td>
                        <td className="py-3">
                          <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                            <Check className="w-3 h-3" />
                            <span>Faol</span>
                          </span>
                        </td>
                        <td className="py-3 pr-2 text-right">
                          <button
                            onClick={() => setViewingReceipt(tx)}
                            className="p-1.5 px-2 bg-neutral-100 hover:bg-amber-100 text-neutral-700 hover:text-neutral-950 rounded-lg font-bold text-[10px] transition-colors cursor-pointer inline-flex items-center gap-1"
                          >
                            <Receipt className="w-3 h-3" />
                            <span>Chek</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Payment & Monetization Modal */}
      <PaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        serviceType={paymentServiceType}
        initialDealId={paymentTargetDealId}
        deals={myDeals.length > 0 ? myDeals : deals}
        storeName={storeName}
        storePhone={storePhone}
        cards={cards}
        onConfirmPayment={handleConfirmPaymentFromModal}
      />

      {/* View Past Fiscal Receipt Modal */}
      {viewingReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white w-full max-w-md rounded-3xl p-6 shadow-2xl border border-neutral-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-amber-600" />
                <h4 className="font-black text-sm text-neutral-900">Elektron Fiskal Chek</h4>
              </div>
              <button
                onClick={() => setViewingReceipt(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-50 border-2 border-dashed border-slate-300 rounded-2xl p-4 space-y-2 font-mono text-xs text-slate-800">
              <div className="flex justify-between">
                <span className="text-slate-500">Chek raqami:</span>
                <span className="font-bold">{viewingReceipt.receiptNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tranzaksiya ID:</span>
                <span className="font-bold">{viewingReceipt.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Xizmat:</span>
                <span className="font-bold text-emerald-800">{viewingReceipt.serviceName}</span>
              </div>
              {viewingReceipt.dealTitle && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Aksiya:</span>
                  <span className="font-bold truncate max-w-[180px]">{viewingReceipt.dealTitle}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500">To'lov usuli:</span>
                <span className="font-bold uppercase">{viewingReceipt.paymentMethod}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Fiskal belgi:</span>
                <span className="font-bold">{viewingReceipt.fiscalSign || '09482176'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Sana:</span>
                <span className="font-bold">{new Date(viewingReceipt.createdAt).toLocaleString('uz-UZ')}</span>
              </div>
              <div className="border-t border-dashed border-slate-300 pt-2 flex justify-between font-black text-sm">
                <span>JAMI:</span>
                <span className="text-emerald-700">{Number(viewingReceipt.price).toLocaleString()} so'm</span>
              </div>
            </div>

            <button
              onClick={() => setViewingReceipt(null)}
              className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer"
            >
              Yopish
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
