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
  { id: 'plus-de-60', label: 'Plus de 60 €', hint: 'Duos, livraison offerte', min: 6000, max: Infinity },
] as const;

/** Duos à offrir (prix recalculés à partir du catalogue, jamais en dur).
 *  `scene` = la composition de l'image unique de la carte (retour de Bronté le
 *  29/11 : « une seule image avec les produits, un seul fond ») : flacons
 *  détourés posés ensemble, du fond vers l'avant. h = hauteur en px,
 *  dy = petit décalage vers le bas pour donner de la profondeur. */
export const DUOS = [
  {
    id: 'duo-eclat',
    title: 'Le duo éclat',
    pitch: 'Le sérum et le contour des yeux : les deux premiers gestes du matin.',
    slugs: ['serum', 'contour-yeux'],
    scene: [
      { src: '/hero/duo/serum.webp', h: 150, dy: 0 },
      { src: '/hero/fetes/contour-yeux.webp', h: 120, dy: 6 },
    ],
  },
  {
    id: 'duo-nuit',
    title: 'Le duo LA NOTTE',
    pitch: 'Le concentré et la crème de nuit, pour un soin du soir complet.',
    slugs: ['concentre-nuit', 'creme-nuit'],
    scene: [
      { src: '/hero/fetes/creme-nuit.webp', h: 170, dy: 0 },
      { src: '/hero/fetes/concentre-nuit.webp', h: 110, dy: 6 },
    ],
  },
  {
    id: 'trio-demaquillage',
    title: 'Le trio démaquillage',
    pitch: 'Mousse, huile-lait et tonique : le double nettoyage, en entier.',
    slugs: ['mousse-nettoyante', 'huile-lait-demaquillante', 'tonique'],
    scene: [
      { src: '/hero/duo/mousse.webp', h: 160, dy: 0 },
      { src: '/hero/duo/tonique.webp', h: 185, dy: 4 },
      { src: '/hero/fetes/huile-lait.webp', h: 160, dy: 8 },
    ],
  },
] as const;
