# Programme de Fidélité Digital — Restaurant Traditionnel

Application web responsive (Next.js + Tailwind CSS + PostgreSQL / Supabase) dédiée uniquement à la gestion des points de fidélité d'un restaurant traditionnel à **19 articles** au menu, sans paiement en ligne ni connexion avec la caisse classique.

## Fonctionnalités

- **Espace client** (`/`, `/menu`, `/fidelite`, `/fidelite/compte`) :
  - Accueil QR Code avec deux boutons : *Consulter le menu* et *Mon programme fidélité*.
  - Carte complète des **19 spécialités** en Dinar Tunisien (`DT`).
  - Inscription ultra simple par **Prénom + Numéro de téléphone** unique (8 chiffres tunisiens), sans téléchargement d'application.
  - Suivi du solde (`1 DT dépensé = 1 point`), barre de progression vers la prochaine récompense, liste des récompenses disponibles, historique des points gagnés et des récompenses utilisées.
- **Espace caisse & administration** (`/caisse`, `/caisse/connexion`) :
  - **Ajouter des points** : saisie du téléphone, montant du ticket en DT, numéro du ticket papier (protection stricte contre les doublons), calcul automatique et bouton vert `VALIDER ET AJOUTER LES POINTS`.
  - **Rechercher un client** et consulter son solde et historique.
  - **Utiliser une récompense** : sélection et validation avec déduction atomique des points.
  - **Statistiques simples** : clients inscrits, points distribués, récompenses utilisées, transactions enregistrées.
  - **Administration** (rôle `admin` uniquement) : gestion des récompenses, corrections manuelles avec motif obligatoire et journal d'audit, gestion des comptes caissiers, et affiche **QR Code imprimable** pour les tables.

## Lancement en local

1. Installer les dépendances :
   ```bash
   npm install
   ```
2. Copier `.env.example` vers `.env.local` et renseigner `DATABASE_URL` (Supabase PostgreSQL ou PostgreSQL local) ainsi que `AUTH_SECRET`.
   - Le schéma SQL complet est fourni dans [`supabase/schema.sql`](supabase/schema.sql) (la base est également initialisée automatiquement au premier démarrage si les tables n'existent pas encore).
3. Lancer les tests d'intégration (base PostgreSQL via PGlite) :
   ```bash
   npm test
   ```
4. Démarrer en développement :
   ```bash
   npm run dev
   ```

## Déploiement en ligne (GitHub + Render + Supabase / PostgreSQL)

1. Créez un projet gratuit sur **Supabase** (ou utilisez une base **Render PostgreSQL**).
2. Copiez l'URL de connexion PostgreSQL (`DATABASE_URL`, mode *Session/Transaction pooler* ou *Direct URI* avec mot de passe).
3. Déployez sur Render via le Blueprint `render.yaml` ou le service connecté au dépôt GitHub et renseignez :
   - `DATABASE_URL`
   - `SEED_ADMIN_PASSWORD` et `SEED_CAISSIER_PASSWORD`
4. Au premier démarrage, l'application crée les tables, les 19 articles du menu, les 4 récompenses par défaut et les comptes `admin` / `caisse` avec mots de passe hachés (`scrypt`).
