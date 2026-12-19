# Spec — La SAN dans DAS · Cthulhu (proposition du 2026-12-19)

> Statut : **proposition, à valider par le MJ**. Rien n'est codé. Base : la vision du MJ du 2026-12-19 et l'audit
> `G:\Mon Drive\Jeux\Darsh MJ GDRIVE\Call of Cthulhu\OOTS\Foundry\Audit_suivi_SAN_2026-12-19.md`.

## 1. Principe

La gestion de la SAN quitte le Compagnon du MJ et passe dans **DAS · Cthulhu**. Le système CoC7 garde tous les jets
et toutes les cartes : le module **demande**, **montre** et **envoie**, il ne lance jamais un dé à la place du joueur
et n'écrit aucun chiffre sur une fiche (seul le clic du joueur sur la carte CoC7 applique la perte).

Deux boutons dans les outils du MJ (barre de gauche, groupe DAS · Cthulhu) :

| Bouton | Couleur | Ouvre |
|---|---|---|
| **Jet de SAN** | vert | la fenêtre de demande de jet (§2) |
| **Traumatismes** | rouge sombre | le menu des conséquences (§3) |

**Signature** de tout ce qui part vers un joueur (MP et plein écran) : « Gardien · Darshyne » (réglage du monde,
texte libre).

## 2. Jet de SAN

### Fenêtre du MJ

- Liste des **PJ des joueurs connectés**, portrait et nom, chacun coché ou non (tous cochés à l'ouverture).
- Deux **grandes cases** :
  - **Perte si réussi** : `0` par défaut ;
  - **Perte si raté** : `1d4` par défaut.
  Chacune accepte un nombre fixe ou une formule de dé (`1d3`, `1d6+1`, `2d10`…) ; une formule invalide est refusée
  avant l'envoi.
- Champ facultatif « Ce qu'ils voient » (texte affiché au joueur).
- Bouton **Envoyer**.

### Lien de jet dans un journal

Quand **le MJ** clique sur un lien `@coc7.sanloss[sanMin:…,sanMax:…]` (journal, page, carte), la fenêtre ci-dessus
s'ouvre, pré-remplie avec les deux pertes, au lieu du comportement de CoC7. Technique : un écouteur `click` en
phase de capture sur `document`, limité au MJ et à `a[data-check="sanloss"]`, qui arrête l'événement avant
l'écouteur posé par CoC7 (`CoC7Link.onRenderEnricher`). **Maj + clic** garde le comportement d'origine de CoC7.
Les joueurs ne sont pas concernés : leur clic lance le jet normalement.

### Côté joueur

- **Plein écran** toujours (carte au thème CoC7, flou derrière), avec le lien `@coc7.sanloss` cliquable : le joueur
  lance son jet depuis là, et la carte CoC7 fait la suite (perte, test d'INT, folie).
- Le même lien part **en MP** dans le chat (joueur + MJ), pour le retrouver si le plein écran est fermé.
- Visuel Winemancer et son propres au type « Jet de SAN » (§5).

## 3. Traumatismes

Un seul bouton, une seule fenêtre (voir §6 pour le choix). En haut, toujours visible :

### Bandeau « Pertes du jour » (MJ seulement)

Pour chaque PJ connecté : perte de SAN du jour / limite du jour, lues sur CoC7 (`attribs.san.dailyLoss` /
`dailyLimit`), avec une alerte quand la perte approche la limite (folie persistante). Chiffres visibles du MJ seul.

### Onglet « Crises de folie »

- Choix de la table parmi les **tables de folie de CoC7** : *Bouts of Madness* temps réel et résumé (compendium du
  système, ou les tables réglées dans `CoC7.boutOfMadnessRealTimeTable` / `…SummaryTable`), plus les tables du
  dossier « SAN » du monde, comme dans le Compagnon aujourd'hui.
- **Un tirage par joueur** : chaque PJ coché a sa ligne avec son résultat, **Relancer** et **Annuler** par ligne.
- **Envoyer** : MP au joueur (et au MJ) + plein écran. Les durées restent des jets cliquables dans la fenêtre
  (`[[/r 1d10]]` rounds ou heures), enrichis chez le joueur.

### Onglet « Hallucinations »

Conséquences purement RP, sans effet de jeu.
- Pour chaque PJ coché, le module tire **trois** hallucinations dans **sa** table personnelle et les montre au MJ.
- Le MJ en choisit une par PJ ; **Relancer** retire trois nouvelles propositions.
- **Envoyer** : MP + plein écran au joueur (visuel et son du type « Hallucination »).
- Table du PJ : flag `das-cthulhu.hallucinationTable` sur l'acteur, sinon les anciens flags
  (`gm-companion.hallucinationTable`, `arkham-suivi.hallucinationTableUuid`), sinon la table du monde
  « Hallucinations — <nom du PJ> ». Un PJ sans table est signalé dans la fenêtre.

### Onglet ou bouton « Contexte IA »

- Le MJ coche un PJ, choisit « crise » ou « hallucination » et peut ajouter une phrase de contexte.
- La demande part vers la session Claude qui écoute, par le pont déjà en place du Compagnon du MJ
  (événement du connecteur, comme « Demander à Claude »). Le Compagnon doit être actif ; sinon le bouton est grisé.
- Côté Claude : une skill dédiée lance un **agent rapide** (modèle léger) qui lit la fiche psychiatrique du PJ
  (journal « Suivi psychiatrique — <nom> »), la scène en cours et les dernières pertes, puis renvoie **trois
  propositions** courtes.
- Les trois propositions s'affichent dans la fenêtre Traumatismes ; le MJ en choisit une (ou redemande), puis
  envoie comme une hallucination ou une crise.

## 4. Tables d'hallucinations

Chaque PJ doit avoir une table d'**une trentaine** d'hallucinations. Ce n'est pas le module qui les écrit : Claude
les crée ou les complète dans le monde, par le connecteur, à partir de la fiche psychiatrique de chaque PJ, puis
pose le flag sur l'acteur. À faire sur le monde de The Forge (la copie locale `order-of-the-stone` est ancienne :
ses tables et fiches ne correspondent pas toutes aux PJ actuels).

## 5. Visuels et sons (réglages du module)

Pour chaque type de plein écran — **Jet de SAN**, **Crise de folie**, **Hallucination**, **Contexte IA** (reprend
celui du type envoyé) :
- un **visuel Winemancer** : une vidéo WebM transparente en boucle, jouée derrière la carte chez le joueur. Choix
  dans les dossiers d'overlays du monde (`Visuels/_Bibliotheque/Animations/Winemancer/Horror`… en local, le
  chemin équivalent sur The Forge), ou aucun ;
