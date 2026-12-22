# [LoL Skins](https://fabiandrt3-png.github.io/lol-skins/) · V4

Galerie de splash arts League of Legends, Wild Rift et Legends of Runeterra. L’interface est en anglais et suit le thème clair ou sombre de l’appareil.

## Aperçus

Captures de la galerie en mode sombre avec les images du catalogue. Chaque aperçu s’ouvre en grand.

| Ordinateur · 1 280 px | Téléphone · 390 px |
| --- | --- |
| [![Liste des champions sur ordinateur](docs/champions-desktop.jpg)](docs/champions-desktop.jpg) | [<img src="docs/champions-mobile.jpg" alt="Liste des champions sur téléphone" width="188">](docs/champions-mobile.jpg) |
| [![Skins de Camille sur ordinateur](docs/camille-desktop.jpg)](docs/camille-desktop.jpg) | [<img src="docs/camille-mobile.jpg" alt="Skins de Camille sur téléphone" width="188">](docs/camille-mobile.jpg) |
| [![Univers sur ordinateur](docs/explore-desktop.jpg)](docs/explore-desktop.jpg) | [<img src="docs/explore-mobile.jpg" alt="Univers sur téléphone" width="188">](docs/explore-mobile.jpg) |

## Parcourir la galerie

- **Champions** conserve la grille de petites icônes. Sélectionne une lettre pour réduire la liste ou cherche directement un champion, une variante, une gamme ou un skin. Par exemple, `kaisa kda` retrouve les skins K/DA de Kai’Sa.
- **[Explore](https://fabiandrt3-png.github.io/lol-skins/#view=explore)** ouvre les univers et les gammes. Essaie [K/DA](https://fabiandrt3-png.github.io/lol-skins/#view=explore&group=skinLines&theme=K%2FDA). **Latest releases** affiche les sorties datées de la plus récente à la plus ancienne. **Shuffle** ouvre une illustration au hasard dans le catalogue.
- **All skins** rassemble les illustrations de tous les champions. Les cartes arrivent par lots de 36. **Show more** affiche le lot suivant.
- **Favorites** regroupe les favoris de cet appareil. Le cœur d’une carte et celui de la visionneuse restent synchronisés, y compris entre deux onglets du même site.
- Les flèches près du nom du champion mènent au précédent et au suivant. Sur une fiche, combine une plateforme, une catégorie et le cœur. **All** efface ces filtres. Le menu de tri propose l’ordre de la collection, les dates croissantes ou décroissantes et le nom du skin. Les dates absentes restent à la fin des tris par date.
- Dans le menu **⋯** de la visionneuse, **Copy link to skin** copie une adresse directe vers le skin, indépendamment de tes filtres et de tes favoris. Les liens `#champion=Camille` fonctionnent toujours. Un niveau LoR possède son propre lien, par exemple `#champion=Akshan&skin=lor%3A%3Aakshan%3A%3Aoriginal%3A%3Alevel-2`.

| Commande | Fonction |
| --- | --- |
| `/` | Placer le curseur dans la recherche |
| Flèches gauche et droite | Passer immédiatement à l’illustration voisine |
| Glissement à la souris ou au doigt | Changer d’illustration à l’échelle initiale |
| Molette ou double-clic | Zoomer à l’endroit du curseur, puis déplacer l’image par glissement |
| `+`, `-`, `0` | Agrandir, réduire ou réinitialiser |
| Pincement | Utiliser le zoom natif du téléphone |
| `F` | Masquer ou réafficher les commandes. Sur téléphone, choisir **Hide controls**, puis toucher l’image pour revenir |
| Échap | Fermer le panneau actif, réinitialiser le zoom, réafficher les commandes ou fermer la visionneuse |

## Comparer ou télécharger

Ouvre [Classic Ahri](https://fabiandrt3-png.github.io/lol-skins/#champion=Ahri&skin=ahri%3A%3Aclassic-ahri%3A%3A19), puis **⋯**. **PC / Wild Rift** compare deux illustrations de la même édition. **Previous / Current** compare la version archivée à la version actuelle. Déplace la séparation au doigt, à la souris ou avec les touches fléchées. Chaque option apparaît seulement si les images correspondantes sont référencées.

Le menu indique les dimensions de l’image chargée. **Download image** enregistre le fichier disponible après la recherche de la HD. Si l’hébergeur bloque le téléchargement direct, **Open original image** ouvre le fichier pour l’enregistrer depuis le navigateur.

## Collections et sauvegarde

Le bouton dossier ajoute un skin à une ou plusieurs collections, indépendamment du cœur. Retrouve-les dans **Favorites**. Le bouton **Backup** exporte les favoris et dossiers au format JSON. Sur l’autre appareil, ouvre **Favorites** puis **Import** et sélectionne ce fichier. Les dossiers de même nom sont fusionnés et les favoris existants conservés. Les données restent dans le navigateur, sans compte ni synchronisation distante.

## Installation

Sur iPhone, ouvre la galerie dans Safari, utilise le menu de partage et choisis **Sur l’écran d’accueil**. Sur ordinateur, utilise l’option d’installation de Chrome ou Edge lorsqu’elle est proposée. Après la première mise en cache, la liste et les collections restent consultables si le serveur est indisponible. Les illustrations distantes et certains textes nécessitent encore une connexion. Le préchargement HD se limite à l’image voisine dans la direction de lecture sur les connexions adaptées.

## Ajouter un skin manuellement

Pour ajouter un skin toi-même, **ne modifie plus `data/image-overrides.json`**.

Modifie uniquement `data/manual-skins.txt`.

Chaque ligne décrit un skin avec les champs suivants.

```text
Champion | Nom du skin | PC, WR ou LoR | image carte | image plein écran HD | après ce skin (optionnel)
```

Exemple sur PC

```text
Anivia | Old God Anivia | PC | https://exemple.com/anivia.jpg | https://exemple.com/anivia-hd.jpg
```

Pour Wild Rift, écris `WR` dans la troisième colonne.

```text
Lux | Nouveau skin Lux | WR | https://exemple.com/lux.jpg | https://exemple.com/lux-hd.jpg
```

Pour Legends of Runeterra, écris `LoR` dans la troisième colonne.

```text
Akshan | Variante LoR Akshan — Level 1 | LoR | https://exemple.com/akshan-lor.png | https://exemple.com/akshan-lor-hd.jpg
```

Pour placer un chroma ou une variante juste après son skin parent, ajoute le nom du parent en sixième colonne.

```text
Aatrox | Variante spéciale | PC | https://exemple.com/carte.jpg | https://exemple.com/hd.jpg | Mecha Aatrox
```

Les lignes qui commencent par `#` sont des commentaires. L’application crée les identifiants automatiquement et ignore les lignes incomplètes. Elle suppose une sortie PC si la plateforme n’est ni Wild Rift ni Legends of Runeterra. Utilise des liens directs vers des images.

Sans sixième colonne, le tri est automatique. S’il manque une date et un parent, la carte apparaît à la fin de la liste de son champion. Le fichier manuel est relu sans cache après déploiement, sans modification de `version.json`.

## Architecture

- `index.html` — structure sémantique de l’interface
- `styles.css` — styles principaux desktop et mobile
- `lore.css` — styles isolés du panneau de lore plein écran
- `app.js` orchestre la navigation, les cartes, l’historique et les favoris
- `english-ui.js` prépare les libellés, les badges, l’index de recherche et les tris avant le rendu
- `images.js` charge les images, gère les erreurs temporaires et décode les sources HD
- `lightbox-hd.js` gère les gestes, le clavier, le cadrage et le zoom
- `viewer-tools.js` affiche les comparaisons, la résolution et les commandes de téléchargement
- `editions.js` vérifie les noms de fichiers, les redirections connues et les références aux archives
- `discover.js` regroupe les univers, gammes, sorties et paires PC / Wild Rift
- `collections.js` gère les dossiers et les sauvegardes locales
- `sw.js` et `manifest.webmanifest` permettent l’installation et la mise en cache de la galerie
- `lore.js` — bouton et panneau de lore, sans modifier le carrousel ou le zoom
- `data-loader.js` — charge le catalogue principal, les skins LoR générés et les ajouts manuels
- `catalog-order.js` — tri chronologique, rattachement aux skins PC et dédoublonnage des illustrations
- `data/skin-order.json` — dates et univers pré-générés, chargés avec le catalogue
- `data/skin-order-overrides.json` — dates absentes du Wiki, accompagnées de leur source
- `data/skin-artwork-corrections.json` — corrections vérifiées de liens vers une mauvaise illustration, intégrées aux métadonnées générées
- `data/skin-visual-duplicates.json` — équivalences PC/Wild Rift vérifiées en comparant les images, avec preuves et variantes conservées
- `data/image-overrides.json` — catalogue principal LoL / Wild Rift et carte des meilleures sources de splash arts vérifiées
- `data/lor-skins.json` — catalogue généré des skins Legends of Runeterra, avec une entrée distincte pour chaque artwork de niveau
- `data/lor-art.json` — index technique des illustrations officielles de champions LoR provenant du Data Dragon Riot
- `data/manual-skins.txt` — **petit fichier à modifier à la main pour ajouter/corriger rapidement des skins**
- `data/skin-lore.json` — métadonnées de lore affichées dans le plein écran
- `legacy/index-original.html` — copie intacte du prototype initial, conservée uniquement comme référence historique
- `scripts/` — audit, réparation Wild Rift, génération LoR et recherche d’originaux haute résolution

## Chargement et performances

Au runtime, l’application charge en parallèle le catalogue principal, les entrées LoR, les ajouts manuels et les métadonnées de tri pré-générées. Elle ne contacte pas le Wiki pour retrouver les dates et les univers.

Le navigateur ne télécharge jamais les gros jeux de données complets de Legends of Runeterra. GitHub Actions les traite en amont et ne publie que les entrées nécessaires dans `data/lor-skins.json`.

Pour chaque champion, les skins PC forment la base chronologique, avec Classic en premier. Une illustration Wild Rift ou LoR suit son équivalent PC, sinon le premier skin PC de la même gamme, sinon du même univers. La gamme exacte est prioritaire sur l'univers plus large (par exemple Coven avant Eclipse). Les skins sans équivalent PC restent classés selon leur propre date. Les chromas suivent leur parent, les niveaux LoR restent dans l'ordre et les placements manuels explicites sont prioritaires.

Une même illustration, identifiée par son fichier source canonique et son skin, n'apparaît qu'une fois. Les miniatures et versions HD du même fichier sont rapprochées, les artworks distincts, chromas et niveaux LoR sont conservés. Un lien HD ou de secours commun ne suffit pas à fusionner deux skins. Les favoris d'un doublon sont transférés à la carte conservée. Les corrections de liens erronés sont appliquées avant cette comparaison.

Les fichiers PC et Wild Rift peuvent aussi contenir la même illustration sous des noms différents, avec un recadrage, une symétrie ou une compression différente. Le catalogue utilise alors les équivalences visuelles vérifiées de `data/skin-visual-duplicates.json`. La carte PC est conservée avec les deux badges et reste accessible dans les deux filtres. Les favoris WR rejoignent cette carte, les chromas WR suivent toujours leur parent. Une équivalence n'est appliquée que si les deux identifiants, le skin et les fichiers principaux correspondent encore aux preuves. Les versions redessinées ou comportant des détails visuels différents restent séparées. La détection visuelle des doublons se fait en amont.

Les dates et univers proviennent des modules SkinData, SkinDataWR et LoRCosmetics du League of Legends Wiki. Un skin sans date fiable reste à la fin de son groupe, aucune date n'est inventée pour une sortie annulée ou annoncée. Une indisponibilité des métadonnées laisse fonctionner la galerie avec les dates du catalogue et les correspondances de noms exactes.

Les cartes LoR conservent l’artwork exact de leur niveau. Le plein écran essaie en priorité la version HD exacte correspondante, si elle n’existe pas, il retombe sur l’artwork original sans changer de variante.

Les métadonnées de lore sont demandées à la première ouverture compatible. Le contenu provient des données officielles du client. Quand il manque, le bouton reste désactivé.

Les données sont indexées une fois en mémoire par champion afin d’éviter les filtrages complets répétés à chaque rendu.

La fusion des catalogues utilise également un index par identifiant et conserve la priorité des ajouts manuels avant le tri. Les consommateurs partagent le même chargement, une erreur du catalogue principal libère ce chargement pour permettre une nouvelle tentative.

Un changement de favori met à jour les boutons concernés sans recréer les cartes ni réinitialiser l’image HD ou le zoom. La galerie est recalculée lorsqu’un retrait dans le filtre Favoris modifie les résultats. La visionneuse découple le chargement HD des gestes. Elle annule une requête devenue obsolète et conserve le zoom volontaire pendant l’arrivée de la version détaillée. Les contrôles et les flèches ont leur propre espace autour de l’image.

Les images HD sont associées à l’identifiant unique du skin. Deux niveaux LoR ayant le même titre affiché conservent chacun leur propre artwork.

## Sources de splash arts

Les petites icônes du catalogue restent prioritaires. Pour Imgur, l’application utilise le domaine d’images avec l’identifiant d’origine. Si un fichier Wiki d’origine est identifiable, sa petite version carrée est essayée avant le splash art. Les erreurs d’images sont mémorisées pendant une minute.

Pour les anciennes entrées possédant déjà un fichier Wiki propre au champion, une proposition automatique de meilleure résolution doit garder le même nom d’illustration et la même plateforme. Les fichiers partagés par plusieurs champions et les ajouts manuels conservent leurs règles propres.

Les sources peuvent notamment inclure League of Legends Wiki HD, Riot/CommunityDragon, Data Dragon League of Legends, les ressources Wild Rift vérifiées et le Data Dragon officiel Legends of Runeterra.

Chaque illustration de Legends of Runeterra possède sa propre carte et ses propres sources, distinctes de celles des autres jeux.

## Audit des splash arts

Le workflow `.github/workflows/audit-splashes.yml` s’exécute chaque semaine et sur demande. Il régénère les données LoR, vérifie les sources PC et Wild Rift, recherche des originaux de meilleure qualité et publie ses résultats dans les rapports d’audit.

Le script `scripts/update-skin-order.mjs` actualise les dates, les gammes et les univers. Il conserve les anciennes métadonnées si les sources sont incomplètes ou indisponibles. L’audit protège la résolution des sources déjà vérifiées et le navigateur vérifie la correspondance des noms de fichiers avant d’afficher une version de remplacement.

## Lancer le projet

Le projet utilise `fetch()`, il doit donc être servi via HTTP. GitHub Pages fonctionne directement.

Lance un serveur local à la racine du dépôt.

```bash
python -m http.server 8000
```

Puis ouvrir `http://localhost:8000`.

## Vérifications

Les tests unitaires et d’intégration nécessitent Node.js 22 ou supérieur.

```bash
node --test tests/*.test.mjs
```

Le [bilan de l’audit V4](docs/audit-v4.md) précise les corrections et les sources à surveiller. `node scripts/audit-gallery.mjs` examine les URL de la galerie. Ajoute `--live` pour interroger les sources distantes en lecture seule.

Les tests couvrent le catalogue complet, sa chronologie, les équivalences PC et Wild Rift, les variantes LoR, les ajouts manuels, la reprise après erreur, les libellés, la recherche, les favoris et le calcul du zoom.

Le test de navigation utilise Chrome et ChromeDriver compatibles, détectés dans le PATH ou avec la variable `CHROMEDRIVER` pour le pilote. Sans le pilote, ce test est indiqué comme ignoré. Il démarre un serveur temporaire sur la boucle locale, charge les données du dépôt et simule les images distantes et le lore. Il vérifie l’interface aux formats 1440 × 900 et 390 × 844. La disponibilité réelle des hébergeurs reste l’objet de l’audit des splash arts.

Pour une modification du code client, actualise le numéro des ressources dans `index.html`, les imports des modules, `sw.js` et `version.json`. Le catalogue et le lore suivent la version des données, que le workflow hebdomadaire peut faire évoluer indépendamment.
