/**
 * Habillage des fêtes (décembre 2026), validé par Bronté le 29/11/2026 :
 * option « B », accent bordeaux sur la DA actuelle (fond ivoire conservé,
 * rayures bordeaux et crème façon papier cadeau), plus un guide cadeaux par
 * budget (/cadeaux).
 *
 * Deux dates, deux mécanismes :
 *  • dateLimiteNoel : lue DANS LE NAVIGATEUR par la barre du haut. Le message
 *    « Commandez avant le 12.12 » disparaît tout seul le 13 au matin, sans
 *    redéploiement (le site est statique, une date lue au build ne bougerait pas).
 *  • finHabillage : lue AU BUILD. Le premier déploiement après cette date
 *    retire tout l'habillage (hero, couleur de la barre, entrée de menu).
 *    Pour le retirer pile à la date : relancer un déploiement sur Vercel.
 *
 * Date limite fixée par Bronté (production Selfnamed à la commande) :
 * 12 décembre au plus tard.
 */
export const FETES = {
  dateLimiteNoel: '2026-12-12T23:59:59+01:00',
  dateLimiteLabel: '12.12',
  finHabillage: '2027-01-06T23:59:59+01:00',
  bordeaux: '#6E1F2B',
  bordeauxClair: '#EBD3D3',
} as const;

export const fetesActives = (now: Date = new Date()): boolean =>
  now.getTime() < new Date(FETES.finHabillage).getTime();

/** Tranches du guide cadeaux, en centimes (bornes : min inclus, max exclu). */
export const TRANCHES = [
  { id: 'moins-de-30', label: 'Moins de 30 €', hint: 'Tonique, mousse', min: 0, max: 3000 },
  { id: 'de-30-a-60', label: 'De 30 à 60 €', hint: 'Crème de nuit, sérum', min: 3000, max: 6000 },
  { id: 'duos-et-packs', label: 'Nos duos et packs', hint: '60 €, livraison offerte', min: 6000, max: Infinity },
] as const;

/** Duos à offrir (prix recalculés à partir du catalogue, jamais en dur).
 *  prixCents = prix de l'ensemble (décision de Bronté le 29/11 : tous à 60 €,
 *  livraison offerte). La remise est faite par Shopify au paiement, par des
 *  remises automatiques « achetez X, obtenez Y » créées le 29/11 :
 *    duo éclat    : sérum acheté, contour des yeux -17 €  (DiscountAutomaticNode/2299705033036)
 *    duo LA NOTTE : crème de nuit achetée, concentré -7 €  (DiscountAutomaticNode/2299705164108)
 *    trio         : mousse + huile-lait achetées, tonique -15 € (DiscountAutomaticNode/2299705196876)
 *  Elles se cumulent entre elles et avec la livraison offerte, pas avec les codes.
 *  Si un prix change ici, changer aussi la remise dans Shopify (et inversement).
 *  Chaque ensemble s'affiche comme un paquet cadeau (<GiftBox />) qui
 *  s'ouvre au clic sur les produits, chacun avec sa propre photo. */
export const DUOS = [
  {
    id: 'duo-eclat',
    title: 'Le duo éclat',
    pitch: 'Le sérum et le contour des yeux : les deux premiers gestes du matin.',
    slugs: ['serum', 'contour-yeux'],
    prixCents: 6000,
  },
  {
    id: 'duo-nuit',
    title: 'Le duo LA NOTTE',
    pitch: 'Le concentré et la crème de nuit, pour un soin du soir complet.',
    slugs: ['concentre-nuit', 'creme-nuit'],
    prixCents: 6000,
  },
  {
    id: 'trio-demaquillage',
    title: 'Le trio démaquillage',
    pitch: 'Mousse, huile-lait et tonique : le double nettoyage, en entier.',
    slugs: ['mousse-nettoyante', 'huile-lait-demaquillante', 'tonique'],
    prixCents: 6000,
  },
] as const;

/**
 * Carte cadeau Shopify (demande de Bronté le 29/11) : vraie carte cadeau
 * Shopify, le code unique est généré par Shopify et envoyé par email à
 * l'acheteur après paiement. Montants choisis par Bronté : 30, 50, 75, 100 €.
 *
 * Les variantIds viennent du produit Shopify « Carte cadeau Paolisa »
 * (handle carte-cadeau, gid://shopify/Product/16377955320140, créé le 29/11/2026,
 * publié sur Online Store, POS, Shop et Paolisa Headless). Tant qu'ils sont vides, la section n'apparaît pas
 * sur le site.
 */
export const CARTE_CADEAU = {
  handle: 'carte-cadeau',
  image: '/hero/fetes/carte-cadeau.png',
  montants: [
    { euros: 30, variantId: '60288878969164' },
    { euros: 50, variantId: '60288879001932' },
    { euros: 75, variantId: '60288879034700' },
    { euros: 100, variantId: '60288879067468' },
  ],
};
export const carteCadeauDispo = (): boolean => CARTE_CADEAU.montants.every((m) => m.variantId);
