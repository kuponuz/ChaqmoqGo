import { Deal, Store, AppNotification, PlatformStats } from '../types';

export const UZBEKISTAN_REGIONS = [
  'Barcha viloyatlar',
  'Toshkent shahri',
  'Toshkent viloyati',
  'Samarqand',
  'Farg\'ona',
  'Andijon',
  'Buxoro',
  'Namangan',
  'Qashqadaryo',
  'Surxondaryo',
  'Xorazm',
  'Navoiy',
  'Jizzax',
  'Sirdaryo',
  'Qoraqalpog\'iston'
];

export const TASHKENT_DISTRICTS = [
  'Barcha tumanlar',
  'Yunusobod',
  'Chilonzor',
  'Mirzo Ulug\'bek',
  'Yakkasaroy',
  'Mirobod',
  'Shayxontohur',
  'Olmazor',
  'Uchtepa',
  'Yashnobod',
  'Sergeli',
  'Yangihayot',
  'Bektemir'
];

export const REGION_DISTRICTS: Record<string, string[]> = {
  'Barcha viloyatlar': ['Barcha tumanlar'],
  'Toshkent shahri': TASHKENT_DISTRICTS,
  'Toshkent viloyati': [
    'Barcha tumanlar',
    'Chirchiq sh.',
    'Olmaliq sh.',
    'Angren sh.',
    'Bo\'stonliq',
    'Qibray',
    'Zangiota',
    'Yangiyo\'l',
    'Oqqo\'rg\'on'
  ],
  'Samarqand': [
    'Barcha tumanlar',
    'Samarqand sh.',
    'Urgut',
    'Kattaqo\'rg\'on',
    'Pastdarg\'om',
    'Payariq',
    'Bulung\'ur'
  ],
  'Farg\'ona': [
    'Barcha tumanlar',
    'Farg\'ona sh.',
    'Qo\'qon sh.',
    'Marg\'ilon sh.',
    'Quva',
    'Rishton',
    'Bog\'dod'
  ],
  'Andijon': [
    'Barcha tumanlar',
    'Andijon sh.',
    'Asaka',
    'Shahrixon',
    'Xo\'jaobod',
    'Baliqchi',
    'Qo\'rg\'ontepa'
  ],
  'Buxoro': [
    'Barcha tumanlar',
    'Buxoro sh.',
    'G\'ijduvon',
    'Kogon sh.',
    'Vobkent',
    'Jondor'
  ],
  'Namangan': [
    'Barcha tumanlar',
    'Namangan sh.',
    'Chust',
    'To\'raqo\'rg\'on',
    'Uychi',
    'Pop'
  ],
  'Qashqadaryo': [
    'Barcha tumanlar',
    'Qarshi sh.',
    'Shahrisabz',
    'Koson',
    'Kitob',
    'G\'uzor'
  ],
  'Surxondaryo': [
    'Barcha tumanlar',
    'Termiz sh.',
    'Denov',
    'Sherobod',
    'Boysun'
  ],
  'Xorazm': [
    'Barcha tumanlar',
    'Urganch sh.',
    'Xiva sh.',
    'Gurlan',
    'Xonqa'
  ],
  'Navoiy': [
    'Barcha tumanlar',
    'Navoiy sh.',
    'Zarafshon sh.',
    'Karmana',
    'Qiziltepa'
  ],
  'Jizzax': [
    'Barcha tumanlar',
    'Jizzax sh.',
    'Zomin',
    'G\'allaorol',
    'Do\'stlik'
  ],
  'Sirdaryo': [
    'Barcha tumanlar',
    'Guliston sh.',
    'Yangiyer sh.',
    'Shirin sh.',
    'Boyovut'
  ],
  'Qoraqalpog\'iston': [
    'Barcha tumanlar',
    'Nukus sh.',
    'Qo\'ng\'irot',
    'Beruniy',
    'To\'rtko\'l',
    'Mo\'ynoq'
  ]
};

export const CATEGORIES = [
  { id: 'all', name: 'Barcha toifalar', icon: 'Sparkles' },
  { id: 'Mebel', name: 'Mebel', icon: 'Home' },
  { id: 'Qurilish va taʼmirlash', name: 'Qurilish va taʼmirlash', icon: 'Wrench' },
  { id: 'Santexnika', name: 'Santexnika', icon: 'Droplets' },
  { id: 'Yoritish', name: 'Yoritish & Lyustralar', icon: 'Lightbulb' },
  { id: 'Elektrika', name: 'Elektrika & Kabellar', icon: 'Zap' },
  { id: 'Bo\'yoq va lak materiallari', name: 'Bo\'yoq va laklar', icon: 'Paintbrush' },
  { id: 'Isitish', name: 'Isitish & Radiatorlar', icon: 'Flame' },
  { id: 'Ventilyatsiya', name: 'Ventilyatsiya', icon: 'Wind' },
  { id: 'Qurilish-pardoz materiallari', name: 'Qurilish-pardoz materiallari', icon: 'Layers' },
  { id: 'Qurilish uskunalari', name: 'Qurilish uskunalari & Generatorlar', icon: 'Truck' },
  { id: 'Mahkamlagichlar va armatura', name: 'Mahkamlagichlar & Samorezlar', icon: 'Anchor' },
  { id: 'Shaxsiy himoya vositalari', name: 'Shaxsiy himoya vositalari', icon: 'Shield' },
  { id: 'Tayyor uylar, hammomlar va garajlar', name: 'Tayyor uylar & Hammomlar', icon: 'Warehouse' },
  { id: 'Elektronika', name: 'Elektronika & Smartfonlar', icon: 'Smartphone' },
  { id: 'Maishiy texnika', name: 'Maishiy texnika', icon: 'Tv' },
  { id: 'Kiyim', name: 'Kiyim-kechak', icon: 'Shirt' },
  { id: 'Poyabzallar', name: 'Poyabzallar & Krossovkalar', icon: 'Footprints' },
  { id: 'Aksessuarlar', name: 'Aksessuarlar & Soatlar', icon: 'Watch' },
  { id: 'Goʻzallik va parvarish', name: 'Goʻzallik va parvarish', icon: 'Sparkles' },
  { id: 'Salomatlik', name: 'Salomatlik & Tibbiy jihozlar', icon: 'HeartPulse' },
  { id: 'Uy-roʻzgʻor buyumlari', name: 'Uy-roʻzgʻor buyumlari', icon: 'Utensils' },
  { id: 'Turizm, baliq ovi va ovchilik', name: 'Turizm, baliq ovi va ovchilik', icon: 'Compass' },
  { id: 'Avtotovarlar', name: 'Avtotovarlar & Moylar', icon: 'Car' },
  { id: 'Bolalar tovarlari', name: 'Bolalar tovarlari & O\'yinchoqlar', icon: 'Baby' },
  { id: 'Sport va hordiq', name: 'Sport va hordiq', icon: 'Dumbbell' },
  { id: 'Oziq-ovqat mahsulotlari', name: 'Oziq-ovqat mahsulotlari', icon: 'Apple' },
  { id: 'Dacha, bogʻ va tomorqa', name: 'Dacha, bogʻ va tomorqa', icon: 'Sprout' },
  { id: 'Kitoblar', name: 'Kitoblar & Kanselyariya', icon: 'Book' }
];

export const INITIAL_STORES: Store[] = [];

export const INITIAL_DEALS: Deal[] = [];

export const INITIAL_NOTIFICATIONS: AppNotification[] = [];

export const INITIAL_STATS: PlatformStats = {
  totalReservations: 0,
  totalMoneySavedUz: 0,
  activeDealsCount: 0,
  totalStoresCount: 0,
};
