/**
 * Panier côté client (localStorage). Le site Astro est headless : on gère le
 * panier localement, et on ne bascule vers le checkout Shopify qu'au paiement
 * (via un permalink /cart/{variant}:{qty},…).
 */
import { parametresOrigine } from './attribution';

export interface CartLine {
  variantId: string;
  slug: string;
  title: string;
  priceCents: number;
  qty: number;
  image: string;
  href: string;
  /** Carte cadeau : pas d'expédition (code envoyé par email), et exclue du
   *  seuil de livraison offerte, comme le fait Shopify au paiement. */
  giftCard?: boolean;
}

const KEY = 'paolisa_cart_v1';
export const SHOP = 'paolisa-studio.myshopify.com';

export function getCart(): CartLine[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as CartLine[]) : [];
  } catch {
    return [];
  }
}

function save(cart: CartLine[]) {
  localStorage.setItem(KEY, JSON.stringify(cart));
  document.dispatchEvent(new CustomEvent('cart:change', { detail: cart }));
}

export function addItem(line: CartLine) {
  const cart = getCart();
  const existing = cart.find((l) => l.variantId === line.variantId);
  if (existing) existing.qty += line.qty;
  else cart.push({ ...line });
  save(cart);
}

export function setQty(variantId: string, qty: number) {
  const cart = getCart();
  const l = cart.find((x) => x.variantId === variantId);
  if (!l) return;
  l.qty = Math.max(1, Math.min(99, qty));
  save(cart);
}

export function removeItem(variantId: string) {
  save(getCart().filter((l) => l.variantId !== variantId));
}

export function clear() {
  save([]);
}

export function count(): number {
  return getCart().reduce((n, l) => n + l.qty, 0);
}

export function subtotalCents(): number {
  return getCart().reduce((n, l) => n + l.priceCents * l.qty, 0);
}

export function money(cents: number): string {
  return (cents / 100).toLocaleString('fr-BE', { style: 'currency', currency: 'EUR' });
}

/** Sous-total des articles à expédier (sans les cartes cadeaux). */
export function shippableSubtotalCents(): number {
  return getCart().filter((l) => !l.giftCard).reduce((n, l) => n + l.priceCents * l.qty, 0);
}
/** Panier composé uniquement de cartes cadeaux : rien à expédier. */
export function onlyGiftCards(): boolean {
  const cart = getCart();
  return cart.length > 0 && cart.every((l) => l.giftCard);
}

/** Livraison offerte dès 60 € d'achat (cartes cadeaux non comprises). */
export const FREE_SHIPPING_CENTS = 6000;
export function freeShipping(): boolean {
  return shippableSubtotalCents() >= FREE_SHIPPING_CENTS;
}
export function remainingForFree(): number {
  return Math.max(0, FREE_SHIPPING_CENTS - shippableSubtotalCents());
}

/**
 * Permalink Shopify : construit le panier puis redirige vers le checkout.
 * L'origine de la visite (Instagram, Pinterest, newsletter…) est attachée au
 * lien, pour que la commande arrive dans l'admin Shopify avec sa provenance.
 */
export function checkoutUrl(): string {
  const cart = getCart();
  if (!cart.length) return '#';
  const items = cart.map((l) => `${l.variantId}:${l.qty}`).join(',');
  const origine = parametresOrigine();
  const suffixe = origine ? `&${origine}` : '';
  return `https://${SHOP}/cart/${items}?return_to=/checkout${suffixe}`;
}
