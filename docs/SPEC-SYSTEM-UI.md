# Spec — L'habillage du système CoC7 (ouverte le 2026-12-26)

> Statut : **lot 1 (états) : les sept du système dessinés, les dix-huit de Foundry à faire** ; **lot 2 (cartes de chat) : les polices, le résultat des jets, les boutons et les cadres**.
> Méthode : une règle entre d'abord ici, puis un scénario du banc la vérifie, puis vient le code.

## 1. Principe

Une section à part de DAS · Cthulhu : elle ne montre rien de nouveau, elle **change l'aspect de ce que le système
affiche déjà**.

- **R1** — Apparence seule : aucun jet, aucune règle, aucun bouton du système n'est changé.
- **R2** — Rien n'est écrit dans le monde. Module éteint, le système se retrouve tel quel, sans image cassée.
- **R3** — Le CSS d'abord ; du JavaScript seulement là où une feuille de style n'atteint pas (pions dessinés sur la
  carte, adresse des images).
- **R4** — Ce qui n'est pas encore habillé garde l'aspect du système : on avance image par image.
- **R5** — La feuille et le chat se choisissent ensemble, par un **thème** (section « Les thèmes ») ; les états gravés gardent leur
  réglage. Tout est dans l'onglet « Système » de la fenêtre de réglages (choix du Gardien, pour toute la table).

## Les thèmes (demande du MJ, 2027-01-01)

Un seul réglage, `theme`, pour toute la table.

- **T1** — **Défaut** : la feuille et le chat du système, tels quels.
- **T2** — **Chat amélioré** : la feuille du système, et le chat du lot 2 (C1 à C18). C'est le thème de départ d'un monde.
- **T3** — **Horror** : la feuille du lot 3 et le chat Horror (T4, T5), ensemble. Un joueur peut prendre un autre thème pour ses
  feuilles (F7) ; le chat suit toujours celui de la table.
- **T4** — Le chat Horror prend les matières de la feuille : qui parle est écrit sur la **brume**, la carte est un **papier déchiré**,
  les titres sont en Oranienbaum sous le filet à l'éventail, à l'encre rouge. La brume d'un message privé tire sur le violet, celle
  d'un jet caché sur le rouge sombre.
- **T5** — Il garde les règles du chat amélioré (encres des niveaux, filets, hachures du Gardien, étiquettes ; C17 compris). Le critique et la
  maladresse luisent, laiton et rouge. Un jet sans difficulté reste à l'encre noire : le rouge d'un nombre veut dire échec. Les
  portraits et les armes sont de petites photos. Un bouton n'a qu'un trait ; il devient turquoise sous la souris.
- **T6** — Même aspect, interface claire ou sombre.

## 2. Où vit le code

