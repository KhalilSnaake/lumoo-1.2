# Lumoo — Guide pour travailler avec Claude

Tu n'as pas de commande à taper : tu écris des phrases à Claude Code, dans VS Code.

- **L'agent `lumoo-projet`** installe, lance et fait tester le projet. Il suit aussi l'avancement.
  Il ne modifie jamais le code.
- **Claude Code** (la conversation normale) fait les tâches des sprints : il modifie le code.

Le plan complet est dans `docs/ETAT_PROJET.md`, partie 3 « Sprints prévus ».

---

## 1. À faire une seule fois, maintenant

Dans Claude Code :

> Récupère les derniers changements de la branche feat/api-laravel

Ensuite, **ferme puis rouvre VS Code**, pour que l'assistant Lumoo à jour soit pris en compte.

---

## 2. Les phrases de tous les jours

### Démarrer la journée
| Tu écris | Ce qui se passe |
|---|---|
| **Relance le projet** | L'agent récupère les derniers envois, redémarre tout et te dit ce qui est nouveau. Ouvre d'abord Docker Desktop. |
| **Utilise l'agent lumoo-projet : où en est-on ?** | Résumé : ce qui est fait, le sprint en cours, ce qui attend une décision. |
| **Explique-moi le Sprint 1** | Les tâches du sprint, en mots simples. |

### Tester
| Tu écris | Ce qui se passe |
|---|---|
| **Je veux tester** | Les tests te sont proposés un par un, avec ce que tu dois voir. |
| **Je veux tester sur mon téléphone** | Préparation du mobile (Expo Go, même Wi-Fi que le PC). |
| **Note ce problème : …** | Le problème est inscrit dans la liste des retours. |
| **Envoie mes retours** | La liste des retours est envoyée sur GitHub. |

### Faire une tâche d'un sprint
| Tu écris | Ce qui se passe |
|---|---|
| **Fais la tâche du Sprint 2 : « … »** | Claude modifie le code en suivant les règles du projet. Copie le nom de la tâche depuis `ETAT_PROJET.md`. |
| **Corrige les retours de test notés dans ETAT_PROJET.md, un par un** | Claude corrige les problèmes notés pendant la recette (Sprint 1). |
| **Explique-moi simplement avant de le faire** | À dire dès que tu ne comprends pas ce que Claude propose. |
| **Je veux tester ce que tu viens de faire** | Vérification de la tâche avant de l'envoyer. |
| **Mets à jour l'état du projet (coche la tâche), puis commite et pousse avec un message clair en français** | La tâche est cochée et le travail est envoyé sur GitHub. |

### Quand ça bloque
Décris ce que tu vois, avec tes mots :

> La page est blanche · Le téléphone n'affiche rien · Le site dit « erreur » quand je commande

Claude cherche la cause lui-même. Ajoute une capture d'écran si tu peux.

---

## 3. Le rythme d'une tâche

1. **Relance le projet** (le matin).
2. **Fais la tâche …**
3. **Je veux tester ce que tu viens de faire**
4. Ça marche : **Mets à jour l'état du projet (coche la tâche), puis commite et pousse…**
   Ça ne marche pas : décris le problème, Claude corrige, puis tu reprends à l'étape 3.
5. Tâche suivante.

---

## 4. Les règles

- **Une tâche à la fois.** On teste avant d'envoyer, et on envoie après chaque tâche terminée.
- **Commence toujours par « Relance le projet »**, pour avoir aussi les envois de l'équipe.
- **Ne laisse jamais envoyer** un fichier `.env`, un mot de passe ou une clé.
- **Demande d'abord à l'équipe** avant :
  - de choisir le fournisseur SMS (Sprint 4) ;
  - d'utiliser un service payant ;
  - de supprimer une fonctionnalité ou des données ;
  - de mettre en ligne (Sprint 5).