- un **son** : fichier au choix et **volume** propre au type ;
- secousse de l'écran oui / non.

## 6. Un menu ou deux ?

**Recommandation : un seul bouton « Traumatismes », avec deux onglets (Crises de folie, Hallucinations).** Les deux
partagent la sélection des PJ, le bandeau des pertes du jour, le Contexte IA et l'envoi en plein écran ; et le MJ
choisit souvent entre les deux au même moment (« crise ou simple hallucination ? »). Deux boutons ajouteraient une
icône à la barre pour la même fenêtre.

## 7. Ce que devient le Compagnon du MJ

- Son onglet SAN disparaît dans un monde CoC7 quand DAS · Cthulhu est actif (puis est retiré).
- Il garde le pont vers Claude, que DAS · Cthulhu utilise pour le Contexte IA.
- Le plein écran du Compagnon reste pour ses autres usages ; DAS · Cthulhu a le sien (socket du module), pour ne pas
  dépendre du Compagnon sur la table.

## 8. Découpage proposé

| Lot | Contenu |
|---|---|
| 1 | Bouton Jet de SAN, fenêtre, signature, plein écran + MP côté joueur, interception des liens de journal |
| 2 | Traumatismes : bandeau des pertes du jour, onglet Crises de folie |
| 3 | Onglet Hallucinations (trois propositions, relance) ; création des tables de 30 par PJ (Claude, monde Forge) |
| 4 | Visuels Winemancer, sons et volumes par type |
| 5 | Contexte IA : bouton, skill et agent rapide côté Claude |
| 6 | Retrait de l'onglet SAN du Compagnon du MJ |

## 9. Questions ouvertes

1. Signature : « Gardien · Darshyne » vous convient-il, ou une autre forme ?
2. La trace des pertes de la séance dans un journal du MJ (option A de l'audit) : on la garde, ou le bandeau des
   pertes du jour suffit ?
3. Le Contexte IA : un bouton dans chaque onglet (plus rapide), ou un troisième onglet ?

## Sanity loss applied automatically (2026-12-19, user's report)

CoC7's sanity card waits for the Keeper after the investigator's roll (« Involuntary action performed », « Roll SAN
loss » for a dice formula, « Apply »); the player sees none of these buttons, so a sent request never took anything off
the sheet until the Keeper clicked through the card. `sanity/auto-loss.mjs`: with the world setting `sanAutoLoss` (on by
default, Sanity tab), the active Keeper's client renders the card off screen (`message.renderHTML()`, CoC7's render hook
attaches its own click handlers there) and clicks those three steps in turn, so CoC7 rolls the loss (on the card) and
writes the sheet. Not automated: the player's own rolls (sanity, INT), bout of madness, Cthulhu Mythos, creature data.
Gotcha: a player's click on a `@coc7.sanloss` link creates the card and rolls at once; « Sanity check » shows only for a
moment. Bench: scenario `das-cthulhu.perte-auto` (dice loss taken off, setting off = card left alone).

## Bout duration and Temporary insanity state (2026-12-19, user's request)

- Sending a bout from the « Crises de folie » tab rolls its duration on the Keeper's client: 1D10, a roll message shown
  to the Keepers only. The player has nothing to roll.
- The tables are not edited: in the drawn text, a 1D10 duration (inline roll `[[/r 1d10]]` or « 1D10 rounds/heures »)
  becomes the rolled figure; when the text has none, a « Durée : N rounds » line is added. The Keeper's preview says
  « 1D10 (jetée à l'envoi) ». Claude's proposals (Contexte IA) no longer contain a duration: the module adds it.
- Duration mode: « Selon la table » = hours for a summary table (name with « summary / résumé »), rounds otherwise;
  « Aucune » = no roll, no state.
- The investigator gets CoC7's own state through `actor.conditionsSet(["tempoInsane"], {realTime, duration})`: the
  status effect on the sheet and the token, `duration.rounds = N` in real time, N hours in summary.
- In combat Foundry counts the rounds down. Out of combat the rounds pass only if a round has a length in world time
  (Calendaria sets `CONFIG.time.roundTime` to 6 s; core's default is 0, then the state stays). The « Pertes du jour »
  head shows the investigator in a bout, the rounds left and a **« Fin de crise »** button that lifts the state.
- When the duration runs out, Foundry only marks the effect expired: the active Keeper's client then lifts the state.
- Bench: `das-cthulhu.crise-duree` (bench 3, real player client).