| Quoi | Où |
|---|---|
| Un élément habillé | `module/scripts/system/<élément>.mjs` (s'il a besoin de code) et `module/styles/system/<élément>.css` |
| Réglages | onglet `System` de `module/scripts/settings.mjs` |
| Images d'origine | `art/icons/<famille>/<nom>.png`, familles `conditions` et `results` (hors dépôt), puis `node tools/build-icons.mjs` |
| Vérification | banc de test, `coc7/scenarios/das-cthulhu-<élément>.mjs` |

Les autres feuilles de style suivent la même règle, un fichier par élément : `base`, `character-hud`, `party-hud`,
`combat-hud`, `menu`, `settings-window`, `sanity`, `illusion`, `aim`. L'ordre de chargement est celui de `module.json`.

## 3. Lot 1 — Les états

### Où un état s'affiche

| Endroit | Ce que le système y met | Comment on l'habille |
|---|---|---|
| Pion (petit carré, ou grand au centre pour « mort »), suivi de combat, listes d'effets | l'image de l'effet | `ActiveEffect#img`, à la préparation |
| Palette du pion | `CONFIG.statusEffects` | image remplacée au démarrage |
| Fiches (enquêteur, résumé, PNJ et créature) | un glyphe de police | CSS |

### Règles

- **E1** — Un état qui a une image la montre à ces trois endroits ; sans image, il garde l'icône du système.
- **E2** — Une image choisie par le Gardien sur un effet n'est jamais remplacée ; un effet qui porte plusieurs états non plus.
- **E3** — L'effet créé garde dans le monde l'icône du système, qu'il vienne du système, de la palette ou d'une fenêtre
  enregistrée.
- **E4** — Sur les fiches, seul le dessin change : l'icône prend la couleur et l'opacité que le système donne à son glyphe
  (posé, absent, survolé) ; un état posé garde son halo, rouge pour le corps, vert pour la folie.
- **E5** — Une image doit rester lisible à **20 pixels** (taille sur un pion) : un seul emblème, masses pleines.
- **E6** — Style (décision du MJ, 2026-12-26) : **à plat, une seule couleur** (os, `#D9D4C1`), **taillé comme une gravure sur
  bois** — bords ébréchés, pointes effilées, quelques entailles en coin pour l'ombre. Des emblèmes, pas des scènes. Ni objet
  peint, ni dégradé, ni cercle autour, ni pictogramme moderne.
- **E7** — En français, « Vulnérable » (*Prone*) se lit **« À terre »** (décision du MJ, 2026-12-26), sur les fiches comme dans la
  palette du pion, même si un module de traduction remet l'ancien mot. Un effet déjà posé dans le monde garde le nom qu'il avait.

### Images à faire

Nom du fichier à déposer dans `art/icons/conditions/` : dessin clair sur fond noir uni. L'outil n'en garde que la forme
(clair = plein, noir = vide) et la remplit de la couleur os ; 256 px à l'arrivée.

**A. Les sept états du système** — les seuls présents sur les fiches, à faire en premier.

| État | Icône actuelle | Fichier | Idée d'image |
|---|---|---|---|
| À terre (« Vulnérable » dans le système) | silhouette qui tombe | `prone` | corps qui plonge, tête en bas |
| Inconscient(e) | tête et étoiles | `unconscious` | œil clos sous trois étoiles |
| Blessure grave | bras en écharpe | `major-wound` | os brisé, noué d'un bandage |
| Mourant(e) | battement de cœur | `dying` | cœur anatomique fendu, une goutte |
| Mort | pierre tombale | `dead` | stèle brisée à croix gravée |
| Folie passagère | araignée pendue | `bout-of-madness` | araignée pendue, un œil pour abdomen |
| Folie (persistante) | crâne à tentacules | `insanity` | crâne d'où sortent des tentacules |

**B. Les états de Foundry utiles en enquête** — pion et palette seulement.

| État | Fichier | Idée d'image |
|---|---|---|
| Étourdi | `stunned` | cloche de bronze qui vibre |
| Entravé | `restrained` | corde nouée |
| Paralysé | `paralysed` | main de pierre |
| Endormi | `asleep` | flacon de chloroforme |
| Aveugle | `blind` | bandeau noir |
| Sourd | `deaf` | cornet acoustique |
| Réduit au silence | `silenced` | bâillon |
| Effrayé | `afraid` | œil écarquillé |
| Saignement | `bleeding` | goutte de sang |
| Empoisonné | `poisoned` | fiole marquée d'un crâne |
| Malade | `diseased` | masque de médecin de peste |
| En feu | `burning` | flamme |
| Gelé | `frozen` | éclat de glace |
| Électrocuté | `electrocuted` | bobine et arc électrique |
| Acide | `acid` | flacon qui ronge |
| Maudit | `cursed` | Signe jaune ou poupée à épingles |
| Invisible | `invisible` | silhouette de fumée |
| Marqué | `marked` | sceau de cire à l'œil |

**C. Laissés tels quels** — treize états de fantasy : vol, lévitation, fouissement, régénération, dégénérescence,
amélioration, affaiblissement, cible, béni, et les quatre boucliers.

### Questions ouvertes

1. Les états du groupe C : les laisser, ou les cacher de la palette du pion ?
2. Le d10 du test de CON d'un mourant (fiche) : le remplacer par le dé de verre vert du HUD ?

## 4. Lot 2 — Les cartes de chat

Le système en a quatorze : jet simple, jet en attente, jet combiné, jet opposé, attaque de mêlée (attaquant et
défenseur), attaque à distance, dégâts, test de SAN, test de CON, sort, poursuite, progression, jet dans un texte.

### Les polices

Relevé en jeu le 2026-12-26 : une carte est presque toute en Noto Sans (une citation, en Signika, la police de Foundry), alors
qu'une fiche d'enquêteur s'écrit en Modesto Condensed (titres, étiquettes) et en Lusitana (valeurs, textes).

- **C1** — Le chat s'écrit avec les deux polices de la fiche d'enquêteur, et aucune autre : ce sont ses variables
  (`--investigator-sheet-primary-font`, `-secondary-font`) qui servent. Une police de fiche choisie dans les réglages du
  système vaut donc aussi pour le chat.
- **C2** — La police des **titres** : nom de qui parle, titre de la carte, intitulés, boutons, étiquettes, total des dés. En
  grandes capitales pour le nom et le titre de la carte seulement ; ailleurs, les minuscules de Modesto sont de petites capitales.
- **C3** — La police des **textes** : tout le reste (récit, description, précision du jet, heure, ce que l'on tape).
- **C4** — Modesto est étroite et Lusitana petite : les tailles montent pour rester aussi lisibles qu'avant. Les icônes
  gardent leur police. Aucune couleur, aucune disposition ne change.
- **C5** — Vaut pour tout message, carte du système ou d'un autre module ; une police posée par un module sur sa propre carte
  reste la sienne.

### Le résultat des jets

Le système donne six niveaux (maladresse, échec, réussite ordinaire, majeure, extrême, critique) par des aplats de couleur, et
l'écart avec la difficulté par des icônes modernes : étoiles, médailles, araignées, crânes.

- **C6** — À plat, comme une page imprimée : le nombre est **à l'encre sur le parchemin**, grand, sans boîte ni aplat ; un
  filet taillé à la gouge le souligne. Un jet sans difficulté reste à l'encre noire.
- **C7** — Une encre par niveau de réussite (décision du MJ, 2026-12-26) : **vert** ordinaire, **bleu** majeure, **violet**
  extrême, **laiton** critique ; rouge sang pour un échec. Les marques prennent l'encre du nombre. Le niveau se compte aussi
  aux **filets** (un, deux, trois) : il se lit sans la couleur. Un tir d'arme à feu suit la même règle ; sa carte ne nomme le
  niveau que dans son texte, le module l'y lit.
- **C8** — Le critique et la maladresse sont **en négatif** : le nombre en os sur un bloc plein, aux bords nets. Ce sont
  les deux seuls aplats de couleur, pour qu'on les voie de loin.
- **C9** — Les quatre marques du système deviennent des gravures de la même famille que les états (E6) : signe des
  Anciens, signe taillé dans la pierre, tête de Cthulhu (à la place de l'araignée, demande du MJ, 2026-12-26), crâne fêlé. Leur **nombre** reste celui du système.
- **C9 bis** — Le signe des Anciens est la **branche** (une tige, cinq rameaux) dessinée par Lovecraft dans sa lettre à Clark
  Ashton Smith du 7 novembre 1930, retracée par nous. Jamais l'étoile à l'œil de Derleth ni le Signe jaune : Chaosium en
  revendique les dessins, et ce module est public. Pas d'étoile non plus : elle fait shérif (décision du MJ, 2026-12-26).
- **C10** — Aucun texte, aucune infobulle, aucun jet ne change ; les rouges vifs d'une ligne de résultat (enrayage, niveau
  acheté) prennent les mêmes encres.

### Les boutons et les cadres

Le système pose des boutons arrondis de Foundry, des étiquettes qui leur ressemblent, des rainures en relief, et un fond mauve
sous tout ce que le Gardien est seul à voir.

- **C11** — Un **bouton** est une plaque imprimée : un **trait d'encre net et régulier**, coins droits, une ombre d'encre au fond.
  Ni arrondi, ni relief, ni halo. Aucun encadré n'a de bord taillé au couteau (décision du MJ, 2026-12-26) : cette taille reste
  aux dessins et aux filets. Le survol fonce le fond ; un bouton indisponible pâlit ; il garde sa place et sa taille.
- **C12** — Un choix **retenu** (portée, mode de tir, dé bonus…) est en négatif, os sur encre noire. Le rouge ne sert plus qu'aux
  échecs et aux alertes.
- **C13** — Une **étiquette** n'est pas un bouton et n'en a plus l'air : pas de cadre, un losange d'encre devant le mot.
- **C14** — Le fond mauve disparaît. Ce que le Gardien est **seul** à voir porte des hachures dans la marge gauche ; ce qu'il
  partage avec le joueur concerné ne porte rien.
- **C15** — Les rainures deviennent des **filets taillés**. Sous le titre d'une carte, un cul-de-lampe à nous : un œil entre deux
  filets qui s'enroulent.
- **C16** — Un texte que le système habille en bouton sans qu'on puisse cliquer (attente, dégâts infligés, issue d'un jet
  opposé) se lit entre deux filets, sans plaque. Le gagnant d'un jet opposé est encadré de laiton, une égalité d'encre.
- **C17** — Un bouton, une étiquette ou un champ d'un autre module, ou d'un message libre, prend cet habillage ; dès que ce
  module lui donne le sien, c'est le sien qui gagne.
- **C18** — Aucun texte, aucune place, aucune action ne change, sauf C19 et C20.
- **C19** — La **description d'une arme** (prix, catégorie, histoire) ne s'affiche plus sur ses cartes de tir, de mêlée et de dégâts (demande du
  MJ, 2027-01-01) : elle se lit sur la fiche de l'arme. Son texte « Spécial », qui est une règle, reste. Thème Défaut : rien ne change.
- **C20** — Les cartes d'attaque (tir et mêlée) sont **compactes** (demande du MJ, 2027-01-02) : un bouton est large comme son texte, toujours sur
  une ligne, et plusieurs tiennent côte à côte ; les quatre portées vont deux par deux. La ligne « Dés de Pénalité / Dés Bonus » au-dessus
  de la réglette disparaît : l'échelle de -2 à +2 le dit. Aucun choix ne manque. Thème Défaut : rien ne change.

| Marque du système | Fichier (`art/icons/results/`) |
|---|---|
| étoile : réussite | `success` |
| médaille : critique | `critical` |
| araignée : échec | `failure` |
| crâne : maladresse | `fumble` |

## Lot 3. La feuille d'investigateur, thème « Horror » (validé par le MJ le 2027-01-01)

L'aspect décrit ici est celui que le MJ a retenu : ne pas le retoucher sans sa demande.

Demande du MJ : l'esprit d'Horreur à Arkham, une mise en page graphique et des matières qui ont l'air vraies. D'abord une version sombre, devenue le thème « Horror ».

- **F1** — Le fond est une brume bleu-vert neutre : rien d'astronomique, et pas de paysage (décisions du MJ). Dessus, du **papier crème déchiré**
  tenu par des coins de photo **dans lesquels il est glissé** (le fond du coin derrière la feuille, le rabat devant, demande du MJ) : toutes les pages y sont écrites à l'encre, sauf Équipement. Une première version en cuir et papier
  peint a été refusée (« un peu terne et triste »), et avant elle les cadres moulurés (« c'est too much »).
- **F2** — Le portrait garde la photo papier du système, seule : ni pince, ni seconde photo derrière (décision du MJ). Le nom est en grand, sans
  libellé ; l'occupation en italique dessous.
- **F3** — Les rubans sont courts, en papier crème, turquoise pour la page ouverte, avec une **icône d'objet du module** chacun. Pas de
  nom écrit : il est en infobulle (décision du MJ). Ni illustration peinte pour l'occasion, ni picto blanc.
- **F4** — PV, PM, Chance et SAN : une couleur vive, la valeur, le maximum et une jauge. Pas de picto (décision du MJ).
- **F5** — L'argent et les notes sont sur une feuille déchirée, sous une pince.
- **F5 bis** — Titres en Oranienbaum (licence OFL, fichier joint), au plus près des titres d'Horreur à Arkham ; la police de ceux-ci est
  commerciale et ce dépôt est public. Le titre de la page reste en place quand la page défile. Dessous, un filet d'imprimeur tout en courbes, à petit éventail
  (le double trait droit au crâne a été refusé : « trop droit »).
- **F6** — L'onglet Équipement se montre en **liste** ou en **cases**, au choix de chaque joueur (bouton en haut à droite de l'onglet,
  même choix dans les réglages). Une case : l'image en grand, le nom dessous (avec
  le thème Horror, une petite photo : lumière verte pour un objet, rouge pour un ouvrage, violette pour un sort, ambre pour une arme), la quantité si elle n'est pas 1, les actions au survol ;
  cliquer l'image fait comme cliquer le nom. Vaut aussi en thème clair et sans le thème Horror.
