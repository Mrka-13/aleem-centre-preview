# Architecture ASCII Complète — Site V1 Multipage Aleem Centre Cairo (`EN` / `FR` / `AR` RTL)

> **Dossier de livraison** : `aleem-centre-v1/` (100 % statique, zéro dépendance build, prêt à glisser-déposer gratuitement sur Netlify Drop ou Cloudflare Pages).  
> **Langues intégrées** : Anglais (`?lang=en`), Français (`?lang=fr`) et Arabe (`?lang=ar`, bascule automatique `dir="rtl"`).  
> **Édition simplifiée** : tous les textes trilingues, prix, dates de sessions, profils enseignants, 37 ouvrages et 4 guides pratiques sont centralisés dans un seul fichier `assets/site-data.js`.

---

## 1. Arborescence Complète des Fichiers

```text
aleem-centre-v1/
│
├── ARCHITECTURE_ASCII_V1.md          # Ce schéma directeur
├── DESIGN.md                         # Contrat visuel Anti-Slop (oklch, typo, rayons, motion)
├── netlify.toml                      # En-têtes de sécurité HTTP + cache prêt au déploiement
│
├── assets/
│   ├── logo-aleem-centre.svg         # Logo officiel vectorisé HD (livre ouvert vert/or + 7 rayons)
│   ├── theme-aleem.css               # Feuille de style modulaire oklch() + 100 % propriétés logiques LTR/RTL
│   ├── site-data.js                  # Source unique EN / FR / AR : offres, calendrier, prix, 37 livres, profs, guides
│   └── app.js                        # Moteur i18n/RTL, switch devise, quiz 60 s, calendrier, simulateur, formulaire
│
├── index.html                        # [1] ACCUEIL — Proposition de valeur, 1997/Licence 269, 4 parcours, rentrées, avis
├── find-program.html                 # [2] AIGUILLEUR 60 s — 4 questions simples -> parcours & manuel recommandés
├── programs.html                     # [3] PROGRAMMES & 37 LIVRES — 4 piliers clairs + bibliothèque filtrable par niveau
├── calendar-pricing.html             # [4] CALENDRIER & TARIFS — Rentrées mensuelles/saisonnières + grille multi-devises
├── study-in-cairo.html               # [5] ÉTUDIER AU CAIRE — 3 formules Séjour Nasr City + simulateur + Pont Zoom
├── teachers.html                     # [6] ENSEIGNANTS & LE CENTRE — Profils H/F, lecteur audio respectueux, campus 1997
├── guides-cairo.html                 # [7] GUIDES PRATIQUES CAIRE — 4 articles complets (Visa, Logement, Arrivée, Choix)
├── reviews.html                      # [8] TÉMOIGNAGES — Avis vérifiés (Yasir Fahmy, Moutasem Atiya, étudiants)
└── apply.html                        # [9] INSCRIPTION & CONTACT — Formulaire court 2 étapes (avec Email) + fuseau auto
```

---

