# Télécharger mes relevés Caisse d'Épargne

Extension Chrome (Manifest V3) qui exporte en CSV les opérations affichées sur la page d'un compte de l'espace client Caisse d'Épargne.

Aucune donnée n'est stockée ni transmise : tout se passe dans l'onglet ouvert, et le fichier est généré localement.

## Installation

1. Ouvrir `chrome://extensions`.
2. Activer le **Mode développeur**.
3. Cliquer sur **Charger l'extension non empaquetée** et choisir ce dossier.

Après chaque modification du code : cliquer sur ↻ (recharger) sur la carte de l'extension, puis recharger la page de la banque (F5).

Le rechargement de la page est important : l'extension lit les opérations au moment où la page les charge. Sur une page ouverte avant l'installation ou la mise à jour, l'export fonctionne quand même, mais plus lentement (voir [Fonctionnement](#fonctionnement)).

## Utilisation

1. Se connecter à l'espace client et ouvrir la page d'un compte (onglet **Historique**).
2. Cliquer sur l'un des trois boutons, à côté du nom du compte :

   | Bouton | Résultat |
   |---|---|
   | **Exporter CSV** | Télécharge le fichier `releves_compte_AAAA-MM-JJ.csv`. L'icône de l'extension dans la barre de Chrome fait la même chose. |
   | **Envoyer vers Comptes** | Ajoute les opérations à l'onglet `Operations` du classeur Google Sheets « Comptes ». Les opérations déjà présentes (même compte, même date, même montant) sont ignorées. À configurer une fois : voir [Envoi vers le classeur Comptes](#envoi-vers-le-classeur-comptes). |
   | **Copier pour Comptes** | Copie les opérations, prêtes à coller (Ctrl+V) dans l'onglet `Operations`, colonne A, sur la première ligne vide. Aucune configuration. Les doublons éventuels sont signalés par la colonne K du classeur. |

