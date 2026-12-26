import { Deal } from '../types';

export const HERO_BANNER_IMAGE = '';

export function resolveDealImage(deal: Pick<Deal, 'id' | 'imageUrl' | 'category' | 'title'>): string {
  return deal.imageUrl || '';
}