## 2. Wireframe ASCII de la Structure Maître (Desktop `1440px` & Mobile `390px`)

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ BARRE DE NAVIGATION STICKY (5 liens max + Langue EN/FR/عربي + 1 CTA primaire)│
│ [Logo Aleem Centre]  Programmes | Calendrier & Tarifs | Le Caire |           │
│                      Enseignants | Guides Caire    [EN|FR|العربية] [Trouver] │
├──────────────────────────────────────────────────────────────────────────────┤
│ [1] HERO ASYMÉTRIQUE (7 / 5) — index.html                                    │
│  ┌────────────────────────────────────┐  ┌────────────────────────────────┐  │
│  │ H1 éditorial fort (Newsreader)     │  │ ARTEFACT MÉTIER INTERACTIF     │  │
│  │ Sous-titre factuel (60ch max)      │  │ Prochaine session + Sélecteur  │  │
│  │                                    │  │ rapide par objectif en 1 clic  │  │
│  │ [Trouver mon programme (60 s)]     │  │ • Arabe littéraire (14 niv.)   │  │
│  │ [Voir le calendrier des sessions]  │  │ • Coran, Tajweed & Enfants     │  │
│  │ Lien sobre : WhatsApp admissions   │  │ • Arabe égyptien (Kallimni)    │  │
│  └────────────────────────────────────┘  │ • Immersion accompagnée Caire  │  │
│                                          └────────────────────────────────┘  │
├──────────────────────────────────────────────────────────────────────────────┤
│ RUBAN INSTITUTIONNEL À FILETS 1px (4 preuves réelles, sans boîtes ombrées)   │
│  Depuis 1997 (Nasr City) | Agrément Licence 269 | 14 niveaux (37 livres) |   │
│  Campus Caire + Direct Zoom                                                  │
├──────────────────────────────────────────────────────────────────────────────┤
│ INDEX INTERACTIF DES 4 PARCOURS (Coupe asymétrique 4 / 8)                    │
│  [Onglet 1 : Arabe Littéraire]  │  Détail éditorial complet du parcours,     │
│  [Onglet 2 : Arabe Égyptien]    │  manuels utilisés, durée, public idéal,    │
│  [Onglet 3 : Coran & Familles]  │  tarif indicatif et bouton direct          │
│  [Onglet 4 : Séjours au Caire]  │  vers l'inscription / calendrier.          │
├──────────────────────────────────────────────────────────────────────────────┤
│ APERÇU DU CALENDRIER DES PROCHAINES RENTRÉES (Ledger Table à filets 1px)     │
│  Session | Dates | Format | Statut | Action -> [Réserver cette session]      │
├──────────────────────────────────────────────────────────────────────────────┤
│ LE PONT CAIRE <-> EN LIGNE (Frise horizontale 3 temps)                       │
│  1. Démarrer en ligne -> 2. Immersion Nasr City -> 3. Continuité Zoom retour │
├──────────────────────────────────────────────────────────────────────────────┤
│ ENSEIGNANTS (5 / 7) + TÉMOIGNAGES ASYMÉTRIQUES (2 colonnes inégales)         │
├──────────────────────────────────────────────────────────────────────────────┤
│ GUIDES PRATIQUES CAIRE (Aperçu 4 articles : Visa, Logement, Arrivée, Choix)  │
├──────────────────────────────────────────────────────────────────────────────┤
│ PIED DE PAGE SUR ENCRE PROFONDE (NAP unique, 3 colonnes utiles, mode démo)   │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Flux Interactifs Fonctionnels de la V1

```text
Visiteur (EN / FR / AR)
   │
   ├──► Clic [EN | FR | العربية] -> Bascule instantanée langue + dir="rtl" + mémorisation localStorage
   │
   ├──► [find-program.html] 4 étapes (Public -> Objectif -> Lieu -> Niveau)
   │       └──► Recommandation personnalisée (Parcours + Livre de départ + Prochaine date)
   │               └──► Pré-remplit automatiquement [apply.html?program=...&level=...]
   │
   ├──► [calendar-pricing.html] Filtre de sessions (Toutes / Mensuelles / Intensives) + Switch [USD|EUR|GBP|EGP]
   │       └──► Clic "Réserver cette rentrée" -> Pré-remplit [apply.html?session=...]
   │
   ├──► [study-in-cairo.html] Configurateur de séjour (Durée × Formule × Logement partenaire séparé)
   │       └──► Estimation transparente en temps réel -> Transfert devis vers [apply.html]
   │
   ├──► [guides-cairo.html] Sélection d'un des 4 guides complets -> Lecture intégrale + sommaire + CTA
   │
   └──► [apply.html] Formulaire 2 étapes (Étape 1 : 5 champs AVEC Email obligatoire -> Étape 2 : Créneau fuseau auto)
           └──► Confirmation visuelle claire + aperçu du message WhatsApp pré-rempli (+20 10 0434 1199)
```
