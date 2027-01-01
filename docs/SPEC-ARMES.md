# Spec — Attaquer depuis le HUD (2026-12-26)

> Statut : **décidée par le MJ le 2026-12-26**.
> Vérification : banc de test, `coc7/scenarios/das-cthulhu-arme-sans-competence.mjs` (§1), `das-cthulhu-mains.mjs` (§2, §3),
> `das-cthulhu-reaction.mjs` (§4) et `das-cthulhu-visee.mjs` (§5).

## 1. Une arme sans compétence

Une arme importée ou copiée peut avoir perdu le lien vers la compétence du personnage : identifiant vide, ou celui d'une
compétence qui n'est plus sur la fiche. La fiche du système (9.2) la signale et n'attaque pas avec elle : un clic sur son nom
ouvre la fiche de l'arme. Mais lancée d'ailleurs (HUD, clic droit sur un pion, lien, macro), la carte s'ouvre quand même :

- arme à feu : le jet s'arrête sur une erreur dans la console, rien ne se passe à l'écran ;
- arme de contact : la carte n'a aucun bouton pour attaquer.

Règles :

- **A1** — Attaquer avec une arme sans compétence utilisable affiche un avertissement qui nomme l'arme et dit quoi faire.
  Aucune carte ne s'ouvre, aucun réticule, aucune cible n'est prise.
- **A2** — D'où que parte l'attaque : le HUD, le clic droit sur un pion, un lien ou une macro. Un seul avertissement par
  attaque. La fiche du système garde son comportement.
- **A3** — La compétence alternative suffit là où le système sait s'en servir : au contact, en rafale et en automatique. Une
  arme à feu qui ne tire qu'au coup par coup a besoin de la principale.
- **A4** — Rien n'est corrigé tout seul : le module n'écrit pas dans l'arme et ne devine pas la compétence. Seule exception,
  les mains nues (M3).
- **A5** — Une arme en ordre garde exactement le comportement du système.

## 2. Les mains nues

- **M1** — « Attaquer à mains nues » est toujours dans le menu d'une main, à gauche comme à droite, quoi qu'elle tienne :
  arme, lampe, objet, ou rien. Si la main tient déjà les poings, « Attaquer » suffit.
- **M2** — Qui en a : tout investigateur et tout PNJ ; une créature, seulement si sa fiche a cette attaque.
- **M3** — Le coup de poing marche toujours : absent de la fiche, il y est ajouté ; sans compétence, il est rattaché à celle
  de corps à corps du personnage. C'est toujours la sienne, il n'y a rien à deviner. Vaut aussi au clic droit sur un pion.

## 3. Attaquer sans cible

- **C1** — Réticule ouvert, un clic maintenu (§5) sur la carte là où il n'y a aucun pion lance l'attaque sans cible : la carte du système
  s'ouvre tout de suite, sans sa question « Continuer sans cible ? », et plus personne n'est ciblé.
- **C2** — Le réticule le dit, tant qu'aucune cible n'est prise.
- **C3** — Une fois une première balle placée sur une cible, un clic à côté est ignoré : une main qui glisse ne doit pas
  perdre les balles déjà comptées.
- **C4** — Un clic sur son propre pion reste ignoré.

## 4. Répondre à une attaque

Quand une carte de mêlée du système attend la réponse du personnage, quatre boutons ronds apparaissent au-dessus de son
portrait. Leurs pictogrammes modernes laissent la place à des dessins.

- **R1** — Les quatre dessins sont de la même famille que les états (E6 de `SPEC-SYSTEM-UI.md`) : à plat, une seule couleur,
  taillés comme une gravure sur bois. Seul le dessin est gravé ; le bouton garde son cercle net.

  | Réponse | Fichier (`art/icons/reactions/`) | Image |
  |---|---|---|
  | Esquive | `dodge` | femme en robe et chapeau cloche (1920), qui se baisse sous le coup (choix du MJ, 2026-12-26) |
  | Rendre les coups | `fight-back` | poing serré, de face, éclats d'impact |
  | Manœuvre | `maneuver` | une main saisit un poignet |
  | Aucune réponse | `no-response` | silhouette tête basse, bras ballants |

- **R2** — Le dessin prend la couleur du bouton : os d'ordinaire, celle du choix fait quand une réponse est choisie.
- **R3** — Il se reconnaît à **24 pixels**, et l'infobulle garde le nom de la réponse.
- **R4** — La fenêtre qui demande au défenseur sa réponse à une manœuvre porte les mêmes dessins (esquive, rendre les coups).

## 5. Valider l'attaque : le clic maintenu

> Demandé par le MJ, essayé et gardé le 2026-12-26.

- **V1** — Réticule ouvert, garder le bouton gauche appuyé sur un pion remplit un cercle autour du réticule. Plein, l'attaque
  part : arme à feu, arme de contact ou mains nues. Sur la carte vide, elle part sans cible (C1).
- **V2** — Un clic bref ne fait jamais partir l'attaque. Sur un pion, il le prend pour cible ; avec une arme qui tire plusieurs
  fois, chaque clic bref ajoute une balle. Sur la carte vide, il ne fait rien.
- **V3** — Le tir part avec les balles déjà placées sur ce pion, ou une seule s'il n'y en a pas : maintenir n'en ajoute pas.
- **V4** — Relâcher avant la fin, ou quitter le pion, vide le cercle : rien ne part, et les balles placées restent. Dès que le
  cercle a commencé à se remplir, relâcher n'ajoute pas de balle non plus.
- **V5** — Le cercle commence après 0,2 s, pour ne pas clignoter à chaque clic, et se remplit en 0,6 s.
- **V6** — Entrée valide toujours, dès qu'une cible est prise. Échap annule tout de suite, même pendant le remplissage.
- **V7** — Un clic droit bref, n'importe où sur la carte, retire une balle. À la dernière, la cible est relâchée et le réticule
  reste ouvert. Sans balle ni cible, il ne fait rien.
- **V8** — Le clic droit maintenu remplit le même cercle, à la même vitesse ; plein, l'attaque est annulée : le réticule se
  ferme et la cible est relâchée. Relâché avant la fin, rien n'est annulé et aucune balle n'est retirée. Ce cercle garde la
  couleur os et tourne à l'envers, pour ne pas le confondre avec celui du tir.
- **V9** — Appuyer sur l'autre bouton pendant un remplissage vide le cercle, sans rien tirer, retirer ni annuler.

## 6. Le chargeur vide

Demande du MJ (2027-01-01).

- **W1** — Une arme à feu **sans une balle** est **barrée** en rouge, de bord en bord de son cercle, et son image pâlit. L'infobulle le dit et
  rappelle le clic droit pour recharger.
- **W2** — La barre part dès qu'une balle est chargée, et revient à la dernière tirée. Elle se cumule avec l'aspect d'une arme non sortie.
- **W3** — Jamais de barre pour une arme de contact, une arme sans chargeur, ni quand le système ignore les munitions.
- **W4** — Rien d'autre ne change : les clics font la même chose, le système garde ses refus.
