/** Ce qu'on dit après l'envoi d'un objet à un ami. */
import { t } from '../i18n'
import type { GiftReply } from '../sync'

export function giftMessage(reply: GiftReply): string {
  if (reply.ok) return t('Objet envoyé.', 'Item sent.', 'Gegenstand verschickt.')
  if (reply.reason === 'full') {
    return t(
      'Assez de cadeaux l’attendent déjà.',
      'Enough gifts are already waiting for them.',
      'Es warten schon genug Geschenke.',
    )
  }
  if (reply.reason === 'not-friend') {
    return t(
      'Vous n’êtes plus amis des deux côtés.',
      'You are no longer friends on both sides.',
      'Ihr seid nicht mehr auf beiden Seiten befreundet.',
    )
  }
  return t('L’objet n’est pas parti.', 'The item was not sent.', 'Der Gegenstand ging nicht raus.')
}
