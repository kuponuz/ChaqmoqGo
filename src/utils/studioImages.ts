import heroBannerImg from '../assets/images/uzum_hero_banner_1794888283413.jpg';
import sneakersStudioImg from '../assets/images/product_sneakers_studio_1794888282979.jpg';
import teapotStudioImg from '../assets/images/product_teapot_studio_1794888284359.jpg';
import jacketStudioImg from '../assets/images/product_jacket_studio_1794888284977.jpg';
import { Deal } from '../types';

export const HERO_BANNER_IMAGE = heroBannerImg;

const STUDIO_DEAL_MAP: Record<string, string> = {
  'deal-jacket': jacketStudioImg,
  'deal-tea-set': teapotStudioImg,
  'deal-cookware': teapotStudioImg,
  'deal-sneakers': sneakersStudioImg,
};

export function resolveDealImage(deal: Pick<Deal, 'id' | 'imageUrl' | 'category' | 'title'>): string {
  if (deal.imageUrl && deal.imageUrl.startsWith('data:')) {
    return deal.imageUrl;
  }
  if (STUDIO_DEAL_MAP[deal.id]) {
    return STUDIO_DEAL_MAP[deal.id];
  }
  const lowerTitle = (deal.title || '').toLowerCase();
  const lowerCat = (deal.category || '').toLowerCase();
  if (lowerTitle.includes('krossovka') || lowerCat.includes('poyabzal')) {
    return sneakersStudioImg;
  }
  if (lowerTitle.includes('choynak') || lowerCat.includes('idish')) {
    return teapotStudioImg;
  }
  if (lowerTitle.includes('kurtka')) {
    return jacketStudioImg;
  }
  return deal.imageUrl || heroBannerImg;
}