3. Le bouton se remplit d'une barre de progression colorée et affiche le décompte (`Export… 12/80`). Ne pas changer de page pendant l'export.
4. Un encart sous le titre indique le résultat (fichier, nombre d'opérations ajoutées et déjà présentes, ou copiées) et les éventuels problèmes.

Le nom du compte dans le classeur est déduit du titre de la page :

| Titre de la page | Compte dans le classeur (colonne A) |
|---|---|
| Compte individuel | CE Loic |
| Compte joint entre époux | CE commun |
| Evry | CE locatif evry |
| Lagrange | CE locatif Lagrange |

Sur un autre compte, **Envoyer vers Comptes** et **Copier pour Comptes** ne font rien et l'indiquent. La table est `SHEET_ACCOUNTS` dans `data_to_csv.js`.

Dans le classeur, les opérations ajoutées ou collées sont triées par date à la prochaine ouverture (ou menu **Comptes › Trier Operations par date**).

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
| Prélèvement | libellé + « Motif » |
| Sans détail | libellé seul |

Les **opérations carte en cours** (encart en haut de la page, pas encore comptabilisées) ne sont pas exportées.

## Envoi vers le classeur Comptes

Le bouton **Envoyer vers Comptes** transmet les opérations à un script Apps Script attaché au classeur (`apps_script/ImportOperations.gs`), qui les ajoute lui-même. L'extension n'a aucun accès à votre compte Google : elle ne connaît que l'adresse de ce script et un mot de passe.

### Mise en place (une fois)

1. Ouvrir le classeur « Comptes », menu **Extensions › Apps Script**.
2. Vérifier qu'aucun fichier du projet ne contient déjà une fonction `doPost` (sinon, les deux doivent être fusionnées).
3. Ajouter un fichier (**+ › Script**), le nommer `ImportOperations`, et y coller le contenu de `apps_script/ImportOperations.gs`. Enregistrer.
4. Dans la liste des fonctions en haut de l'éditeur, choisir `generateImportSecret`, cliquer sur **Exécuter**, et accepter les autorisations demandées. Le mot de passe s'affiche dans le **journal d'exécution** : le copier.
5. **Déployer › Nouveau déploiement**, type **Application Web** :
   - Exécuter en tant que : **moi** ;
   - Qui a accès : **Tout le monde**.

   Cliquer sur **Déployer**, puis copier l'**URL de l'application Web** (elle se termine par `/exec`).
6. Dans Chrome, clic droit sur l'icône de l'extension › **Options** (ou `chrome://extensions` › Détails › Options de l'extension). Coller l'URL et le mot de passe, puis **Enregistrer et tester**. Le message « Connexion réussie » confirme la configuration.

« Tout le monde » est nécessaire pour que l'extension puisse joindre le script sans connexion Google. Sans le mot de passe, le script refuse toute demande, et il ne sait faire qu'une chose : ajouter des lignes dans `Operations!A:D`.

### Ce que fait le script

- Il n'écrit que dans les colonnes **A à D** (compte, date, montant, description) et met `FALSE` dans **J** (« Pas doublon »), sur les premières lignes vides après la dernière ligne remplie. Les colonnes calculées ne sont jamais touchées. S'il manque des lignes prêtes en bas de la table, il en ajoute.
- Il ignore les opérations déjà présentes : même compte, même date, même montant, sans tenir compte du libellé (un libellé peut avoir été enrichi entre deux exports). Les opérations identiques sont comptées une à une : si l'export contient deux « AMAZON −10 € » le même jour et que le classeur n'en a qu'une, seule la seconde est ajoutée. Renvoyer deux fois le même export n'ajoute donc rien.
- Il traite un envoi à la fois.

Après une modification de `ImportOperations.gs` : **Déployer › Gérer les déploiements › Modifier › Version : nouvelle version**, pour garder la même URL.

## Fonctionnement

| Fichier | Rôle |
|---|---|
| `manifest.json` | Déclare l'extension, ses permissions, et injecte les scripts sur `https://www.caisse-epargne.fr/espace-client/*` |
| `capture_api.js` | Exécuté dans le contexte de la page dès son chargement : lit au passage les réponses de l'API `pfm/user/v1.1/transactions` que la page reçoit, et garde en mémoire les seuls champs utiles à l'export (aucun IBAN, BIC ni adresse) |
| `main.js` | Service worker : au clic sur l'icône, injecte les scripts dans l'onglet et lance l'export. Transmet aussi les envois **Envoyer vers Comptes** au script du classeur, en y ajoutant le mot de passe (qui n'est jamais transmis à la page de la banque) |
| `add_button.js` | Insère les boutons **Exporter CSV**, **Envoyer vers Comptes** et **Copier pour Comptes** dans le titre du compte. Le site est une application Angular qui change de page sans recharger : le script surveille la page et réinsère les boutons quand il le faut |
| `data_to_csv.js` | Lit les opérations, récupère les détails, puis génère le CSV, l'envoie au classeur ou le copie |
| `options.html`, `options.js` | Page de réglages : adresse du script Apps Script et mot de passe (`chrome.storage.local`) |
| `apps_script/ImportOperations.gs` | Script à coller dans le projet Apps Script du classeur « Comptes » : reçoit les opérations et les ajoute à `Operations` |
| `jquery-2.min.js` | jQuery, utilisé pour lire la page |

Déroulement d'un export (`startCSVDownload` dans `data_to_csv.js`) :

1. Sélection des lignes de l'**historique** uniquement (`compte-historic-advanced-transactions-list-by-contract compte-ui-transaction-item`).
2. Pour chaque ligne : lecture du libellé, de la date et du montant (hors montant en devise étrangère).
3. Recherche de la ligne parmi les opérations lues dans l'API par `capture_api.js` : même libellé, même montant, même jour et mois (date de l'opération ou date de comptabilisation, qui diffèrent pour les paiements carte). Deux opérations identiques sont attribuées dans l'ordre de la liste. Si elle est trouvée :
   - le détail est construit à partir de l'API, sans rien ouvrir :

     | Type (`transactionTypeCode`) | Détail | Champ du panneau équivalent |
     |---|---|---|
     | `07` virement émis, `08` virement reçu | `label2` - `label3` | « Motif » - « Référence du virement » |
     | `02` prélèvement | `otherLabel` | « Motif » |
     | autres (`04` carte, `20` frais…) | `originalText` | « Libellé d'origine » |

   - l'année vient de la date de l'API.
