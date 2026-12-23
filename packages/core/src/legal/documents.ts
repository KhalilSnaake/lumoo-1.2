// Contenu légal partagé (mobile + web) — Lumoo, e-commerce Mali.
// Source unique : mobile et web importent ces données et les rendent avec leur propre UI.
//
// ⚠️ MODÈLE à faire valider par un juriste avant publication.
// Les éléments entre crochets [...] sont à compléter avec les infos réelles de la société.
// Tant qu'il en reste, ou que la relecture n'est pas confirmée, LEGAL_DOCS_DRAFT reste à true
// (bandeau « Modèle à faire valider » affiché sur le site et l'appli).

export type LegalSection = { heading: string; paragraphs: string[] };

export interface LegalDoc {
  slug: string;
  title: string;
  intro?: string;
  sections: LegalSection[];
}

/** Vrai tant que les textes ne sont pas complétés et relus par un juriste. */
export const LEGAL_DOCS_DRAFT = true;

export const LEGAL_DOCS: Record<string, LegalDoc> = {
  apropos: {
    slug: "apropos",
    title: "À propos de Lumoo",
    intro: "Découvrez la mission, les valeurs et l'équipe derrière Lumoo.",
    sections: [
      {
        heading: "Notre Mission",
        paragraphs: [
          "Lumoo est une plateforme d'e-commerce qui connecte les producteurs et commerçants du Mali directement aux consommateurs. Notre mission est de faciliter l'accès à des produits alimentaires frais et de qualité, tout en soutenant l'économie locale malienne.",
          "Nous croyons que chaque famille mérite accès à des produits de qualité, livrés rapidement et à des prix justes.",
        ],
      },
      {
        heading: "Nos Valeurs",
        paragraphs: [
          "🟢 Qualité : Nous sélectionnons les meilleurs produits et producteurs locaux.",
          "💚 Confiance : La transparence et l'honnêteté guident chaque interaction.",
          "🚀 Innovation : Nous utilisons la technologie pour simplifier vos courses.",
          "🌍 Responsabilité : Nous soutenons les entrepreneurs locaux du Mali.",
        ],
      },
      {
        heading: "Comment ça marche ?",
        paragraphs: [
          "1. Parcourez nos produits sur le site lumoo.ml ou dans l'application Lumoo",
          "2. Ajoutez-les à votre panier, puis indiquez votre adresse de livraison",
          "3. Vérifiez votre numéro avec le code reçu sur WhatsApp, puis choisissez votre mode de paiement",
          "4. Recevez votre commande chez vous et donnez votre code de livraison au livreur",
          "Paiement par mobile money (Orange Money, Moov Money, Wave) ou en espèces à la livraison, selon les moyens proposés au moment de la commande.",
        ],
      },
      {
        heading: "Pourquoi Lumoo ?",
        paragraphs: [
          "✓ Produits frais et de qualité directement des producteurs",
          "✓ Livraison rapide à Bamako et environs",
          "✓ Prix justes et transparents",
          "✓ Paiements flexibles (mobile money, espèces)",
          "✓ Support client réactif via WhatsApp",
          "✓ Soutien à l'économie locale malienne",
        ],
      },
      {
        heading: "Nos Horaires",
        paragraphs: [
          "Lundi - Samedi : 7h - 20h",
          "Dimanche : Fermé",
          "Les commandes sont livrées le jour même ou le lendemain selon votre localisation.",
        ],
      },
      {
        heading: "Contact & Support",
        paragraphs: [
          "📞 Téléphone / WhatsApp : +223 84 00 72 00",
          "📧 Email : contact@lumoo.ml",
          "📍 Basé à : Bamako, Mali",
          "Nous sommes disponibles pour répondre à toutes vos questions et préoccupations.",
        ],
      },
      {
        heading: "L'Équipe Lumoo",
        paragraphs: [
          "Lumoo a été fondée par une équipe de jeunes entrepreneurs maliens passionnés par la technologie et l'innovation. Nous travaillons chaque jour pour améliorer votre expérience d'achat en ligne et soutenir les producteurs locaux.",
        ],
      },
    ],
  },
  cgu: {
    slug: "cgu",
    title: "Conditions Générales d'Utilisation",
    sections: [
      {
        heading: "1. Objet",
        paragraphs: [
          "Les présentes Conditions Générales d'Utilisation (CGU) encadrent l'accès et l'utilisation du site lumoo.ml et de l'application Lumoo, plateforme de mise en relation pour l'achat de produits au Mali. En créant un compte, vous acceptez ces conditions.",
        ],
      },
      {
        heading: "2. Compte",
        paragraphs: [
          "Vous vous engagez à fournir des informations exactes (nom, téléphone, email) et à les tenir à jour.",
          "Vous êtes responsable de la confidentialité de votre mot de passe et de toute activité réalisée depuis votre compte.",
        ],
      },
      {
        heading: "3. Commandes",
        paragraphs: [
          "Vous parcourez les produits et passez votre commande directement sur le site ou dans l'application. Avant la commande, votre numéro de téléphone est vérifié par un code envoyé sur WhatsApp ; vous choisissez ensuite votre mode de paiement.",
          "Les prix sont affichés en francs CFA (FCFA).",
        ],
      },
      {
        heading: "4. Utilisation acceptable",
        paragraphs: [
          "Vous vous engagez à utiliser le service de manière licite, sans fraude, usurpation d'identité, ni atteinte aux droits d'autrui.",
        ],
      },
      {
        heading: "5. Disponibilité du service",
        paragraphs: [
          "Lumoo s'efforce d'assurer la continuité du service mais ne garantit pas une disponibilité ininterrompue (maintenance, contraintes réseau).",
        ],
      },
      {
        heading: "6. Modification des CGU",
        paragraphs: [
          "Lumoo peut faire évoluer ces CGU. Les modifications s'appliquent dès leur publication sur le site et dans l'application.",
        ],
      },
      {
        heading: "7. Droit applicable",
        paragraphs: [
          "Les présentes CGU sont régies par le droit malien. En cas de litige, compétence est attribuée aux tribunaux de [ville, ex. Bamako].",
        ],
      },
    ],
  },

  cgv: {
    slug: "cgv",
    title: "Conditions Générales de Vente",
    sections: [
      {
        heading: "1. Vendeur",
        paragraphs: [
          "[Raison sociale], [forme juridique], immatriculée au RCCM sous le n° [RCCM], NIF [NIF], dont le siège social est situé à [adresse], Bamako, Mali.",
        ],
      },
      {
        heading: "2. Produits et prix",
        paragraphs: [
          "Les produits sont décrits sur le site et dans l'application. Les prix sont indiqués en FCFA, toutes taxes comprises, et peuvent évoluer. Le prix applicable est celui affiché au moment de la commande.",
        ],
      },
      {
        heading: "3. Commande",
        paragraphs: [
          "La commande est passée sur le site ou dans l'application : vous validez votre panier et votre adresse de livraison, votre numéro de téléphone est vérifié par un code envoyé sur WhatsApp, puis vous choisissez votre mode de paiement. La commande est alors enregistrée avec un numéro de commande. Elle devient ferme après confirmation par le vendeur.",
        ],
      },
      {
        heading: "4. Paiement",
        paragraphs: [
          "Moyens de paiement acceptés selon disponibilité : Orange Money, Moov Money, Wave, et espèces à la livraison. Les moyens proposés sont ceux affichés au moment de la commande.",
        ],
      },
      {
        heading: "5. Livraison",
        paragraphs: [
          "La livraison est assurée dans les zones desservies ([Bamako] et environs). Les délais et frais de livraison sont communiqués avant la validation de la commande.",
          "Votre numéro de commande vous permet de suivre la commande. Un code de livraison vous est remis : il est à donner au livreur à la réception.",
        ],
      },
      {
        heading: "6. Retour et remboursement",
        paragraphs: [
          "En cas de produit non conforme ou endommagé, contactez-nous sous [48] heures après réception. Les modalités de retour et de remboursement éventuel sont convenues avec le vendeur.",
        ],
      },
      {
        heading: "7. Réclamations",
        paragraphs: ["Pour toute réclamation : contact@lumoo.ml — Téléphone / WhatsApp : +223 84 00 72 00."],
      },
      {
        heading: "8. Droit applicable",
        paragraphs: [
          "Les présentes CGV sont régies par le droit malien et les Actes uniformes de l'OHADA.",
        ],
      },
    ],
  },

  confidentialite: {
    slug: "confidentialite",
    title: "Politique de confidentialité",
    intro:
      "Dernière mise à jour : 7 décembre 2026. Cette politique explique quelles données Lumoo collecte quand vous utilisez le site lumoo.ml ou l'application mobile, pourquoi, avec qui elles sont partagées, combien de temps elles sont gardées et comment exercer vos droits. Lumoo protège vos données conformément à la loi n°2013-015 du 21 mai 2013 portant protection des données à caractère personnel en République du Mali, sous le contrôle de l'APDP (Autorité de Protection des Données à caractère Personnel).",
    sections: [
      {
        heading: "1. Qui est responsable de vos données ?",
        paragraphs: [
          "Le responsable du traitement est [Raison sociale], [adresse], Bamako, Mali.",
          "Pour toute question sur vos données : contact@lumoo.ml ou WhatsApp au +223 84 00 72 00.",
        ],
      },
      {
        heading: "2. Déclaration à l'APDP",
        paragraphs: [
          "Conformément à la loi n°2013-015, les traitements de Lumoo font l'objet d'une déclaration préalable auprès de l'APDP, qui en délivre un récépissé (n° [à compléter]).",
        ],
      },
      {
        heading: "3. Les données que nous collectons",
        paragraphs: [
          "Votre compte : votre numéro de téléphone (vérifié par un code WhatsApp) et votre nom. Si vous choisissez de les ajouter dans « Mon compte » : votre e-mail, votre adresse et votre ville, votre photo de profil et un mot de passe. Le mot de passe est enregistré chiffré : personne chez Lumoo ne peut le lire.",
          "Vos commandes : le nom et le téléphone du destinataire, l'adresse et la ville de livraison, votre position GPS si vous l'autorisez (pour que le livreur vous trouve), les produits commandés, le montant, le moyen de paiement choisi et le numéro utilisé pour le paiement mobile, la preuve de paiement si vous en envoyez une, le code de livraison à 4 chiffres et le nom de la personne qui a reçu la commande.",
          "Le formulaire de contact : votre nom, votre e-mail, votre téléphone si vous le donnez, le sujet, votre message et notre réponse.",
          "Les livreurs : en plus de leur compte, leur pièce d'identité et les informations de leur garant (nom, téléphone, adresse, pièce d'identité et accord du garant).",
          "Les données techniques : un identifiant anonyme de votre appareil (pour retrouver vos commandes et vous envoyer leurs notifications), le jeton de notification de votre téléphone si vous acceptez les notifications, un cookie de connexion sur le site, votre adresse IP et votre type de navigateur (pour la sécurité et pour limiter les tentatives de connexion), et votre panier, gardé uniquement sur votre appareil.",
          "Lumoo n'utilise ni cookie publicitaire ni outil de mesure d'audience.",
        ],
      },
      {
        heading: "4. Pourquoi nous les utilisons",
        paragraphs: [
          "Créer votre compte et vous connecter : sur la base de votre consentement et du contrat qui nous lie.",
          "Préparer, livrer et suivre vos commandes, et vous prévenir de leur avancement : pour exécuter la vente.",
          "Vérifier votre numéro de téléphone et protéger les comptes (codes, limites de tentatives, blocage des fraudes) : pour notre intérêt légitime à sécuriser le service.",
          "Répondre à vos messages : pour traiter votre demande.",
          "Vous envoyer des promotions par notification : seulement si vous les acceptez. Vous pouvez les couper à tout moment dans vos préférences de notification.",
          "Tenir notre comptabilité et répondre aux autorités : pour respecter nos obligations légales.",
          "Vérifier l'identité des livreurs et de leurs garants : pour la sécurité des clients et des livraisons.",
        ],
      },
      {
        heading: "5. Le code de connexion WhatsApp",
        paragraphs: [
          "Pour vous connecter ou passer commande, nous vous envoyons un code à 6 chiffres sur WhatsApp. Il est valable 10 minutes, ne sert qu'une fois, et le nombre d'essais et d'envois est limité.",
          "Le code est envoyé par le service WhatsApp Business de Meta : Meta reçoit votre numéro et le message qui contient le code. Lumoo garde seulement une version chiffrée du code, jusqu'à son expiration.",
          "Ne communiquez jamais ce code à personne, même à quelqu'un qui dit travailler pour Lumoo.",
        ],
      },
      {
        heading: "6. Qui voit vos données ?",
        paragraphs: [
          "L'équipe Lumoo : les administrateurs, pour gérer les commandes, les comptes et le service client.",
          "Le livreur chargé de votre commande : il voit seulement ce qu'il faut pour livrer (nom, téléphone, adresse, position, produits et montant à encaisser).",
          "Nos prestataires techniques, uniquement pour faire fonctionner le service : Meta (envoi du code WhatsApp), Expo (envoi des notifications sur votre téléphone), [hébergeur du site, du serveur et de la base de données, à compléter] et [service d'envoi des e-mails, à compléter].",
          "Les opérateurs de paiement mobile (Orange Money, Moov Money, Wave) : c'est vous qui payez directement chez l'opérateur. Lumoo ne reçoit que le numéro utilisé et la preuve de paiement que vous envoyez.",
          "Les autorités, seulement si la loi nous y oblige.",
          "Vos données ne sont jamais vendues ni louées.",
        ],
      },
      {
        heading: "7. Transferts hors du Mali",
        paragraphs: [
          "Certains prestataires sont situés hors du Mali, notamment aux États-Unis (Meta, Expo). Ces transferts sont limités à ce qui est nécessaire au service et sont encadrés conformément à la loi n°2013-015 [garanties et autorisation APDP à préciser].",
        ],
      },
      {
        heading: "8. Combien de temps nous les gardons",
        paragraphs: [
          "Code de connexion WhatsApp : 10 minutes. Lien de réinitialisation du mot de passe : 1 heure. Connexion sur le site : 24 heures, puis il faut se reconnecter.",
          "Compte : tant qu'il est actif. Sans activité pendant [durée à fixer], il est supprimé.",
          "Commandes et factures : [10 ans, durée comptable OHADA, à confirmer], puis elles sont supprimées ou rendues anonymes.",
          "Messages de contact : [durée à fixer] après notre réponse.",
          "Dossier d'un livreur (pièces d'identité, garant) : le temps de la collaboration, puis [durée à fixer].",
        ],
      },
      {
        heading: "9. Supprimer votre compte",
        paragraphs: [
          "Vous pouvez supprimer votre compte à tout moment, dans « Mon compte » ou sur la page publique lumoo.ml/?delete-account.",
          "Vos informations de compte sont alors effacées. Vos commandes passées sont gardées pour la durée comptable, sans lien avec votre compte.",
          "Un compte livreur ou administrateur se supprime en contactant Lumoo.",
        ],
      },
      {
        heading: "10. Comment nous protégeons vos données",
        paragraphs: [
          "Échanges chiffrés (HTTPS), mots de passe et codes enregistrés chiffrés, nombre de tentatives de connexion limité.",
          "Les preuves de paiement et les pièces d'identité sont rangées dans un espace privé, jamais accessible par une adresse publique, et consultables seulement par les personnes autorisées.",
          "Chaque personne n'accède qu'à ce que son rôle permet (client, livreur ou administrateur).",
        ],
      },
      {
        heading: "11. Vos droits",
        paragraphs: [
          "Vous avez le droit d'accéder à vos données, de les corriger, de les faire supprimer et de vous opposer à leur utilisation, en particulier pour les promotions.",
          "Vous pouvez corriger la plupart de vos informations vous-même dans « Mon compte ». Pour le reste, écrivez-nous à contact@lumoo.ml ou sur WhatsApp au +223 84 00 72 00. Nous vous répondons dans un délai de [délai à fixer, par exemple 1 mois].",
        ],
      },
      {
        heading: "12. Mineurs",
        paragraphs: [
          "Lumoo s'adresse aux personnes majeures. Une personne mineure doit utiliser le service avec l'accord et sous la responsabilité d'un parent.",
        ],
      },
      {
        heading: "13. Modifications",
        paragraphs: [
          "Cette politique peut évoluer, par exemple si nous ajoutons un service. La date de mise à jour est indiquée en haut. En cas de changement important, nous vous prévenons sur le site et dans l'application.",
        ],
      },
      {
        heading: "14. Réclamation auprès de l'APDP",
        paragraphs: [
          "Si vous estimez que vos droits ne sont pas respectés, vous pouvez saisir l'APDP (Autorité de Protection des Données à caractère Personnel du Mali) : apdp.ml.",
        ],
      },
    ],
  },

  "mentions-legales": {
    slug: "mentions-legales",
    title: "Mentions légales",
    sections: [
      {
        heading: "Éditeur",
        paragraphs: [
          "[Raison sociale], [forme juridique] au capital de [montant] FCFA.",
          "RCCM : [n°] — NIF : [n°].",
        ],
      },
      {
        heading: "Siège social",
        paragraphs: ["[adresse], Bamako, Mali."],
      },
      {
        heading: "Directeur de la publication",
        paragraphs: ["[Nom du responsable]."],
      },
      {
        heading: "Contact",
        paragraphs: ["Email : contact@lumoo.ml — Téléphone / WhatsApp : +223 84 00 72 00."],
      },
      {
        heading: "Hébergement",
        paragraphs: ["Site, application et données hébergés par Groupe LWS SARL (LWS), France — [adresse de l'hébergeur]."],
      },
    ],
  },
};

/** Ordre + libellés des liens légaux (footer d'inscription, etc.) — partagé mobile/web. */
export const LEGAL_DOC_LINKS: { slug: string; label: string }[] = [
  { slug: "cgu", label: "CGU" },
  { slug: "cgv", label: "CGV" },
  { slug: "confidentialite", label: "Confidentialité" },
  { slug: "mentions-legales", label: "Mentions légales" },
];

export function getLegalDoc(slug: string | undefined): LegalDoc | null {
  if (!slug) return null;
  return LEGAL_DOCS[slug] ?? null;
}
