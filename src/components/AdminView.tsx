import React, { useState } from 'react';
import { 
  ShieldCheck, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  Send, 
  Sparkles, 
  Store, 
  DollarSign, 
  Leaf, 
  Ticket, 
  TrendingUp,
  ExternalLink,
  MessageSquare,
  Search,
  Eye,
  Crown,
  Users,
  UserPlus,
  Trash2,
  Phone,
  Check,
  Package
} from 'lucide-react';
import { Deal, Store as StoreType, EcoStats } from '../types';
import { playSound } from '../utils/sound';
import { MASTER_ADMIN_PHONE, MASTER_ADMIN_PHONE_DIGITS } from '../lib/firestoreService';

interface AdminViewProps {
  deals: Deal[];
  stores: StoreType[];
  stats: EcoStats;
  onApproveDeal: (dealId: string) => Promise<void>;
  onRejectDeal: (dealId: string, reason: string) => Promise<void>;
  onDeleteDeal?: (dealId: string) => Promise<void>;
  onToggleVerifyStore: (storeId: string) => Promise<void>;
  onDeleteStore?: (storeId: string) => Promise<void>;
  onBroadcastPush: (title: string, message: string, sendTelegram: boolean) => Promise<void>;
  adminPhoneNumbers?: string[];
  onAddAdminPhone?: (phone: string) => Promise<boolean>;
  onRemoveAdminPhone?: (phone: string) => Promise<boolean>;
  currentUserPhone?: string;
  onRefreshDeals?: () => Promise<void>;
  onClearAllDemoData?: () => Promise<void>;
}