4. Si la ligne n'a pas été trouvée (page ouverte avant l'installation, API modifiée…) : ouverture du panneau de détail de la ligne (clic simulé sur son bouton), attente que le panneau corresponde bien à cette ligne (libellé, date, montant, et ligne marquée ouverte), puis lecture des champs. Deux opérations strictement identiques sont départagées en refermant le panneau avant d'ouvrir la suivante.
5. Pour une ligne sans date d'API, déduction de l'année : la page n'affiche que le jour et le mois. Une opération ne pouvant pas être dans le futur, une date postérieure à demain est rattachée à l'année précédente (une opération de décembre exportée en janvier est datée de l'année précédente).
6. Génération du CSV et téléchargement.

Si aucune opération n'a pu être lue dans l'API, un encart propose de recharger la page (F5) pour un export instantané.

### Vérifier la correspondance API / panneau

Dans la console (F12), sur la page d'un compte rechargée avec l'extension active :

```js
ceCompareDetails()
```

Pour chaque ligne, le détail est calculé des deux façons (API et panneau de détail). Trois tableaux s'affichent, avec uniquement des compteurs et des noms de champs, jamais de valeurs :

- par type d'opération : nombre de détails identiques, différents, lus uniquement dans le panneau (`panelOnly`) et de panneaux illisibles ;
- pour chaque champ du panneau (« Libellé d'origine », « Motif », « Référence du virement »), le champ de l'API qui contient la même valeur ;
- pour les panneaux illisibles, la raison de l'échec par type (panneau non ouvert, titre/date/montant différents de la ligne, aucun champ…).

C'est le premier contrôle à faire si les libellés exportés semblent faux.

### Mode réduit

La Caisse d'Épargne modifie régulièrement sa page. Si la récupération des détails ne fonctionne plus :

- Une ligne dont le panneau ne s'ouvre pas en 4 secondes, ou s'ouvre sans aucun champ lisible, est exportée avec son libellé simple.
- Après **3 échecs consécutifs**, la récupération des détails est désactivée pour le reste de l'export : le CSV est généré avec les libellés simples (mode réduit), en une douzaine de secondes de plus seulement.
- Un **encart d'alerte** apparaît sous le bouton pour l'indiquer, avec le nombre d'opérations concernées. Il se ferme avec ×.
- Si aucune opération n'est trouvée, aucun fichier n'est téléchargé et un encart l'indique.

Les détails de chaque échec sont visibles dans la console (F12).

## Quand la banque change sa page

Les champs de l'API dont dépend `capture_api.js` (F12, onglet Réseau, requête `pfm/user/v1.1/transactions`) :

| Donnée | Champ |
|---|---|
| Liste des opérations | `data[]` |
| Identifiant, montant, libellé | `id`, `amount`, `text` |
| Dates | `date`, `parsedData.accountingDate` |
| Type d'opération | `parsedData.transactionTypeCode` |
| Libellé d'origine | `parsedData.originalText` |
| Motif et référence d'un virement | `parsedData.label2`, `parsedData.label3` |
| Motif d'un prélèvement | `parsedData.otherLabel` |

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
- Bouton **Envoyer vers Comptes** : ajoute les opérations au classeur Google Sheets « Comptes » par un script Apps Script, en ignorant celles déjà présentes. Page de réglages pour l'adresse du script et le mot de passe.
- Bouton **Copier pour Comptes** : copie les opérations, prêtes à coller dans l'onglet `Operations`.
- Export quasi instantané : les détails sont lus dans les réponses de l'API de la banque au chargement de la page (`capture_api.js`), sans ouvrir le panneau de chaque opération. L'année des opérations vient de l'API. Le clic simulé reste utilisé pour les lignes non trouvées. Ajout de la commande `ceCompareDetails()` pour vérifier la correspondance.
- Virements reçus et autres crédits enrichis à nouveau : la liste affiche leur montant sans « + », ce qui empêchait de reconnaître leur panneau de détail.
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
