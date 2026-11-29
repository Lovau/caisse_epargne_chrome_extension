# Télécharger mes relevés Caisse d'Épargne

Extension Chrome (Manifest V3) qui exporte en CSV les opérations affichées sur la page d'un compte de l'espace client Caisse d'Épargne.

Aucune donnée n'est stockée ni transmise : tout se passe dans l'onglet ouvert, et le fichier est généré localement.

## Installation

1. Ouvrir `chrome://extensions`.
2. Activer le **Mode développeur**.
3. Cliquer sur **Charger l'extension non empaquetée** et choisir ce dossier.

Après chaque modification du code : cliquer sur ↻ (recharger) sur la carte de l'extension, puis recharger la page de la banque (F5).

## Utilisation

1. Se connecter à l'espace client et ouvrir la page d'un compte (onglet **Historique**).
2. Cliquer sur **Exporter CSV**, à côté du nom du compte. L'icône de l'extension dans la barre de Chrome fait la même chose.
3. Le bouton se remplit d'une barre de progression colorée et affiche le décompte (`Export… 12/80`). Ne pas changer de page pendant l'export.
4. Le fichier `releves_compte_AAAA-MM-JJ.csv` est téléchargé.

Seules les opérations **déjà affichées** sont exportées : pour exporter plus loin dans le passé, faire défiler la liste jusqu'à la période voulue avant de cliquer.

## Format du CSV

Encodage UTF-8 avec BOM (ouverture directe dans Excel), séparateur `;`, valeurs entre guillemets.

| Colonne | Contenu | Exemple |
|---|---|---|
| `date` | Date de l'opération, au format AAAA-MM-JJ | `2026-11-28` |
| `montant` | Montant en euros, virgule décimale, sans symbole | `-35,88` |
| `libelle` | Libellé, enrichi du détail de l'opération | `PROTON - CB Proton FACT 261126` |

Le libellé est enrichi avec les informations du panneau de détail, séparées par ` - ` :

| Type d'opération | Libellé exporté |
|---|---|
| Carte | libellé + « Libellé d'origine » |
| Virement | libellé + « Motif » + « Référence du virement » |
| Sans détail | libellé seul |

Les **opérations carte en cours** (encart en haut de la page, pas encore comptabilisées) ne sont pas exportées.

## Fonctionnement

| Fichier | Rôle |
|---|---|
| `manifest.json` | Déclare l'extension, ses permissions, et injecte les scripts sur `https://www.caisse-epargne.fr/espace-client/*` |
| `main.js` | Service worker : au clic sur l'icône, injecte les scripts dans l'onglet et lance l'export |
| `add_button.js` | Insère le bouton **Exporter CSV** dans le titre du compte. Le site est une application Angular qui change de page sans recharger : le script surveille la page et réinsère le bouton quand il le faut |
| `data_to_csv.js` | Lit les opérations, récupère les détails, génère et télécharge le CSV |
| `jquery-2.min.js` | jQuery, utilisé pour lire la page |

Déroulement d'un export (`startCSVDownload` dans `data_to_csv.js`) :

1. Sélection des lignes de l'**historique** uniquement (`compte-historic-advanced-transactions-list-by-contract compte-ui-transaction-item`).
2. Pour chaque ligne : lecture du libellé, de la date et du montant (hors montant en devise étrangère).
3. Ouverture du panneau de détail de la ligne (clic simulé sur son bouton), attente que le panneau corresponde bien à cette ligne (libellé, date, montant, et ligne marquée ouverte), puis lecture des champs. Deux opérations strictement identiques sont départagées en refermant le panneau avant d'ouvrir la suivante.
4. Déduction de l'année : la page n'affiche que le jour et le mois. Une opération ne pouvant pas être dans le futur, une date postérieure à demain est rattachée à l'année précédente (une opération de décembre exportée en janvier est datée de l'année précédente).
5. Génération du CSV et téléchargement.

### Mode réduit

La Caisse d'Épargne modifie régulièrement sa page. Si la récupération des détails ne fonctionne plus :

