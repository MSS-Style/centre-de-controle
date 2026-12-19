# Phase 1 : ce que tu dois faire (environ 15 minutes)

Tu vas faire 4 choses : configurer Google, brancher Google dans Supabase, autoriser l'adresse de l'appli dans Supabase, puis remplir une seule clé dans `.env.local`.
Aucune clé ne doit être collée dans le chat.

Ton projet Supabase a l'identifiant **dizlhgsowdvmrbiyqmko**.

---

## Étape 1 : Google Cloud, écran de consentement

1. Va sur https://console.cloud.google.com et vérifie en haut que ton projet est bien sélectionné.
2. Menu ☰ > **API et services** > **Écran de consentement OAuth** (Google l'appelle aussi « Google Auth Platform »). Clique **Commencer** si on te le propose.
3. **Informations sur l'application** : nom `Centre de contrôle`, adresse email d'assistance : la tienne.
4. **Audience** : choisis **Externe**.
5. **Coordonnées** : ton adresse email. Accepte les conditions, puis **Créer**.
6. Dans le menu de gauche, **Audience** : vérifie que le statut est **Test**. Dans **Utilisateurs test**, clique **Add users** et ajoute **ton adresse Gmail et celle de ton épouse**. Enregistre.
7. Menu de gauche, **Accès aux données** : rien à ajouter pour l'instant (les accès Agenda et Gmail viendront en phases 4 et 5).

## Étape 2 : Google Cloud, identifiants

1. Menu de gauche, **Clients** > **Créer un client**.
2. Type d'application : **Application Web**. Nom : `Centre de contrôle`.
3. **Origines JavaScript autorisées** > Ajouter un URI : `http://localhost:3000`
4. **URI de redirection autorisés** > Ajouter un URI :
   `https://dizlhgsowdvmrbiyqmko.supabase.co/auth/v1/callback`
5. Clique **Créer**. Une fenêtre affiche l'**ID client** et le **Code secret du client**. Garde cette fenêtre ouverte pour l'étape 3.

## Étape 3 : Supabase, brancher Google

1. Va sur https://supabase.com/dashboard/project/dizlhgsowdvmrbiyqmko/auth/providers
2. Clique sur **Google**, active-le.
3. Colle l'**ID client** et le **Code secret du client** de l'étape 2 dans les champs correspondants. Enregistre.

## Étape 4 : Supabase, adresses autorisées

1. Va sur https://supabase.com/dashboard/project/dizlhgsowdvmrbiyqmko/auth/url-configuration
2. **Site URL** : `http://localhost:3000`
3. **Redirect URLs** > Add URL : `http://localhost:3000/**`
4. Enregistre.

(On ajoutera l'adresse Vercel ici au moment du déploiement.)

## Étape 5 : remplir `.env.local`

1. Va sur https://supabase.com/dashboard/project/dizlhgsowdvmrbiyqmko/settings/api-keys
2. Copie la **Publishable key** (elle commence par `sb_publishable_`).
3. Ouvre le fichier `C:\Users\Mouloud\Projets\centre-de-controle\.env.local` avec le Bloc-notes (clic droit > Ouvrir avec > Bloc-notes).
4. Colle la clé juste après `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=` (sans espace, sans guillemets). L'adresse du projet est déjà remplie.
5. Enregistre et ferme.

Ce fichier reste sur ton PC : il est exclu de Git, il ne partira jamais sur GitHub.

---

## Ensuite

Dis-moi « c'est fait » dans le chat. Je lance l'appli et je te donne la liste de ce qu'il faut tester.
