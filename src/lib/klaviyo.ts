/**
 * Klaviyo — helpers serveur uniquement.
 * Documentation : https://developers.klaviyo.com/en/reference/api_overview
 *
 * Ne jamais importer ce module dans un composant client.
 */

const KLAVIYO_BASE = 'https://a.klaviyo.com/api';
const KLAVIYO_REVISION = '2025-10-15';

const apiKey = import.meta.env.KLAVIYO_API_KEY;
const listId = import.meta.env.KLAVIYO_LIST_ID;

const baseHeaders = (): Record<string, string> => ({
  Authorization: `Klaviyo-API-Key ${apiKey ?? ''}`,
  Accept: 'application/vnd.api+json',
  'Content-Type': 'application/vnd.api+json',
  revision: KLAVIYO_REVISION,
});

export const isKlaviyoConfigured = (): boolean => Boolean(apiKey && listId);

export type NewsletterSourceKey = 'footer' | 'waitlist' | 'article' | 'popup';

/**
 * Canal d'acquisition, tel que lib/attribution.ts l'a détecté côté client.
 * `courante` = ce qui a amené l'inscrite aujourd'hui, `premiere` = ce qui lui
 * a fait découvrir la marque. Les deux diffèrent souvent, et c'est justement
 * l'information utile : Instagram fait découvrir, l'email fait acheter.
 */
export interface OrigineInscription {
  courante: string;
  premiere: string;
}

/**
 * Inscrit un email à la liste newsletter avec consentement.
 * Référence : https://developers.klaviyo.com/en/reference/subscribe_profiles
 *
 * En plus de l'inscription à la liste, déclenche un événement Klaviyo
 * « Newsletter Signup » avec la source précise (footer/waitlist/article).
 * Les événements s'accumulent (un par inscription), contrairement à $source
 * qui s'écrase à chaque update — ce qui permet de segmenter durablement.
 *
 * Renvoie { ok: true } en succès, { ok: false, error } en cas d'échec.
 */
export interface WaitlistContext {
  /** Titre du produit attendu, ex. "Concentré nuit" — vide si non précisé. */
  product: string;
  /** product.tier du catalogue (essentiel/solaire/craquage/nuit) — "nuit" =
   *  LA NOTTE, permet de cibler toute la gamme en une seule condition Klaviyo
   *  plutôt que de lister les 6 titres produit un par un. */
  group: string;
  /** Chemin de la fiche produit d'origine, ex. "/produit/concentre-nuit". */
  page: string;
}

export async function subscribeNewsletter(
  email: string,
  source = 'Site paolisa.eu — formulaire footer',
  sourceKey: NewsletterSourceKey = 'footer',
  birthday?: string,
  origine?: OrigineInscription,
  waitlist?: WaitlistContext
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isKlaviyoConfigured()) {
    return { ok: false, error: 'KLAVIYO_API_KEY ou KLAVIYO_LIST_ID manquante.' };
  }

  const body = {
    data: {
      type: 'profile-subscription-bulk-create-job',
      attributes: {
        custom_source: source,
        profiles: {
          data: [
            {
              type: 'profile',
              attributes: {
                email,
                /* Pas de `properties` ici : Klaviyo les refuse désormais sur cet
                   endpoint (« 'properties' is not a valid field », erreur 400 vue le
                   29/11/2026, toutes les inscriptions échouaient). Elles sont
                   envoyées juste après par setProfileProperties(). */
                subscriptions: {
                  email: {
                    marketing: {
                      consent: 'SUBSCRIBED',
                    },
                  },
                },
              },
            },
          ],
        },
      },
      relationships: {
        list: {
          data: {
            type: 'list',
            id: listId,
          },
        },
      },
    },
  };

  try {
    const res = await fetch(
      `${KLAVIYO_BASE}/profile-subscription-bulk-create-jobs/`,
      {
        method: 'POST',
        headers: baseHeaders(),
        body: JSON.stringify(body),
      }
    );

    if (res.status === 202 || res.status === 200) {
      // Propriétés du profil (anniversaire, origine) : ne bloque pas l'inscription.
      try {
        await setProfileProperties(email, {
          ...(birthday ? { Birthday: birthday } : {}),
          ...(origine?.courante ? { 'Origine inscription': origine.courante } : {}),
          ...(origine?.premiere ? { 'Origine premiere visite': origine.premiere } : {}),
        });
      } catch (propErr) {
        console.error('[klaviyo] profile properties failed (non-blocking)', propErr);
      }
      // Tracking événement source — ne bloque pas l'inscription si ça échoue.
      try {
        await trackNewsletterSignupEvent(email, sourceKey, source, origine, waitlist);
      } catch (eventErr) {
        console.error('[klaviyo] event tracking failed (non-blocking)', eventErr);
      }
      return { ok: true };
    }

    const text = await res.text();
    return { ok: false, error: `Klaviyo ${res.status} : ${text.slice(0, 300)}` };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unknown Klaviyo error',
    };
  }
}

/**
 * Crée ou met à jour le profil avec des propriétés personnalisées
 * (POST /profile-import/ = upsert par email).
 */
async function setProfileProperties(email: string, properties: Record<string, string>): Promise<void> {
  if (!Object.keys(properties).length) return;
  const res = await fetch(`${KLAVIYO_BASE}/profile-import/`, {
    method: 'POST',
    headers: baseHeaders(),
    body: JSON.stringify({ data: { type: 'profile', attributes: { email, properties } } }),
  });
  if (res.status !== 200 && res.status !== 201) {
    const text = await res.text();
    throw new Error(`Klaviyo profile-import ${res.status} : ${text.slice(0, 200)}`);
  }
}

