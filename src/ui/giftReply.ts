/** Ce qu'on dit après l'envoi d'un objet ou d'un œuf à un ami. */
import { t } from '../i18n'
import type { GiftReply } from '../sync'

export function giftMessage(reply: GiftReply, egg = false): string {
  if (reply.ok) {
    return egg
      ? t('Œuf envoyé.', 'Egg sent.', 'Ei verschickt.')
      : t('Objet envoyé.', 'Item sent.', 'Gegenstand verschickt.')
  }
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
  if (reply.reason === 'unconfirmed') {
    return t(
      'Le serveur ne répond pas : l’envoi sera confirmé dès qu’il répond.',
      'The server is not responding: sending will be confirmed once it does.',
      'Der Server antwortet nicht: Der Versand wird bestätigt, sobald er antwortet.',
    )
  }
  if (reply.reason === 'pending') {
    return t(
      'Un envoi attend encore la réponse du serveur.',
      'A gift is still waiting for the server to answer.',
      'Ein Geschenk wartet noch auf die Antwort des Servers.',
    )
  }
  // Un ancien serveur ne répond pas, ou la connexion est coupée.
  if (reply.reason === 'offline') {
    return t(
      'Le serveur ne répond pas : envoi non confirmé.',
      'The server is not responding: sending not confirmed.',
      'Der Server antwortet nicht: Versand nicht bestätigt.',
    )
  }
  return egg
    ? t('L’œuf n’est pas parti.', 'The egg was not sent.', 'Das Ei ging nicht raus.')
    : t('L’objet n’est pas parti.', 'The item was not sent.', 'Der Gegenstand ging nicht raus.')
}
