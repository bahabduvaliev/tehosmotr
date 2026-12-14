import { ru, type Dict } from './ru';
import { uz } from './uz';

export type Lang = 'ru' | 'uz';
export type PageKey = 'home' | 'inspection' | 'gas' | 'contacts' | 'privacy' | 'review' | 'thanks';

export const dict: Record<Lang, Dict> = { ru, uz };
export const t = (lang: Lang) => dict[lang];

/** Адреса страниц в обеих языковых версиях. */
export const routes: Record<PageKey, Record<Lang, string>> = {
  // Узбекская версия основная (корень сайта), русская — в /ru/
  home: { uz: '/', ru: '/ru/' },
  inspection: { uz: '/texnik-korik/', ru: '/ru/tehosmotr/' },
  gas: { uz: '/gbo-opressovka/', ru: '/ru/opressovka-gbo/' },
  contacts: { uz: '/kontaktlar/', ru: '/ru/kontakty/' },
  privacy: { uz: '/maxfiylik/', ru: '/ru/privacy/' },
  review: { uz: '/sharh/', ru: '/ru/otzyv/' },
  thanks: { uz: '/rahmat/', ru: '/ru/spasibo/' },
};

/** Страницы, которые попадают в sitemap и индексируются. */
export const indexable: PageKey[] = ['home', 'inspection', 'gas', 'contacts', 'privacy'];

export const lawName: Record<Lang, string> = { ru: 'ПКМ № 978', uz: 'VMQ 978-son' };
export type { Dict };