/**
 * Déclenche un événement « Newsletter Signup » sur le profil. Idéal pour
 * segmenter par source d'inscription (waitlist vs footer vs article).
 *
 * Les événements Klaviyo s'accumulent (un par inscription), contrairement à
 * $source qui s'écrase à chaque update.
 */
async function trackNewsletterSignupEvent(
  email: string,
  sourceKey: NewsletterSourceKey,
  sourceLabel: string,
  origine?: OrigineInscription,
  waitlist?: WaitlistContext
): Promise<void> {
  const eventBody = {
    data: {
      type: 'event',
      attributes: {
        properties: {
          source: sourceKey,
          source_label: sourceLabel,
          page: waitlist?.page || (sourceKey === 'waitlist' ? '/huile/no-01' : '/'),
          origine: origine?.courante || 'inconnue',
          origine_premiere: origine?.premiere || 'inconnue',
          ...(waitlist?.product ? { waitlist_product: waitlist.product } : {}),
          ...(waitlist?.group ? { waitlist_group: waitlist.group } : {}),
        },
        time: new Date().toISOString(),
        metric: {
          data: {
            type: 'metric',
            attributes: { name: 'Newsletter Signup' },
          },
        },
        profile: {
          data: {
            type: 'profile',
            attributes: { email },
          },
        },
      },
    },
  };

  const res = await fetch(`${KLAVIYO_BASE}/events/`, {
    method: 'POST',
    headers: baseHeaders(),
    body: JSON.stringify(eventBody),
  });

  if (res.status !== 202 && res.status !== 200) {
    const text = await res.text();
    throw new Error(`Klaviyo event ${res.status} : ${text.slice(0, 200)}`);
  }
}

/**
 * Crée ou met à jour un profil Klaviyo + déclenche un événement.
 * Utilisé pour le formulaire de contact (§4.6).
 *
 * Référence : https://developers.klaviyo.com/en/reference/create_event
 */

/**
 * Déclenche un événement « Product Review Submitted » à chaque nouvel avis
 * (voir lib/reviews.ts). Les avis naissent en Brouillon (invisibles sur le
 * site) — cet événement notifie Bronté par email avec deux liens cliquables
 * (publish_url / reject_url, propriétés de l'événement) qui appellent
 * /api/reviews/moderate en un clic, sans passer par l'admin Shopify.
 * N'échoue jamais bruyamment : appelée en best-effort depuis submitReview.
 */
export async function trackReviewSubmission(input: {
  reviewId: string;
  productGid: string;
  rating: number;
  authorName: string;
  title?: string;
  body: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!apiKey) {
    return { ok: false, error: 'KLAVIYO_API_KEY manquante.' };
  }

  const siteBase = 'https://paolisa.eu';
  const encodedId = encodeURIComponent(input.reviewId);
  const publishUrl = `${siteBase}/api/reviews/moderate?id=${encodedId}&action=publish`;
  const rejectUrl = `${siteBase}/api/reviews/moderate?id=${encodedId}&action=reject`;

  const eventBody = {
    data: {
      type: 'event',
      attributes: {
        properties: {
          product_gid: input.productGid,
          rating: input.rating,
          author_name: input.authorName,
          title: input.title ?? '(sans titre)',
          body: input.body,
          publish_url: publishUrl,
          reject_url: rejectUrl,
        },
        time: new Date().toISOString(),
        metric: {
          data: {
            type: 'metric',
            attributes: { name: 'Product Review Submitted' },
          },
        },
        profile: {
          data: {
            type: 'profile',
            attributes: { email: 'collabs@paolisa.eu' },
          },
        },
      },
    },
  };

  try {
    const res = await fetch(`${KLAVIYO_BASE}/events/`, {
      method: 'POST',
      headers: baseHeaders(),
      body: JSON.stringify(eventBody),
    });

    if (res.status === 202 || res.status === 200) {
      return { ok: true };
    }

    const text = await res.text();
    return { ok: false, error: `Klaviyo ${res.status} : ${text.slice(0, 300)}` };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unknown Klaviyo error',
    };
  }
}

export async function trackContactSubmission(input: {
  email: string;
  name?: string;
  subject?: string;
  message: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!apiKey) {
    return { ok: false, error: 'KLAVIYO_API_KEY manquante.' };
  }

  // Étape 1 — upsert le profil avec ses attributs.
  const profileBody = {
    data: {
      type: 'profile',
      attributes: {
        email: input.email,
        first_name: input.name,
        properties: {
          last_contact_subject: input.subject ?? '',
          last_contact_at: new Date().toISOString(),
        },
      },
    },
  };

  try {
    await fetch(`${KLAVIYO_BASE}/profiles/`, {
      method: 'POST',
      headers: baseHeaders(),
      body: JSON.stringify(profileBody),
    });
  } catch {
    // Profile peut déjà exister — on continue, l'événement se rattachera quand même.
  }

  // Étape 2 — événement « Contact form submitted ».
  const eventBody = {
    data: {
      type: 'event',
      attributes: {
        properties: {
          subject: input.subject ?? '(sans sujet)',
          message: input.message,
          source: 'paolisa.eu',
        },
        time: new Date().toISOString(),
        metric: {
          data: {
            type: 'metric',
            attributes: { name: 'Contact form submitted' },
          },
        },
        profile: {
          data: {
            type: 'profile',
            attributes: { email: input.email, first_name: input.name },
          },
        },
      },
    },
  };

  try {
    const res = await fetch(`${KLAVIYO_BASE}/events/`, {
      method: 'POST',
      headers: baseHeaders(),
      body: JSON.stringify(eventBody),
    });

    if (res.status === 202 || res.status === 200) {
      return { ok: true };
    }

    const text = await res.text();
    return { ok: false, error: `Klaviyo ${res.status} : ${text.slice(0, 300)}` };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unknown Klaviyo error',
    };
  }
}