export const AdminView: React.FC<AdminViewProps> = ({
  deals,
  stores,
  stats,
  onApproveDeal,
  onRejectDeal,
  onDeleteDeal,
  onToggleVerifyStore,
  onDeleteStore,
  onBroadcastPush,
  adminPhoneNumbers = [MASTER_ADMIN_PHONE],
  onAddAdminPhone,
  onRemoveAdminPhone,
  currentUserPhone = '',
  onRefreshDeals,
  onClearAllDemoData,
}) => {
  const [activeTab, setActiveTab] = useState<'moderation' | 'deals' | 'stores' | 'broadcast' | 'stats' | 'admins'>('moderation');

  // Admin phone numbers state
  const [newAdminInput, setNewAdminInput] = useState('');
  const [adminActionError, setAdminActionError] = useState('');
  const [adminActionSuccess, setAdminActionSuccess] = useState('');
  const [adminSubmitting, setAdminSubmitting] = useState(false);

  // Moderation state
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [aiCheckingId, setAiCheckingId] = useState<string | null>(null);
  const [fraudResults, setFraudResults] = useState<Record<string, { score: number; reason: string }>>({});

  // Deal deletion & filter state
  const [confirmDeleteDealId, setConfirmDeleteDealId] = useState<string | null>(null);
  const [deletingDealId, setDeletingDealId] = useState<string | null>(null);
  const [dealSearchQuery, setDealSearchQuery] = useState('');
  const [dealStatusFilter, setDealStatusFilter] = useState<'all' | 'active' | 'pending_review' | 'rejected'>('all');

  // Store deletion inline confirmation state
  const [confirmDeleteStoreId, setConfirmDeleteStoreId] = useState<string | null>(null);
  const [deletingStoreId, setDeletingStoreId] = useState<string | null>(null);

  // Clear all demo/test data inline confirmation state
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);

  // Broadcast & Telegram state
  const [pushTitle, setPushTitle] = useState('');
  const [pushMessage, setPushMessage] = useState('');
  const [sendTelegram, setSendTelegram] = useState(true);
  const [broadcasting, setBroadcasting] = useState(false);
  const [broadcastSuccess, setBroadcastSuccess] = useState(false);

  // Run AI Fraud & Risk Analysis with Gemini
  const handleRunAiFraudCheck = async (deal: Deal) => {
    setAiCheckingId(deal.id);
    playSound('spin');

    try {
      const res = await fetch('/api/gemini/fraud-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: deal.title,
          description: deal.description,
          originalPrice: deal.originalPrice,
          discountPrice: deal.discountPrice,
          savedFoodKg: deal.savedFoodKg,
          storeName: deal.storeName,
        }),
      });

      const data = await res.json();
      setFraudResults((prev) => ({
        ...prev,
        [deal.id]: {
          score: data.riskScore ?? 15,
          reason: data.reason ?? 'Tekshirildi.',
        },
      }));
      playSound('claim');
    } catch (err) {
      console.error('AI firibgarlik tekshiruvida xatolik:', err);
    } finally {
      setAiCheckingId(null);
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pushTitle || !pushMessage) return;

    setBroadcasting(true);
    try {
      await onBroadcastPush(pushTitle, pushMessage, sendTelegram);
      setBroadcastSuccess(true);
      playSound('win');
      setTimeout(() => setBroadcastSuccess(false), 3500);
    } catch (err) {
      console.error('Push yuborishda xatolik:', err);
    } finally {
      setBroadcasting(false);
    }
  };

  // Navigation tabs
  const pendingDeals = deals
    .filter((d) => d.status === 'pending_review')
    .sort((a, b) => {
      const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return bTime - aTime;
    });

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
    setNewAdminInput(formatted);
    setAdminActionError('');
    setAdminActionSuccess('');
  };

  const handleAddNewAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminActionError('');
    setAdminActionSuccess('');

    const clean = newAdminInput.replace(/\D/g, '');
    if (clean.length < 12) {
      setAdminActionError('Iltimos, to\'liq telefon raqam kiriting (+998 XX XXX-XX-XX)');
      playSound('pop');
      return;
    }

    if (adminPhoneNumbers.some(p => p.replace(/\D/g, '') === clean)) {
      setAdminActionError('Bu telefon raqam allaqachon adminlar ro\'yxatida mavjud!');
      playSound('pop');
      return;
    }

    setAdminSubmitting(true);
    try {
      if (onAddAdminPhone) {
        const ok = await onAddAdminPhone(newAdminInput);
        if (ok) {
          setAdminActionSuccess(`Raqam (${newAdminInput}) muvaffaqiyatli Super Adminlar safiga qo'shildi!`);
          setNewAdminInput('');
          playSound('claim');
        } else {
          setAdminActionError('Xatolik yuz berdi. Qaytadan urinib ko\'ring.');
          playSound('pop');
        }
      }
    } catch {
      setAdminActionError('Xatolik yuz berdi.');
    } finally {
      setAdminSubmitting(false);
    }
  };

  const handleRemoveAdmin = async (phone: string) => {
    const clean = phone.replace(/\D/g, '');
    if (clean === MASTER_ADMIN_PHONE_DIGITS) {
      setAdminActionError("Asosiy Super Admin raqamini o'chirib bo'lmaydi!");
      return;
    }

    setAdminSubmitting(true);
    try {
      if (onRemoveAdminPhone) {
        await onRemoveAdminPhone(phone);
        playSound('pop');
      }
    } finally {
      setAdminSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#0C0D0E] via-neutral-900 to-stone-950 border border-[#D9B382]/30 text-white rounded-3xl p-6 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-[#D9B382]/30 text-amber-400 flex items-center justify-center">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-extrabold text-white">
                Super Admin Boshqaruv Markazi
              </h2>
              <span className="bg-amber-500 text-neutral-950 text-[10px] font-black px-2 py-0.5 rounded-full">
                ADMIN
              </span>
            </div>
            <p className="text-xs text-neutral-400 mt-0.5">
              Aksiyalar moderatsiyasi, do'konlar verifikatsiyasi va platforma xavfsizligi
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="bg-amber-500/15 text-amber-300 border border-[#D9B382]/30 font-bold px-3 py-1.5 rounded-xl tabular-nums">
            Moderatsiyada: {pendingDeals.length} ta aksiya
          </span>

          {onClearAllDemoData && (
            confirmClearAll ? (
              <div className="flex items-center gap-1.5 bg-rose-600/90 border border-rose-400/50 text-white px-3 py-1.5 rounded-xl">
                <span className="font-bold">Ishonchingiz komilmi?</span>
                <button
                  type="button"
                  disabled={clearingAll}
                  onClick={async () => {
                    setClearingAll(true);
                    try {
                      await onClearAllDemoData();
                    } finally {
                      setClearingAll(false);
                      setConfirmClearAll(false);
                    }
                  }}
                  className="px-2 py-0.5 bg-white text-rose-700 font-extrabold rounded-lg cursor-pointer hover:bg-rose-50 disabled:opacity-60"
                >
                  {clearingAll ? 'Tozalanmoqda...' : 'Ha'}
                </button>
                <button
                  type="button"
                  disabled={clearingAll}
                  onClick={() => setConfirmClearAll(false)}
                  className="px-2 py-0.5 bg-rose-700/80 text-white font-bold rounded-lg cursor-pointer hover:bg-rose-800"
                >
                  Yo'q
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setConfirmClearAll(true);
                  playSound('click');
                }}
                className="flex items-center gap-1.5 bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-400/30 font-bold px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
                title="Barcha eski e'lonlar, do'konlar, bandlar va bildirishnomalarni tozalash"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Eski ma'lumotlarni tozalash</span>
              </button>
            )
          )}
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-neutral-200 pb-2">
        <button
          onClick={() => setActiveTab('moderation')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
            activeTab === 'moderation'
              ? 'bg-[#0C0D0E] text-white shadow-xs'
              : 'bg-white text-neutral-600 hover:bg-neutral-100 border border-neutral-200'
          }`}
        >
          <ShieldCheck className={`w-4 h-4 ${activeTab === 'moderation' ? 'text-amber-400' : ''}`} />
          <span>Aksiyalar Moderatsiyasi ({pendingDeals.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('deals')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
            activeTab === 'deals'
              ? 'bg-[#0C0D0E] text-white shadow-xs'
              : 'bg-white text-neutral-600 hover:bg-neutral-100 border border-neutral-200'
          }`}
        >
          <Package className={`w-4 h-4 ${activeTab === 'deals' ? 'text-amber-400' : ''}`} />
          <span>Barcha E'lonlar ({deals.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('stores')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
            activeTab === 'stores'
              ? 'bg-[#0C0D0E] text-white shadow-xs'
              : 'bg-white text-neutral-600 hover:bg-neutral-100 border border-neutral-200'
          }`}
        >
          <Store className={`w-4 h-4 ${activeTab === 'stores' ? 'text-amber-400' : ''}`} />
          <span>Do'konlarni Verifikatsiya Qilish</span>
        </button>

        <button
          onClick={() => setActiveTab('broadcast')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
            activeTab === 'broadcast'
              ? 'bg-[#0C0D0E] text-white shadow-xs'
              : 'bg-white text-neutral-600 hover:bg-neutral-100 border border-neutral-200'
          }`}
        >
          <Send className={`w-4 h-4 ${activeTab === 'broadcast' ? 'text-amber-400' : ''}`} />
          <span>Push va Telegram Avto-Post</span>
        </button>

        <button
          onClick={() => setActiveTab('stats')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
            activeTab === 'stats'
              ? 'bg-[#0C0D0E] text-white shadow-xs'
              : 'bg-white text-neutral-600 hover:bg-neutral-100 border border-neutral-200'
          }`}
        >
          <TrendingUp className={`w-4 h-4 ${activeTab === 'stats' ? 'text-amber-400' : ''}`} />
          <span>Eko & Moliya Statistikasi</span>
        </button>

        <button
          onClick={() => setActiveTab('admins')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
            activeTab === 'admins'
              ? 'bg-amber-600 text-white shadow-xs'
              : 'bg-white text-neutral-600 hover:bg-neutral-100 border border-neutral-200'
          }`}
        >
          <Crown className={`w-4 h-4 ${activeTab === 'admins' ? 'text-white' : 'text-amber-500'}`} />
          <span>Adminlar Boshqaruvi ({adminPhoneNumbers.length})</span>
        </button>
      </div>

      {/* Tab 1: Moderation with AI Fraud & Scam Detector */}
      {activeTab === 'moderation' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Tekshiruv kutilayotgan aksiyalar ({pendingDeals.length})
              </h3>
              <span className="text-xs text-slate-500">
                Sotuvchilar joylagan yangi e'lonlar admin tasdiqlagandan so'ng saytga chiqadi
              </span>
            </div>
            {onRefreshDeals && (
              <button
                onClick={onRefreshDeals}
                className="px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 cursor-pointer transition-colors"
              >
                🔄 Ro'yxatni yangilash
              </button>
            )}
          </div>

          {pendingDeals.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 text-center border border-slate-200">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto mb-2" />
              <h4 className="text-base font-bold text-slate-800">
                Hozirda yangi tekshiriladigan aksiyalar yo'q!
              </h4>
              <p className="text-xs text-slate-400 mt-1">
                Barcha e'lonlar moderatsiyadan o'tgan va xaridorlarga ko'rinmoqda.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {pendingDeals.map((deal) => {
                const fraud = fraudResults[deal.id];
                const isChecking = aiCheckingId === deal.id;

                return (
                  <div
                    key={deal.id}
                    className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs flex flex-col lg:flex-row gap-5 justify-between"
                  >
                    <div className="flex gap-4">
                      <img
                        src={deal.imageUrl}
                        alt={deal.title}
                        className="w-28 h-28 rounded-2xl object-cover shrink-0"
                        referrerPolicy="no-referrer"
                      />

                      <div className="space-y-1 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-slate-900 text-sm">
                            {deal.title}
                          </span>
                          <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                            Moderatsiyada
                          </span>
                        </div>

                        <p className="text-slate-600 leading-relaxed max-w-xl">
                          {deal.description}
                        </p>

                        <div className="flex flex-wrap gap-4 text-neutral-700 pt-1">
                          <span>
                            Do'kon: <strong className="text-neutral-900">{deal.storeName}</strong> ({deal.district})
                          </span>
                          <span>
                            Telefon: <strong className="text-amber-700">{deal.storePhone}</strong>
                          </span>
                          <span>
                            Isrofdan saqlanadi: <strong className="text-neutral-900">{deal.savedFoodKg} kg</strong>
                          </span>
                        </div>

                        <div className="flex items-center gap-3 pt-1">
                          <span className="font-extrabold text-sm text-neutral-950 tabular-nums">
                            {deal.discountPrice.toLocaleString()} so'm
                          </span>
                          <span className="text-neutral-400 line-through text-xs tabular-nums">
                            {deal.originalPrice.toLocaleString()} so'm
                          </span>
                          <span className="bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded text-[10px]">
                            -{deal.discountPercent}% Chegirma
                          </span>
                        </div>

                        {/* AI Fraud & Scam Risk Section */}
                        <div className="mt-3 pt-2 border-t border-neutral-100">
                          {fraud ? (
                            <div
                              className={`p-3 rounded-xl flex items-start gap-2 text-xs ${
                                fraud.score > 50
                                  ? 'bg-rose-50 border border-rose-200 text-rose-900'
                                  : 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                              }`}
                            >
                              <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-purple-600" />
                              <div>
                                <span className="font-bold block">
                                  AI Firibgarlik Xavfi: {fraud.score}% ({fraud.score > 50 ? 'Shubhali' : 'Xavfsiz / Ishonchli'})
                                </span>
                                <span className="text-[11px] leading-relaxed">
                                  {fraud.reason}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <button
                              onClick={() => handleRunAiFraudCheck(deal)}
                              disabled={isChecking}
                              className="text-[11px] bg-purple-100 hover:bg-purple-200 text-purple-900 font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <Sparkles className={`w-3.5 h-3.5 text-purple-700 ${isChecking ? 'animate-spin' : ''}`} />
                              <span>{isChecking ? 'AI Tekshirmoqda...' : 'Gemini AI bilan Firibgarlikni Tekshirish'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="flex flex-row lg:flex-col items-end justify-center gap-2 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-neutral-100">
                      <button
                        onClick={() => onApproveDeal(deal.id)}
                        className="py-2.5 px-4 bg-[#0C0D0E] hover:bg-neutral-800 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-xs cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4 text-amber-400" />
                        <span>Tasdiqlash</span>
                      </button>

                      {rejectingId === deal.id ? (
                        <div className="w-64 space-y-2 animate-fade-in text-xs">
                          <input
                            type="text"
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            placeholder="Rad etish sababi..."
                            className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-xs"
                          />
                          <div className="flex gap-1 justify-end">
                            <button
                              onClick={() => {
                                onRejectDeal(deal.id, rejectReason || 'Narx yoki sanitariya talabiga mos kelmadi');
                                setRejectingId(null);
                                setRejectReason('');
                              }}
                              className="px-3 py-1.5 bg-rose-600 text-white font-bold rounded-lg text-xs"
                            >
                              Yuborish
                            </button>
                            <button
                              onClick={() => setRejectingId(null)}
                              className="px-2 py-1.5 bg-slate-200 text-slate-700 rounded-lg text-xs"
                            >
                              Bekor
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          onClick={() => setRejectingId(deal.id)}
                          className="py-2.5 px-4 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold rounded-xl text-xs flex items-center gap-1.5 border border-rose-200 cursor-pointer"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>Rad etish</span>
                        </button>
                      )}

                      {onDeleteDeal && (
                        confirmDeleteDealId === deal.id ? (
                          <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-200 rounded-xl p-1">
                            <span className="text-[11px] font-bold text-rose-800 px-1.5">
                              O'chirilsinmi?
                            </span>
                            <button
                              disabled={deletingDealId === deal.id}
                              onClick={async () => {
                                setDeletingDealId(deal.id);
                                await onDeleteDeal(deal.id);
                                setDeletingDealId(null);
                                setConfirmDeleteDealId(null);
                              }}
                              className="py-1.5 px-2.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white rounded-lg text-xs font-extrabold cursor-pointer"
                            >
                              {deletingDealId === deal.id ? 'O\'chirilmoqda...' : 'Ha, olib tashlash'}
                            </button>
                            <button
                              disabled={deletingDealId === deal.id}
                              onClick={() => setConfirmDeleteDealId(null)}
                              className="py-1.5 px-2 bg-white hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-bold border border-slate-200 cursor-pointer"
                            >
                              Bekor
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              setConfirmDeleteDealId(deal.id);
                              playSound('click');
                            }}
                            className="py-2.5 px-4 bg-slate-100 hover:bg-rose-600 text-slate-700 hover:text-white font-bold rounded-xl text-xs flex items-center gap-1.5 border border-slate-200 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Olib tashlash</span>
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 1.5: All Deals Management & Deletion */}
      {activeTab === 'deals' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Barcha E'lonlar Boshqaruvi ({deals.length} ta)
              </h3>
              <span className="text-xs text-slate-500">
                Saytdagi barcha faol, moderatsiyadagi va rad etilgan e'lonlarni ko'rish va olib tashlash (mahsuloti tugagan e'lonlar avtomatik o'chiriladi)
              </span>
            </div>
            {onRefreshDeals && (
              <button
                onClick={onRefreshDeals}
                className="px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 cursor-pointer transition-colors shrink-0 self-start sm:self-auto"
              >
                🔄 Ro'yxatni yangilash
              </button>
            )}
          </div>

          {/* Search & Status Filter */}
          <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={dealSearchQuery}
                onChange={(e) => setDealSearchQuery(e.target.value)}
                placeholder="E'lon nomi, do'kon yoki toifa bo'yicha qidirish..."
                className="w-full bg-neutral-50 border border-neutral-200 rounded-xl pl-10 pr-3 py-2 text-xs font-medium text-neutral-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white"
              />
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {(
                [
                  { id: 'all', label: 'Barchasi' },
                  { id: 'active', label: 'Faol' },
                  { id: 'pending_review', label: 'Moderatsiyada' },
                  { id: 'rejected', label: 'Rad etilgan' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  onClick={() => setDealStatusFilter(st.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    dealStatusFilter === st.id
                      ? 'bg-[#0C0D0E] text-white'
                      : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          {/* Deals List */}
          {(() => {
            const q = dealSearchQuery.trim().toLowerCase();
            const filteredAdminDeals = deals.filter((d) => {
              const matchesStatus = dealStatusFilter === 'all' || d.status === dealStatusFilter;
              const matchesQuery =
                !q ||
                d.title.toLowerCase().includes(q) ||
                d.storeName.toLowerCase().includes(q) ||
                d.category.toLowerCase().includes(q);
              return matchesStatus && matchesQuery;
            });

            if (filteredAdminDeals.length === 0) {
              return (
                <div className="bg-white rounded-3xl p-10 text-center border border-slate-200 space-y-2">
                  <Package className="w-10 h-10 text-slate-300 mx-auto" />
                  <p className="text-sm font-bold text-slate-700">E'lonlar topilmadi</p>
                  <p className="text-xs text-slate-500">
                    Qidiruv so'rovini o'zgartiring yoki boshqa holatni tanlang.
                  </p>
                </div>
              );
            }

            return (
              <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs divide-y divide-slate-200">
                {filteredAdminDeals.map((deal) => {
                  const total = deal.totalItems || deal.totalCoupons || 10;
                  const claimed = deal.claimedCoupons || 0;
                  const remaining = Math.max(0, total - claimed);
                  const isConfirming = confirmDeleteDealId === deal.id;
                  const isDeleting = deletingDealId === deal.id;

                  return (
                    <div
                      key={deal.id}
                      className="p-4 sm:p-5 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        <img
                          src={deal.imageUrl}
                          alt={deal.title}
                          className="w-16 h-16 rounded-2xl object-cover border border-slate-200 shrink-0"
                          referrerPolicy="no-referrer"
                        />
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-extrabold text-sm text-slate-900">
                              {deal.title}
                            </h4>
                            <span
                              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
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
                            <span className="bg-slate-100 text-slate-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
                              Qoldiq: {remaining} / {total} dona
                            </span>
                          </div>
                          <p className="text-xs text-slate-500">
                            <strong className="text-slate-700">{deal.storeName}</strong> • {deal.category} • {deal.region}, {deal.district}
                          </p>
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-extrabold text-neutral-950 tabular-nums">
                              {deal.discountPrice.toLocaleString()} so'm
                            </span>
                            <span className="text-neutral-400 line-through tabular-nums">
                              {deal.originalPrice.toLocaleString()} so'm
                            </span>
                            <span className="bg-amber-100 text-amber-800 font-bold px-1.5 py-0.5 rounded text-[10px]">
                              -{deal.discountPercent}%
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap shrink-0 w-full lg:w-auto justify-end">
                        {deal.status === 'pending_review' && (
                          <button
                            onClick={() => onApproveDeal(deal.id)}
                            className="py-2 px-3 bg-[#0C0D0E] hover:bg-neutral-800 text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />
                            <span>Tasdiqlash</span>
                          </button>
                        )}

                        {onDeleteDeal && (
                          isConfirming ? (
                            <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-200 rounded-xl p-1">
                              <span className="text-[11px] font-bold text-rose-800 px-2">
                                O'chirilsinmi?
                              </span>
                              <button
                                disabled={isDeleting}
                                onClick={async () => {
                                  setDeletingDealId(deal.id);
                                  await onDeleteDeal(deal.id);
                                  setDeletingDealId(null);
                                  setConfirmDeleteDealId(null);
                                }}
                                className="py-1.5 px-3 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white rounded-lg text-xs font-extrabold cursor-pointer"
                              >
                                {isDeleting ? 'O\'chirilmoqda...' : 'Ha, olib tashlash'}
                              </button>
                              <button
                                disabled={isDeleting}
                                onClick={() => setConfirmDeleteDealId(null)}
                                className="py-1.5 px-2.5 bg-white hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-bold border border-slate-200 cursor-pointer"
                              >
                                Bekor
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                setConfirmDeleteDealId(deal.id);
                                playSound('click');
                              }}
                              className="py-2 px-3.5 rounded-xl text-xs font-bold bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 transition-colors cursor-pointer flex items-center gap-1.5 shrink-0"
                              title="E'lonni saytdan olib tashlash"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Olib tashlash</span>
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      )}

      {/* Tab 2: Store Verification Management */}
      {activeTab === 'stores' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="text-base font-extrabold text-slate-900">
              Hamkor Do'konlar va Boshqaruv ({stores.length} ta)
            </h3>
            <span className="text-xs text-slate-500">
              Do'konlarga verifikatsiya berish yoki tizimdan olib tashlash
            </span>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
            {stores.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <Store className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-sm font-bold text-slate-700">Hozircha ro'yxatda do'konlar yo'q</p>
                <p className="text-xs text-slate-500">Yangi hamkor do'konlar qo'shilganda shu yerda ko'rinadi.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {stores.map((store) => {
                  const storeDealsCount = deals.filter(
                    (d) => d.storeId === store.id || d.storeName === store.name
                  ).length;
                  const isConfirming = confirmDeleteStoreId === store.id;
                  const isDeleting = deletingStoreId === store.id;

                  return (
                    <div
                      key={store.id}
                      className="p-4 sm:p-5 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={store.logoUrl}
                          alt={store.name}
                          className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                          referrerPolicy="no-referrer"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-extrabold text-sm text-slate-900">
                              {store.name}
                            </h4>
                            {store.isVerified && (
                              <span className="bg-emerald-100 text-emerald-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                <span>Verifikatsiyalangan</span>
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {store.address} ({store.region}, {store.district}) • {store.phone}
                          </p>
                          <p className="text-[11px] text-amber-700 font-semibold mt-0.5">
                            ⭐ {store.rating} ({store.reviewsCount}+ sharh) • 📦 {storeDealsCount} ta e'lon
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap shrink-0 w-full lg:w-auto justify-end">
                        <button
                          onClick={() => onToggleVerifyStore(store.id)}
                          className={`py-2 px-3.5 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                            store.isVerified
                              ? 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200'
                              : 'bg-[#0C0D0E] text-white hover:bg-neutral-800 shadow-xs'
                          }`}
                        >
                          {store.isVerified ? 'Nishonni Olib Tashlash' : 'Verifikatsiya Berish'}
                        </button>

                        {onDeleteStore && (
                          isConfirming ? (
                            <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-200 rounded-xl p-1">
                              <span className="text-[11px] font-bold text-rose-800 px-2">
                                O'chirilsinmi?
                              </span>
                              <button
                                disabled={isDeleting}
                                onClick={async () => {
                                  setDeletingStoreId(store.id);
                                  await onDeleteStore(store.id);
                                  setDeletingStoreId(null);
                                  setConfirmDeleteStoreId(null);
                                }}
                                className="py-1.5 px-3 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white rounded-lg text-xs font-extrabold cursor-pointer"
                              >
                                {isDeleting ? 'O\'chirilmoqda...' : 'Ha, olib tashlash'}
                              </button>
                              <button
                                disabled={isDeleting}
                                onClick={() => setConfirmDeleteStoreId(null)}
                                className="py-1.5 px-2.5 bg-white hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-bold border border-slate-200 cursor-pointer"
                              >
                                Bekor
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                setConfirmDeleteStoreId(store.id);
                                playSound('click');
                              }}
                              className="py-2 px-3.5 rounded-xl text-xs font-bold bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 transition-colors cursor-pointer flex items-center gap-1.5 shrink-0"
                              title="Do'konni va uning barcha e'lonlarini olib tashlash"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Olib tashlash</span>
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Broadcast Push & Telegram Auto-Post with Live Preview */}
      {activeTab === 'broadcast' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Push Broadcast Form */}
          <div className="lg:col-span-6 bg-white rounded-3xl p-6 shadow-xs border border-slate-200">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-9 h-9 rounded-xl bg-sky-500 text-white flex items-center justify-center">
                <Send className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-base text-slate-900">
                  Ommaviy Push va Telegram Xabarnoma
                </h3>
                <p className="text-xs text-slate-500">
                  Barcha xaridorlar ilovasiga va Telegram kanalga bir vaqtda xabar tarqating
                </p>
              </div>
            </div>

            {broadcastSuccess && (
              <div className="mb-4 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-2xl p-3.5 text-xs font-bold flex items-center gap-2 animate-fade-in">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                <span>Xabar barcha foydalanuvchilarga yuborildi va Telegram kanalga joylandi!</span>
              </div>
            )}

            <form onSubmit={handleBroadcast} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Xabar Sarlavhasi (Push Title) *
                </label>
                <input
                  type="text"
                  value={pushTitle}
                  onChange={(e) => setPushTitle(e.target.value)}
                  placeholder="Masalan: Kechki 19:00+ aksiyalari boshlandi!"
                  className="w-full bg-neutral-50 border border-neutral-200 rounded-xl p-3 text-neutral-900 font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-neutral-700 mb-1">
                  Xabar Matni (Post Content) *
                </label>
                <textarea
                  rows={4}
                  value={pushMessage}
                  onChange={(e) => setPushMessage(e.target.value)}
                  placeholder="Chegirma haqida batafsil ma'lumot..."
                  className="w-full bg-neutral-50 border border-neutral-200 rounded-xl p-3 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white"
                  required
                />
              </div>

              <div className="p-3 bg-sky-50 border border-sky-200 rounded-xl">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sendTelegram}
                    onChange={(e) => setSendTelegram(e.target.checked)}
                    className="w-4 h-4 text-sky-600 rounded focus:ring-sky-500"
                  />
                  <div>
                    <span className="font-bold text-sky-950 block">
                      Telegram kanalga ham avtomatik post qilish (@chaqmoqgo_deals)
                    </span>
                    <span className="text-[11px] text-sky-700">
                      Jonli ko'rinish o'ng tomondagi Telegram simulatorida aks etadi
                    </span>
                  </div>
                </label>
              </div>

              <button
                type="submit"
                disabled={broadcasting}
                className="w-full py-3.5 px-4 bg-[#0C0D0E] hover:bg-neutral-800 text-white font-bold rounded-xl text-sm shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Send className="w-4 h-4 text-amber-400" />
                <span>{broadcasting ? 'Yuborilmoqda...' : 'Xabarni Tarqatish & Telegramga Joylash'}</span>
              </button>
            </form>
          </div>

          {/* Telegram Channel Live Preview */}
          <div className="lg:col-span-6">
            <div className="bg-[#0e1621] text-white rounded-3xl p-5 shadow-xl border border-slate-700 flex flex-col justify-between h-full">
              <div>
                {/* Channel Header Simulation */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-700">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-full bg-[#0C0D0E] border border-[#D9B382]/40 text-amber-400 flex items-center justify-center font-bold text-sm">
                      ⚡
                    </div>
                    <div>
                      <div className="flex items-center gap-1">
                        <span className="font-bold text-xs text-white">ChaqmoqGo | Rasmiy Aksiyalar</span>
                        <CheckCircle2 className="w-3.5 h-3.5 text-sky-400 fill-sky-400 text-[#0e1621]" />
                      </div>
                      <span className="text-[10px] text-slate-400">@chaqmoqgo_deals</span>
                    </div>
                  </div>

                  <span className="text-[10px] bg-slate-800 px-2 py-1 rounded text-slate-400 font-mono">
                    Jonli Preview
                  </span>
                </div>

                {/* Simulated Post Message */}
                <div className="mt-4 bg-[#182533] rounded-2xl p-4 border border-slate-700/80 shadow-md space-y-3">
                  <img
                    src="https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=600&auto=format&fit=crop&q=80"
                    alt="Post Preview"
                    className="w-full h-40 object-cover rounded-xl"
                  />

                  <div className="space-y-1.5">
                    <h5 className="font-extrabold text-sm text-white flex items-center gap-1.5">
                      <span>{pushTitle || 'Aksiya Sarlavhasi'}</span>
                    </h5>
                    <p className="text-xs text-slate-200 whitespace-pre-line leading-relaxed">
                      {pushMessage || 'Aksiya tafsilotlari shu yerda ko\'rinadi...'}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-700/60 flex items-center justify-between text-[11px] text-amber-300">
                    <span>⚡ ChaqmoqGo — Arzon narxlar va chegirmalar platformasi</span>
                    <span className="text-slate-400">Hozirgina</span>
                  </div>

                  {/* Channel Action Button */}
                  <a
                    href="https://t.me/chaqmoqgo_deals"
                    target="_blank"
                    rel="noreferrer"
                    className="block w-full text-center py-2 bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold rounded-xl text-xs transition-colors"
                  >
                    ChaqmoqGo Ilovasida Ko'rish
                  </a>
                </div>
              </div>

              <div className="text-center pt-4 text-[11px] text-slate-500">
                Ushbu ko'rinish xabarnoma Telegram kanalga chiqqanda obunachilarga ko'rinadigan aniq dizayn.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Eco & Financial Stats Analytics */}
      {activeTab === 'stats' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center mb-3">
                <Leaf className="w-5 h-5" />
              </div>
              <span className="text-xs text-slate-500 font-medium">Isrofdan saqlangan ovqat:</span>
              <h4 className="text-2xl font-extrabold text-slate-900 mt-1">
                {(stats.totalSavedFoodKg || 0).toLocaleString()} kg
              </h4>
              <span className="text-[10px] text-emerald-700 font-bold mt-1 inline-block">
                Tasdiqlangan buyurtmalar asosida
              </span>
            </div>

            <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center mb-3">
                <TrendingUp className="w-5 h-5" />
              </div>
              <span className="text-xs text-slate-500 font-medium">CO2 emissiyasi qisqardi:</span>
              <h4 className="text-2xl font-extrabold text-amber-600 mt-1">
                {(stats.co2PreventedKg || 0).toLocaleString()} kg
              </h4>
              <span className="text-[10px] text-slate-400 mt-1 inline-block">
                Formula: 1 kg taom = 2.5 kg CO2
              </span>
            </div>

            <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-800 flex items-center justify-center mb-3">
                <Ticket className="w-5 h-5" />
              </div>
              <span className="text-xs text-slate-500 font-medium">Jami olingan kuponlar:</span>
              <h4 className="text-2xl font-extrabold text-slate-900 mt-1">
                {(stats.totalCouponsClaimed || 0).toLocaleString()} ta
              </h4>
              <span className="text-[10px] text-purple-700 font-bold mt-1 inline-block">
                Real band qilingan kuponlar
              </span>
            </div>

            <div className="bg-white rounded-3xl p-5 border border-neutral-200 shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center mb-3">
                <DollarSign className="w-5 h-5" />
              </div>
              <span className="text-xs text-neutral-500 font-medium">Platforma umumiy tushumi:</span>
              <h4 className="text-2xl font-extrabold text-neutral-950 mt-1 tabular-nums">
                {(stats.totalPlatformRevenueUz || 0).toLocaleString()} so'm
              </h4>
              <span className="text-[10px] text-amber-700 font-bold mt-1 inline-block">
                Monetizatsiya xizmatlaridan sof foyda
              </span>
            </div>
          </div>

          {/* Financial Breakdown Table */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
            <h4 className="font-extrabold text-sm text-slate-900">
              Monetizatsiya Xizmatlari Taqvimi (Qat'iy narxlar &lt;= 20,000 so'm)
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <span className="font-bold text-slate-800 block">VIP Top Status</span>
                <span className="text-xl font-extrabold text-amber-600 block mt-1">20,000 so'm</span>
                <p className="text-[11px] text-slate-500 mt-1">
                  Qidiruvda birinchi o'ringa ko'tarish (1 oy muddatga)
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <span className="font-bold text-slate-800 block">Tezkor Push-Xabar</span>
                <span className="text-xl font-extrabold text-rose-600 block mt-1">10,000 so'm</span>
                <p className="text-[11px] text-slate-500 mt-1">
                  Barcha xaridorlar telefoniga to'g'ridan-to'g'ri xabar
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <span className="font-bold text-slate-800 block">Asosiy Sahifa Banneri</span>
                <span className="text-xl font-extrabold text-indigo-600 block mt-1">15,000 so'm</span>
                <p className="text-[11px] text-slate-500 mt-1">
                  Bosh sahifa yuqorisida reklama banneri (1 hafta)
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 5: Admin Phone Numbers Management */}
      {activeTab === 'admins' && (
        <div className="space-y-6">
          {/* Header Card */}
          <div className="bg-gradient-to-r from-amber-900/40 via-amber-800/30 to-amber-950/40 border border-amber-600/30 p-6 rounded-3xl">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center shrink-0">
                <Crown className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                  Super Admin Telefon Raqamlari Boshqaruvi
                  <span className="bg-amber-100 text-amber-900 text-xs px-2.5 py-0.5 rounded-full font-bold border border-amber-300">
                    Maxfiy & Xavfsiz
                  </span>
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
                  Ushbu ro'yxatdagi telefon raqam egalari platformaga o'z parollari bilan kirganda 
                  avtomatik tarzda <strong>Super Admin</strong> maqomiga ega bo'ladilar va ushbu 
                  boshqaruv panelini to'liq ko'ra oladilar. Oddiy xaridorlar ushbu panelni va do'kon kabinetini ko'ra olmaydi.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left: Add New Admin Phone */}
            <div className="lg:col-span-1 bg-white rounded-3xl p-6 border border-slate-200 shadow-xs h-fit space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                <UserPlus className="w-5 h-5 text-amber-600" />
                <h4 className="font-extrabold text-sm text-slate-900">
                  Yangi Admin Qo'shish
                </h4>
              </div>

              <form onSubmit={handleAddNewAdmin} className="space-y-3">
                {adminActionError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{adminActionError}</span>
                  </div>
                )}

                {adminActionSuccess && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                    <span>{adminActionSuccess}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Admin telefon raqami *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-sm">
                      🇺🇿
                    </div>
                    <input
                      type="tel"
                      value={newAdminInput}
                      onChange={handlePhoneInputChange}
                      placeholder="+998 (90) 123-45-67"
                      required
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3 py-2.5 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all"
                    />
                  </div>
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    Masalan: +998 90 123 45 67
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={adminSubmitting}
                  className="w-full py-3 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white font-extrabold text-xs rounded-xl shadow-md shadow-amber-600/20 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                >
                  <Crown className="w-4 h-4" />
                  <span>{adminSubmitting ? 'Qo\'shilmoqda...' : 'Admin Huquqini Berish'}</span>
                </button>
              </form>

              <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200 text-[11px] text-slate-500 leading-tight space-y-1">
                <span className="font-bold text-slate-700 block">💡 Eslatma:</span>
                <p>
                  Yangi qo'shilgan admin saytga o'z telefon raqami va paroli bilan kirganda Super Admin paneli ularga ko'rinadi.
                </p>
              </div>
            </div>

            {/* Right: List of Authorized Admin Phones */}
            <div className="lg:col-span-2 bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-amber-600" />
                  <h4 className="font-extrabold text-sm text-slate-900">
                    Faol Administratorlar Ro'yxati
                  </h4>
                </div>
                <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
                  Jami: {adminPhoneNumbers.length} ta admin
                </span>
              </div>

              <div className="space-y-3">
                {/* Master Admin Card */}
                <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-50 to-amber-100/60 border-2 border-amber-300 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 font-black flex items-center justify-center shadow-xs">
                      👑
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-black text-slate-900 tracking-wide">
                          {MASTER_ADMIN_PHONE}
                        </span>
                        <span className="bg-amber-400 text-slate-950 font-black text-[9px] px-2 py-0.5 rounded-full uppercase tracking-wider">
                          Asosiy Bosh Administrator
                        </span>
                      </div>
                      <span className="text-[11px] text-amber-900 font-medium block mt-0.5">
                        Tizim egasi (O'chirib bo'lmaydi)
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-800 bg-amber-200/70 px-3 py-1.5 rounded-xl border border-amber-300">
                    <Check className="w-4 h-4 text-emerald-700" />
                    <span>Doimiy Faol</span>
                  </div>
                </div>

                {/* Additional Admin Cards */}
                {adminPhoneNumbers
                  .filter((p) => p.replace(/\D/g, '') !== MASTER_ADMIN_PHONE_DIGITS)
                  .map((phone, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-2xl bg-slate-50 hover:bg-slate-100/80 border border-slate-200 flex items-center justify-between gap-4 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#0C0D0E] text-white font-black flex items-center justify-center shadow-xs text-xs">
                          <ShieldCheck className="w-5 h-5 text-amber-400" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-neutral-900 tracking-wide">
                              {phone}
                            </span>
                            <span className="bg-amber-100 text-amber-800 font-bold text-[9px] px-2 py-0.5 rounded-full">
                              Qo'shimcha Admin
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-500 block mt-0.5">
                            To'liq moderatsiya va statistika huquqiga ega
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={() => handleRemoveAdmin(phone)}
                        disabled={adminSubmitting}
                        title="Adminlik huquqini bekor qilish"
                        className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-rose-700 hover:text-white bg-rose-50 hover:bg-rose-600 rounded-xl border border-rose-200 transition-all cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">O'chirish</span>
                      </button>
                    </div>
                  ))}

                {adminPhoneNumbers.filter((p) => p.replace(/\D/g, '') !== MASTER_ADMIN_PHONE_DIGITS).length === 0 && (
                  <div className="text-center py-6 text-slate-400 text-xs">
                    Hozircha qo'shimcha adminlar yo'q. Chap tarafdagi forma orqali yangi admin qo'shishingiz mumkin.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