- **F7** — L'habillage est un **thème de feuille** nommé « Horror » (demande du MJ). Il a le **même aspect** que l'interface soit claire ou
  sombre (décision du MJ). Foundry le propose à côté de Clair et Sombre dans la configuration de la feuille : chacun le choisit pour un
  investigateur ou pour tous. Un réglage de la table le donne à ceux qui n'ont rien choisi ; par défaut, celui du système.
- **F8** — Aucun jet, aucun texte, aucun champ ne change.
- **F9** — Toujours actif : les rubans restent collés à la feuille même avec le module Lock View, dont la règle `.sheet-tabs` (marges
  de 16 px et défilement, pour la fenêtre de scène) touche toutes les fenêtres et détachait le ruban choisi.
- **F10** — La **barre de titre n'a pas de fond à elle** : la brume de la feuille monte derrière, d'un seul tenant et sans liseré en haut
  (celui des cartes du chat reste), et le titre prend la police de la feuille (demande du MJ). Les boutons gardent leur place et leur action. Réduite,
  la fenêtre garde la brume.
- **F11** — Les pictos d'action posés sur la brume (cadenas, lien, tri, valeurs, liste / cases) sont **turquoise**, comme les libellés
  (demande du MJ). Ceux de la barre de titre restent ivoire.

Images : `art/sheet/arkham/` (hors dépôt), découpées par `tools/build-sheet.mjs` vers `module/assets/sheet/`.
Scénario : `coc7/scenarios/das-cthulhu-feuille.mjs` du banc.
