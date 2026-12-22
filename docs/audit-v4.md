# Audit V4 du 22 décembre 2026

L’audit examine les URL choisies par le chargeur du site après le tri, la prise en compte des ajouts manuels et le rapprochement des plateformes. La vérification des noms de fichiers et des réponses HTTP ne remplace pas une inspection visuelle individuelle.

## Résultat sur le catalogue

| Contrôle | Résultat |
| --- | ---: |
| Champions | 178 |
| Cartes visibles après dédoublonnage | 3 343 |
| Identifiants reconnus, anciens liens compris | 3 886 |
| Illustrations LoR | 524 |
| Paires PC et Wild Rift comparables | 151 |
| Cartes avec archive antérieure | 590 |
| Univers et gammes | 157 et 257 |

Deux noms provisoires de Jayce et Mel désignaient les mêmes sorties Wild Rift que leurs éditions *Confession Melody*. Les 3 345 cartes initiales deviennent 3 343 cartes, tout en conservant les anciens liens et favoris.

## Sources et corrections

- Le [premier passage](https://github.com/fabiandrt3-png/lol-skins/actions/runs/51169503507) a confirmé les deux sources principales pour 3 176 cartes sur 3 345. Une absence dans l’index du Wiki peut provenir d’une redirection. Des requêtes directes ont donc complété ce premier passage.
- Le [contrôle des liens suspects](https://github.com/fabiandrt3-png/lol-skins/actions/runs/51171575948) a renvoyé 161 réponses 404. La visionneuse écarte ces URL HD et conserve une source compatible. K/DA FIRESTARTER Akali fait partie des fichiers retenus après vérification directe.
- Les aperçus de Bard Bard, Pool Party Draven, Zenith Games Blitzcrank, Classic Briar, Sea Hunter Aatrox et Faerie Court Fiora utilisent des fichiers vérifiés. La HD de PROJECT: Vi reste associée à Vi. Cosmic Lux et Dark Cosmic Lux restent distincts.
- Les fichiers `_old` servent au comparateur lorsqu’ils correspondent à l’édition. Les rééditions Prestige et les fichiers qui renvoient à une image courante sont écartés. Le rapprochement PC / Wild Rift exige un même champion et une seule édition identifiable de chaque côté.
- Le [deuxième passage](https://github.com/fabiandrt3-png/lol-skins/actions/runs/51172550472) a confirmé les deux sources principales de 3 331 fiches sur 3 343. Ces sources peuvent être identiques lorsqu’une seule résolution existe. Parmi les 12 cas restants, le [contrôle direct](https://github.com/fabiandrt3-png/lol-skins/actions/runs/51173581688) a confirmé les images d’Akali et de Chibi Alistar. Quatre autres liens HD ont été écartés pour Black Alistar (Modern), Classic Amumu, Mecha Aurelion Sol et Classic Corki.
- La [dernière vérification](https://github.com/fabiandrt3-png/lol-skins/actions/runs/51173835071) confirme les quatre remplacements et les deux chromas Primordian d’Aatrox, Catseye et Ruby. Au total, au moins une source a répondu pour **3 339 fiches sur 3 343** pendant ces contrôles.
- Les données sources, les corrections manuelles et les preuves de dédoublonnage ne sont pas réécrites par l’audit.

## Sources à surveiller

Quatre fiches Wild Rift conservent leur identifiant et leur adresse d’origine. Aucune illustration de remplacement exacte n’a pu être confirmée. Un message signale l’image indisponible si le serveur ne répond pas avec un fichier valide.

- Ascended Movie Director Ryze
- Scorpio Deity Skarner
- Scorpio Deity Ancient Wisdom Skarner
- Ascended Soul Fighter Varus

## Reproduire les contrôles

Avec Node 22 ou plus récent, lancer depuis la racine du dépôt.

```sh
node --test tests/*.test.mjs
node scripts/audit-gallery.mjs
node scripts/audit-gallery.mjs --live
```

La suite vérifie à chaque modification les noms de fichiers de la galerie, les liens conservés, les collections et les comparaisons. La dernière commande interroge le Wiki par lots et demande un extrait des images des autres hébergeurs autorisés. Elle distingue les paires confirmées des entrées à examiner. Un délai dépassé ou un blocage temporaire ne suffit pas à supprimer une carte.