- Une ligne dont le panneau ne s'ouvre pas en 4 secondes, ou s'ouvre sans aucun champ lisible, est exportée avec son libellé simple.
- Après **3 échecs consécutifs**, la récupération des détails est désactivée pour le reste de l'export : le CSV est généré avec les libellés simples (mode réduit), en une douzaine de secondes de plus seulement.
- Un **encart d'alerte** apparaît sous le bouton pour l'indiquer, avec le nombre d'opérations concernées. Il se ferme avec ×.
- Si aucune opération n'est trouvée, aucun fichier n'est téléchargé et un encart l'indique.

Les détails de chaque échec sont visibles dans la console (F12).

## Quand la banque change sa page

Les éléments de la page dont dépend l'extension, à vérifier en premier (F12, onglet Éléments) :

| Élément | Sélecteur |
|---|---|
| Titre du compte (emplacement du bouton) | `h1[data-e2e="hero-header-title"]` |
| Liste de l'historique | `compte-historic-advanced-transactions-list-by-contract` |
| Ligne d'opération | `compte-ui-transaction-item` |
| Libellé | `compte-ui-highlight` |
| Date | `.date-location`, `[data-e2e="transaction-item-date"]` |
| Montant | `compte-ui-balance[data-e2e="transaction-item-balance"]` |
| Bouton qui ouvre le détail | `button.label-wrapper` |
| Panneau de détail | `compte-transaction-layer-level-1` |
| Titre / date du panneau | `[data-e2e="transaction-layer-level-1-header-title"]`, `[data-e2e="transaction-layer-level-1-header-date"]` |
| Champs du panneau | paires `dt` / `dd` (« Libellé d'origine », « Motif », « Référence du virement ») |
| Fermeture du panneau | `[data-e2e="transaction-layer-level-1-header-back-button"]` |

## Changelog

### 2026-11-29
- Barre de progression colorée dans le bouton **Exporter CSV**, dont la largeur ne change plus pendant l'export (le décompte n'est plus tronqué).
- Année des opérations déduite automatiquement au lieu d'être fixée à 2026.
- Mode réduit : si les détails ne peuvent plus être récupérés, l'export continue avec les libellés simples et un encart d'alerte s'affiche sous le bouton. Aucun fichier vide n'est téléchargé si aucune opération n'est trouvée.
- Libellés enrichis à nouveau avec le détail de chaque opération : « Libellé d'origine » (carte), « Motif » et « Référence du virement » (virement), séparés par ` - `. Deux opérations identiques reçoivent chacune leur propre détail.
- Bouton **Exporter CSV** ajouté sur la page, à côté du nom du compte, avec la progression de l'export.
- Les « Opérations carte en cours » sont exclues de l'export.
- Le montant ne contient plus le montant en devise étrangère (ex. `-4,54` au lieu de `-4,54-5,00$US`).
- Ajout de ce README.

### 2026-08-27
- Nouveau format de date du site (`jeu. 5 févr.`) converti en AAAA-MM-JJ, avec l'année fixée à 2026.

### 2025-07-30
- Récupération du détail des libellés retirée (elle ne fonctionnait plus avec le nouveau site).

### 2024-11-25
- Passage à Manifest V3 : service worker `main.js`, injection des scripts au clic sur l'icône.

### 2024-11-03
- Adaptation aux nouveaux composants du site (`compte-ui-transaction-item`, `compte-ui-highlight`, `compte-ui-balance`).

### 2024-03-31
- Adaptation au nouveau HTML du site ; nettoyage du code.

### 2023-09-17
- Correction de la récupération du détail du libellé après un changement du site.

### 2022-12-11
- Mise à jour des sélecteurs CSS après un changement du site.

### 2022-05-22
- Mise à jour de la lecture du libellé et de la date.

### 2022-04-02
- Correction du format de date.

### 2022-03-18
- Adaptation au nouveau site de l'espace client.

### 2021-11-20
- Correction de la lecture du détail quand le tableau n'a qu'une colonne.

### 2021-09-05
- Première version : export CSV de l'historique, avec le détail de chaque opération lu dans sa fenêtre.
