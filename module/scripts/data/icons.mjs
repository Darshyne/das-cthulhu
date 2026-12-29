// Period pictures in place of the system's stock icons. The item keeps its own picture in its data: only what is shown
// changes, and only while the item still wears a stock icon. Handguns, long guns, then melee weapons.
// The first half has no Foundry global (tools/build-icons.mjs and the node checks read it).
import { MODULE_ID } from "../constants.mjs";
import { weaponKind } from "../fx/weapon-kind.mjs";
import { isFists } from "./fists.mjs";
import { lightOf } from "./lights.mjs";
import { ICON_FILES } from "./icon-files.mjs";

export const ICON_FOLDER = `modules/${MODULE_ID}/assets/icons`;

/** Every handgun picture the module knows how to use: file name (without extension) and what it shows. */
export const HANDGUN_ICONS = {
  "derringer": ".25 Derringer, one or two barrels",
  "auto-22": ".22 short automatic, a small pocket pistol",
  "auto-25": ".25 (6.35 mm) vest pocket automatic",
  "cz-duo": "CZ Duo, the Czech 6.35 mm vest pocket pistol: nickel-plated, pearl grips",
  "auto-32": ".32 or 7.65 mm automatic",
  "auto-38": ".38 automatic",
  "auto-45": ".45 automatic",
  "auto-9mm": "9 mm automatic (Steyr M1912)",
  "luger-p08": "Luger P08",
  "mauser-c96": "Mauser C96",
  "walther-ppk": "Walther PPK",
  "walther-p38": "Walther P38",
  "revolver-32": ".32 or 7.65 mm revolver",
  "revolver-38": ".38 or 9 mm revolver",
  "revolver-41": ".41 revolver",
  "revolver-45": ".45 revolver",
  "revolver-357": ".357 Magnum revolver",
  "revolver-44": ".44 revolver (S&W Triple Lock)",
  "flintlock": "flintlock pistol"
};

/** Every long gun picture, same rules. */
export const LONGGUN_ICONS = {
  "lever-action": "lever-action carbine (Winchester 1894)",
  "bolt-action": "bolt-action rifle",
  "double-barrel": "double-barrelled shotgun",
  "pump-shotgun": "pump-action shotgun",
  "thompson": "Thompson submachine gun",
  "musket": "flintlock musket",
  "martini-henry": "Martini-Henry rifle",
  "elephant-gun": "elephant gun, double rifle",
  "rifle-22": "light .22 rifle",
  "single-barrel": "single-barrelled shotgun, broken open",
  "sawn-off": "sawn-off double-barrelled shotgun",
  "auto-shotgun": "semi-automatic shotgun (Browning Auto-5)",
  "bergmann": "Bergmann MP18/MP28 submachine gun",
  "garand": "M1 Garand rifle",
  "m1-carbine": "M1 carbine",
  "mp40": "MP38/MP40 submachine gun",
  "sten": "Sten submachine gun"
};

/**
 * A long gun whole is a thin line in a small icon: its icon shows the middle of the picture only.
 * `zoom`: side of the square kept, as a share of the whole gun's; `at`: its centre, as shares of the gun's box.
 */
export const LONGGUN_CROPS = Object.fromEntries(Object.keys(LONGGUN_ICONS).map(key => [key, { zoom: 0.5, at: [0.5, 0.5] }]));
// Where the telling part is off the middle: the pump's forend, the Thompson's drum.
LONGGUN_CROPS["pump-shotgun"].at = [0.45, 0.45];
LONGGUN_CROPS["thompson"].at = [0.42, 0.47];
LONGGUN_CROPS["musket"].at = [0.4, 0.54];
LONGGUN_CROPS["martini-henry"].at = [0.53, 0.48];
LONGGUN_CROPS["elephant-gun"].at = [0.47, 0.46];
LONGGUN_CROPS["rifle-22"].at = [0.47, 0.47];
LONGGUN_CROPS["auto-shotgun"].at = [0.53, 0.47];
LONGGUN_CROPS["garand"].at = [0.53, 0.46];
// Short enough to be shown nearly whole, or whole.
LONGGUN_CROPS["bergmann"] = { zoom: 0.7, at: [0.37, 0.45] };
LONGGUN_CROPS["air-rifle"] = { zoom: 0.6, at: [0.5, 0.5] };
LONGGUN_CROPS["mp40"] = { zoom: 0.72, at: [0.36, 0.4] };
LONGGUN_CROPS["sten"] = { zoom: 0.75, at: [0.4, 0.42] };
LONGGUN_CROPS["bren"] = { zoom: 0.7, at: [0.42, 0.4] };
LONGGUN_CROPS["mg42"] = { zoom: 0.68, at: [0.38, 0.4] };
LONGGUN_CROPS["single-barrel"] = { zoom: 0.68, at: [0.52, 0.42] };
delete LONGGUN_CROPS["sawn-off"];

/** Every melee weapon picture, after the weapon list of the system. */
export const MELEE_ICONS = {
  "knife-small": "switchblade",
  "straight-razor": "barber's straight razor",
  "knife-medium": "kitchen or hunting knife, dagger",
  "knife-large": "machete",
  "hatchet": "hatchet",
  "wood-axe": "wood or fire axe",
  "blackjack": "leather blackjack",
  "club-small": "nightstick",
  "club-large": "baseball bat, poker, crowbar",
  "brass-knuckles": "brass knuckles",
  "sword-light": "sword cane, foil",
  "sword-heavy": "cavalry sabre",
  "whip": "bullwhip",
  "riding-crop": "riding crop",
  "bayonet": "sword bayonet",
  "fist": "bare hands: punch, brawl"
};

/** The long ones are framed on their telling end (business end upper left, grip lower right). */
export const MELEE_CROPS = {
  "wood-axe": { zoom: 0.6, at: [0.32, 0.32] },
  "riding-crop": { zoom: 0.6, at: [0.3, 0.3] },
  "sword-light": { zoom: 0.55, at: [0.7, 0.7] },
  "sword-heavy": { zoom: 0.55, at: [0.7, 0.7] }
};

/** Light sources, named after the presets of lights.mjs. */
export const LIGHT_ICONS = {
  "flashlight": "electric torch",
  "lantern": "kerosene storm lantern",
  "lamp": "oil table lamp",
  "candle": "candle in its holder",
  "match": "matchbox",
  "torch": "flaming torch",
  "dark-lantern": "shuttered bull's-eye lantern",
  "miner-lamp": "carbide miner's lamp"
};

/** The picture of a light source, or none. A lighter is lit like a match but is not one. */
export function lightKeys(item) {
  const id = lightOf(item)?.id;
  if ( !(id in LIGHT_ICONS) || ((id === "match") && /briquet|lighter/.test(plain(item.name)))
    || ((id === "candle") && /rituel|ritual|noire|black/.test(plain(item.name))) ) return [];
  // Some lamps have a picture of their own; the light they give stays that of their preset.
  if ( (id === "lantern") || (id === "lamp") ) {
    const name = plain(item.name);
    if ( /sourde|bull.?s.?eye|dark lantern|shutter/.test(name) ) return ["dark-lantern", id];
    if ( /mineur|\bminer|carbure|carbide/.test(name) ) return ["miner-lamp", id];
    if ( /lampe a huile|oil lamp/.test(name) ) return ["lamp"];
  }
  return [id];
}

/** Thrown and odd weapons, and machine guns. */
export const OTHER_ICONS = {
  "bow": "hunting bow",
  "crossbow": "crossbow",
  "spear": "spear, held or thrown",
  "rock": "stone to throw",
  "garrote": "garrote",
  "shuriken": "throwing star",
  "nunchaku": "nunchaku",
  "torch": "burning torch",
  "lewis-gun": "Lewis light machine gun",
  "vickers": "Vickers heavy machine gun",
  "bren": "Bren light machine gun",
  "mg42": "MG42 machine gun",
  "gatling": "Gatling gun on its carriage",
  "mortar": "light infantry mortar",
  "field-gun": "75 mm field gun",
  "flare-gun": "brass signal pistol",
  "air-rifle": "Victorian air rifle with a pressure sphere (Colonel Moran's)",
  "boomerang": "war boomerang",
  "bar": "Browning automatic rifle M1918",
  "ritual-dagger": "sacrificial dagger",
  "dynamite": "sticks of dynamite",
  "molotov": "petrol bomb",
  "grenade": "hand grenade",
  "fuel-can": "can of petrol"
};

/** Investigation gear and documents. */
export const GEAR_ICONS = {
  "book": "ordinary book",
  "tome": "occult tome",
  // The famous books of the Mythos; the others are the tome above.
  "necronomicon": "Necronomicon",
  "al-azif": "Al Azif",
  "king-in-yellow": "The King in Yellow",
  "rlyeh-text": "R'lyeh Text",
  "book-of-eibon": "Book of Eibon, Liber Ivonis, Livre d'Ivon",
  "de-vermiis": "De Vermiis Mysteriis",
  "nameless-cults": "Unaussprechlichen Kulten, Nameless Cults",
  "cultes-des-goules": "Cultes des Goules",
  "pnakotic-manuscripts": "Pnakotic Manuscripts",
  "stone-tablets": "Eltdown Shards, G'harne Fragments, Zanthu Tablets",
  "sea-tome": "Cthaat Aquadingen, Ponape Scripture, Book of Dagon",
  "revelations-of-glaaki": "Revelations of Gla'aki",
  "azathoth-poems": "Azathoth and Others",
  "people-of-the-monolith": "People of the Monolith",
  "book-of-dzyan": "Book of Dzyan",
  "celaeno-fragments": "Celaeno Fragments",
  "cthulhu-notes": "Cthulhu in the Necronomicon",
  "clithanus": "Confessions of the Mad Monk Clithanus",
  "opera-score": "Massa di Requiem per Shuggay",
  "monstres-kynde": "Monstres and their Kynde",
  "books-of-hsan": "Seven Cryptical Books of Hsan",
  "sussex-manuscript": "Sussex Manuscript",
  "thaumaturgical-prodigies": "Thaumaturgical Prodigies in the New-England Canaan",
  "true-magick": "True Magick",
  // Occult books and papers of our own world.
  "key-of-solomon": "Key of Solomon",
  "witch-hammer": "Malleus Maleficarum",
  "theosophy": "Isis Unveiled, The Secret Doctrine",
  "alchemy-book": "books of alchemy, Edward Kelly",
  "ceremonial-magic": "The Magus, Abra-Melin, History of Magic",
  "black-book": "Schwarzes Buch von Costernulus",
  "folklore-study": "The Golden Bough, The Witch-Cult in Western Europe",
  "forest-tales": "Tales of the Old Forest",
  "cipher-diary": "diary of Wilbur Whateley",
  "sermons": "sermon",
  "research-papers": "geological report, papers of a scholar",
  "dream-book": "Catechisms of Sorrow",
  "journal": "notebook, diary",
  "letter": "letter, telegram, documents",
  "newspaper": "newspaper, clipping",
  "map": "folded map",
  "first-aid": "doctor's bag, first aid",
  "keys": "bunch of keys",
  "camera": "folding camera",
  "lockpicks": "lock picks",
  "rope": "coil of rope",
  "crowbar": "crowbar",
  "magnifier": "magnifying glass",
  "binoculars": "binoculars",
  "watch": "pocket watch",
  "handcuffs": "handcuffs",
  "bandages": "bandages",
  "syringe": "syringe, morphine",
  "stethoscope": "stethoscope",
  "surgical-kit": "surgical instruments, scalpel",
  "pills": "medicine, pills",
  "vial": "chloroform, ether, laudanum",
  "thermometer": "medical thermometer",
  "crutch": "crutch",
  // The explosives again: on a sheet they are often plain objects.
  "dynamite": "sticks of dynamite",
  "molotov": "petrol bomb",
  "grenade": "hand grenade",
  "fuel-can": "can of petrol",
  // Ammunition.
  "pistol-ammo": "handgun cartridges",
  "rifle-ammo": "rifle cartridges",
  "shotgun-shells": "shotgun shells",
  "magazine": "box magazine, clip",
  "drum-magazine": "Thompson drum magazine",
  "pocket-magazine": "slim magazine of a pocket pistol",
  "luger-magazine": "Luger P08 magazine",
  "pistol-clip": "Mauser C96 stripper clip",
  "rifle-clip": "rifle stripper clip",
  "thompson-magazine": "Thompson box magazine",
  "bergmann-magazine": "Bergmann MP18/MP28 stick magazine",
  "snail-drum": "snail drum, for the Bergmann and the Luger",
  "bar-magazine": "Browning automatic rifle magazine",
  "lewis-pan": "Lewis gun pan magazine",
  "ammo-belt": "machine gun belt",
  "arrows": "arrows, bolts",
  // Everyday things.
  "cigarettes": "cigarette case",
  "flask": "hip flask, liquor",
  "food": "food, rations",
  "wallet": "wallet, banknotes",
  "jewel": "jewellery",
  "toolkit": "tool kit",
  // Occult things.
  "idol": "stone idol",
  "amulet": "amulet, talisman",
  "ritual-candles": "black ritual candles",
  "ritual-dagger": "sacrificial dagger",
  "scroll": "scroll, parchment",
  "strange-vial": "strange vial",
  // The 1920s equipment list: camping, toilet, tools, investigators' sundries, medicine, luggage.
  "outboard-motor": "outboard motor",
  "metal-rowboat": "rowing boat",
  "canoe": "canvas and wood canoe",
  "bear-trap": "bear trap",
  "spring-trap": "spring trap",
  "cage-trap": "cage trap",
  "fishing-tackle": "rod and fishing tackle",
  "car-tent": "tent for a car",
  "small-tent": "small tent",
  "wall-tent": "large wall tent",
  "tent-pegs": "tent pegs",
  "tarpaulin": "tarpaulin",
  "waterproof-blanket": "waterproof blanket",
  "camp-cot": "camp bed",
  "camp-stove": "camp stove",
  "cooking-kit": "mess tins and pans",
  "folding-bathtub": "folding bathtub",
  "canvas-backpack": "canvas backpack",
  "water-bag": "water bag",
  "insulated-canteen": "insulated field container",
  "thermos": "vacuum flask",
  "canteen": "canteen",
  "carbide-can": "can of carbide",
  "signal-flare": "hand flare",
  "penlight": "penlight",
  "searchlight": "battery searchlight",
  "batteries": "dry cells",
  "telescope": "spyglass",
  "compass": "compass",
  "pedometer": "pedometer",
  "twine": "ball of twine",
  "hair-dye": "hair dye",
  "hair-net": "hair net",
  "hair-comb": "hair comb",
  "curling-iron": "curling iron",
  "makeup-kit": "make-up",
  "mouthwash": "mouthwash",
  "soap-bars": "bars of soap",
  "ladies-toilet-set": "lady's toilet set",
  "mens-toilet-set": "shaving and toilet set",
  "talcum-powder": "talcum powder",
  "toothpaste": "toothpaste",
  "coconut-shampoo": "coconut shampoo",
  "metal-pulley": "pulley",
  "bench-grinder": "hand grinder",
  "hand-drill": "hand drill",
  "hand-saw": "hand saw",
  "shovel": "shovel",
  "padlock": "padlock",
  "blowtorch": "blowtorch",
  "electrician-gloves": "rubber gloves",
  "lineman-belt": "lineman's belt",
  "light-chain": "length of chain",
  "watchmaker-loupe": "watchmaker's loupe",
  "watchmaker-tools": "watchmaker's tools",
  "globe": "terrestrial globe",
  "bible": "Bible",
  "encyclopedia": "encyclopedia",
  "glass-bookcase": "glass-fronted bookcase",
  "writing-box": "folding writing box",
  "writing-tablet": "writing paper",
  "notepad": "notepad",
  "fountain-pen": "fountain pen",
  "mechanical-pencil": "mechanical pencil",
  "portable-typewriter": "portable typewriter",
  "desk-typewriter": "desk typewriter",
  "dictaphone": "dictaphone",
  "wire-recorder": "wire recorder",
  "pocket-microscope": "pocket microscope",
  "desk-microscope": "microscope",
  "water-pipe": "water pipe",
  "police-whistle": "police whistle",
  "briefcase": "briefcase",
  "safe": "safe",
  "umbrella": "umbrella",
  "fire-extinguisher": "fire extinguisher",
  "sponge-respirator": "respirator",
  "diving-suit": "diving suit",
  "straitjacket": "straitjacket",
  "baby-carriage": "baby carriage",
  "laxative": "laxative",
  "stomach-remedy": "stomach remedy",
  "rubbing-alcohol": "rubbing alcohol",
  "epsom-salts": "Epsom salts",
  "forceps": "forceps",
  "ankle-supports": "ankle supports",
  "bedpan": "bedpan",
  "wheelchair": "wheelchair",
  "throat-atomizer": "throat atomizer",
  "wardrobe-trunk": "wardrobe trunk",
  "steamer-trunk": "steamer trunk",
  "travel-bag": "travelling bag",
  "patent-leather-case": "patent leather case",
  "suitcase": "suitcase",
  // Communications, games, music, outings.
  "telephone": "candlestick telephone",
  "radio": "radio set with its horn",
  "telegraph": "telegraph key and sounder",
  "phonograph": "horn gramophone",
  "record": "shellac record in its sleeve",
  "talking-board": "spirit board and planchette",
  "playing-cards": "deck of playing cards",
  "chess-set": "chess set",
  "violin": "violin and bow",
  "camera-film": "roll of camera film",
  "postcard": "picture postcards",
  "ticket": "tickets: train, ship, tram, show",
  "guitar": "parlour guitar",
  "saxophone": "saxophone",
  "boxing-gloves": "boxing gloves",
  "bicycle": "bicycle",
  "spare-wheel": "spare wheel of a car",
  "artillery-shells": "field gun shell and mortar bomb",
  // Eating and drinking.
  "beer": "mug of beer",
  "cocktail": "cocktail and shaker",
  "gin": "bootleg gin",
  "wine": "bottle and glass of wine",
  "meal": "hot meal on a plate",
  "groceries": "basket of groceries",
  // The house, the car, sports.
  "desk": "oak desk",
  "rocking-chair": "rocking chair",
  "persian-rug": "Persian rug",
  "sofa": "parlour sofa",
  "refrigerator": "refrigerator",
  "vacuum-cleaner": "vacuum cleaner",
  "electric-fan": "electric fan",
  "golf-bag": "golf bag and clubs",
  "baseball-glove": "baseball glove and ball",
  "tennis-racket": "tennis racket and ball",
  "car-tools": "car jack, tyre pump and patches",
  "banjo": "banjo"
};

/** Clothes, after the fashion pages of the 1920s equipment list. */
export const CLOTHES_ICONS = {
  "velvet-coat": "velvet coat with a fur collar",
  "fur-coat": "black fox fur coat",
  "raincoat": "raincoat",
  "pumps": "plain pumps",
  "high-heels": "high-heeled shoes",
  "mules": "leather mules",
  "slip": "embroidered slip",
  "pleated-skirt": "pleated silk skirt",
  "wool-skirt": "wool or linen skirt",
  "khaki-skirt": "khaki canvas skirt",
  "swimsuit": "bathing suit",
  "bathing-cap": "bathing cap",
  "bathing-shoes": "canvas bathing shoes",
  "cloche-hat": "velvet cloche hat",
  "turban": "satin turban",
  "handbag": "silk handbag",
  "wool-sweater": "worsted sweater",
  "gingham-dress": "gingham dress",
  "couture-gown": "haute couture gown",
  "french-dress": "straight French day dress",
  "taffeta-dress": "taffeta dress",
  "crepe-dress": "silk crepe dress",
  "bloomers": "silk bloomers",
  "satin-robe": "satin dressing gown",
  "nightgown": "cotton nightgown",
  "stockings": "silk stockings",
  "corset": "corset",
  "ladies-boots": "ladies' boots",
  "gaiters": "khaki gaiters",
  "tweed-jacket": "tweed jacket",
  "blouse": "cotton blouse",
  // Men's.
  "dog-fur-coat": "dog fur overcoat",
  "sealskin-cap": "sealskin cap",
  "football-helmet": "leather football helmet",
  "football-boots": "football boots",
  "hiking-boots": "hiking boots",
  "work-shoes": "leather work shoes",
  "oxford-shoes": "Oxford shoes",
  "chesterfield-coat": "Chesterfield overcoat",
  "winter-overcoat": "man's heavy overcoat",
  "cashmere-suit": "cashmere suit",
  "worsted-suit": "worsted suit",
  "mohair-jacket": "mohair jacket",
  "corduroy-jacket": "corduroy jacket",
  "work-overalls": "work overalls",
  "percale-shirt": "percale dress shirt",
  "poplin-shirt": "poplin shirt",
  "sport-sweater": "sports sweater",
  "mens-cardigan": "cardigan",
  "union-suit": "union suit",
  "long-drawers": "long drawers",
  "sock-garters": "sock garters",
  "flannel-socks": "flannel socks",
  "fedora": "felt fedora",
  "straw-boater": "straw boater",
  "golf-cap": "wool flat cap",
  "bow-tie": "bow tie",
  "lavalliere": "silk lavalliere",
  "silk-tie": "silk necktie",
  "cufflinks": "cufflinks",
  "suspenders": "suspenders",
  "leather-belt": "leather belt"
};

const plain = text => String(text ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const named = (list, text) => list.find(([, test]) => test.test(text))?.[0] ?? null;

// Names that hold "pistol" or "automatic" and are no handgun.
const NOT_HANDGUN = /fusil|rifle|carabine|carbine|shotgun|mitraill|machine ?gun|sub-?machine|signal|fusee|flare|eclair|lightning|electri|taser|harpon|harpoon|a plomb|\bair\b|\bfal\b/;
const HANDGUN_SKILL = /firearms-handgun|armes? de poing|hand ?guns?|pistol/;
// In this order: a "Colt revolver" is a revolver, a "Colt" alone an automatic.
const FAMILIES = [
  ["derringer", /derringer/],
  ["duo", /\b(cz|z|dusek)[ -]?duo\b|\bduo[ -]?cz\b/],
  ["luger", /luger|parabellum|\bp-?08\b/],
  ["ppk", /\bppk?\b/],
  ["p38", /\bp[ -]?38\b/],
  ["mauser", /mauser|\bc-?96\b/],
  ["flintlock", /silex|flintlock/],
  ["revolver", /revolver|webley|nagant|magnum/],
  ["auto", /automati|\bauto\b|pistol|\bcolt\b|browning|glock|beretta|walther|\bm?1911\b/]
];
const CALIBRES = [
  ["357", /\b357\b/], ["22", /\b22\b/], ["25", /\b25\b|\b6[.,-]35\b/], ["32", /\b32\b|\b7[.,-]65/],
  ["38", /\b38\b|\b380\b/], ["9mm", /\b9 ?mm\b/], ["41", /\b41\b/], ["44", /\b44\b/], ["45", /\b45\b|\b455\b|\b11[.,-]43\b/]
];
/** What a family shows when the exact model has no picture yet. */
const FALLBACKS = {
  derringer: ["derringer", "auto-22", "auto-25"],
  duo: ["cz-duo", "auto-25", "auto-22", "auto-32"],
  luger: ["luger-p08", "auto-32", "auto-45"],
  mauser: ["mauser-c96", "auto-32", "auto-45"],
  ppk: ["walther-ppk", "auto-32", "auto-22"],
  p38: ["walther-p38", "auto-9mm", "auto-38"],
  flintlock: ["flintlock"],
  revolver: ["revolver-38", "revolver-45", "revolver-32", "revolver-41"],
  auto: ["auto-45", "auto-32", "auto-38", "auto-22", "auto-25"]
};
const EXACT = {
  revolver: { "9mm": "revolver-38" },
  auto: { "9mm": "auto-9mm" }
};

/**
 * The pictures that suit a handgun, best first; none when the weapon is not one.
 * @param {string} name     The weapon's name, in French or English.
 * @param {string} [id]     Its CoC ID ("i.weapon.45-automatic").
 * @param {string} [skill]  What is known of its skill: a CoC ID or a name; empty when unknown.
 * @returns {string[]}
 */
export function handgunKeys(name, id = "", skill = "") {
  const text = `${plain(name)} ${plain(id)}`;
  const hint = plain(skill);
  if ( NOT_HANDGUN.test(text) ) return [];
  if ( hint && !HANDGUN_SKILL.test(hint) ) return [];
  const family = named(FAMILIES, text) ?? (hint ? "auto" : null);
  if ( !family ) return [];
  const calibre = named(CALIBRES, text);
  const keys = [];
  if ( calibre && ["revolver", "auto"].includes(family) ) {
    keys.push(EXACT[family][calibre] ?? `${family}-${calibre}`);
    if ( calibre === "9mm" ) keys.push(`${family}-38`);
    if ( calibre === "357" ) keys.push("revolver-38");
    if ( calibre === "44" ) keys.push("revolver-45");
  }
  return [...new Set([...keys, ...FALLBACKS[family]])];
}

// Long guns: the kind comes from the rules of the shots (skill, then name), the picture from the name.
const MODERN = /\bak-?(47|74)\b|\bm-?16\b|\bm4a?1?\b|\bar-?15\b|\bsks\b|galil|\baug\b|assault|assaut|\buzi\b|\bmp ?5\b|ingram|\bmac-?1[01]\b|skorpion/;
const PUMP = /pompe|pump/;
const DOUBLE = /elephant|\b2b\b|deux coups|double|juxtapos/;
const LEVER = /levier|lever|winchester|marlin/;
// Long guns with a picture of their own, by kind; the rest take their family's.
const OWN_LONG = {
  smg: [
    ["bergmann", /bergmann|\bmp ?-?(18|28)\b/],
    ["mp40", /\bmp ?-?(38|40)\b|schmeisser/],
    ["sten", /\bsten\b/]
  ],
  shotgun: [
    ["sawn-off", /\bscies?\b|sawed|sawn/],
    ["single-barrel", /\b(1|un|one) (canon|coup|barrel)\b|\b1[bc]\b|single/],
    ["auto-shotgun", /semi-?auto|\bauto-?5\b/]
  ],
  rifle: [
    ["m1-carbine", /(carbine|carabine).*\bm1\b|\bm1\b.*(carbine|carabine)/],
    ["garand", /garand|^(?!.*(carbine|carabine)).*\bm1\b/],
    ["musket", /musket|mousquet|brown bess|\bsilex\b|flintlock|pennsylvani|kentucky|springfield \.?58/],
    ["martini-henry", /martini/],
    ["elephant-gun", /elephant/],
    ["rifle-22", /^(?!.*(levier|lever|winchester|marlin)).*\b22\b/]
  ]
};
const LONG_FALLBACKS = {
  smg: ["thompson"],
  pump: ["pump-shotgun", "double-barrel"],
  double: ["double-barrel", "pump-shotgun"],
  lever: ["lever-action", "bolt-action"],
  bolt: ["bolt-action", "lever-action"]
};

/**
 * The pictures that suit a long gun, best first; none when the weapon is not one.
 * @param {string} name              The weapon's name, in French or English.
 * @param {string} [id]              Its CoC ID.
 * @param {object|null} [skill]      Its main skill, as far as known: `{ name, flags }`.
 * @param {object} [properties]      The weapon's properties (shotgun, burn…).
 * @returns {string[]}
 */
export function longGunKeys(name, id = "", skill = null, properties = {}) {
  const text = `${plain(name)} ${plain(id)}`;
  if ( MODERN.test(text) ) return [];
  const kind = weaponKind({ name, system: { properties, skillMain: skill } });
  let family = null;
  if ( kind === "smg" ) family = "smg";
  else if ( kind === "shotgun" ) family = PUMP.test(text) ? "pump" : "double";
  else if ( kind === "rifle" ) family = DOUBLE.test(text) ? "double" : (LEVER.test(text) ? "lever" : "bolt");
  if ( !family ) return [];
  const own = named(OWN_LONG[kind] ?? [], text);
  return own ? [own, ...LONG_FALLBACKS[family]] : LONG_FALLBACKS[family];
}

// Melee weapons, by name, the first that matches: "sword cane" before "sword", "small club" before "club".
const NOT_MELEE = /taser|electri|tentac|neuro|enchant/;
const GUN_SKILL = /firearm|armes? a feu|a distance|hand ?gun|rifle|shotgun|fusil|submachine|mitraill/;
const MELEE = [
  ["bayonet", /bayonet|baionnette/],
  ["riding-crop", /riding crop|cravache/],
  ["brass-knuckles", /brass knuckles|knuckle ?duster|poing americain/],
  ["blackjack", /black ?jack|\bcosh\b|life-?preserver|matraque de poche|casse-?tete/],
  ["club-small", /nightstick|small club|club, small|gourdin, petit|petit gourdin|matraque/],
  ["club-large", /\bclub\b|gourdin|cudgel|baseball|cricket|\bbatte\b|\bpoker\b|tisonnier|crowbar|pied[- ]de[- ]biche/],
  ["whip", /\b(bull)?whip\b|\bfouet\b/],
  ["hatchet", /hatchet|hachette|sickle|faucille|tomahawk/],
  ["wood-axe", /\baxe\b|\bhache\b/],
  ["knife-large", /machete|machette|bowie|large knife|knife, large|grand couteau|couteau, grand/],
  ["knife-small", /switch ?blade|cran d.arret|small knife|knife, small|petit couteau|couteau, petit|canif/],
  ["straight-razor", /razor|rasoir|coupe-?choux?/],
  ["knife-medium", /knife|couteau|dagger|\bdague\b|poignard|\bdirk\b|cleaver|hachoir/],
  ["sword-light", /sword cane|canne[- ](a )?epee|\bfoil\b|fleuret|rapier|sword, light|epee, legere/],
  ["sword-heavy", /sword|\bepee\b|sab(re|er)\b|katana/]
];

/** The pictures that suit a melee weapon: its own, or none. Same parameters as handgunKeys. */
export function meleeKeys(name, id = "", skill = "") {
  const text = `${plain(name)} ${plain(id)}`;
  if ( NOT_MELEE.test(text) || GUN_SKILL.test(plain(skill)) ) return [];
  const key = named(MELEE, text);
  return key ? [key] : [];
}

// Explosives, shared by weapons and objects.
const EXPLOSIVES = [
  ["molotov", /molotov/],
  ["dynamite", /dynamite|\btnt\b/],
  ["grenade", /(?<!lance-)\bgrenades?\b(?! launcher)/],
  ["fuel-can", /jerry ?can|(gas|gasoline|petrol|fuel) can|bidon d.essence|^essence$/]
];

const RITUAL_DAGGER = ["ritual-dagger", /(ritual|sacrificial) (dagger|knife)|(dague|couteau|poignard) (rituel(le)?|sacrificiel(le)?|ceremoniel(le)?)|athame/];

// By name alone: their skills ("ranged combat", "throw") say nothing of the picture.
const OTHER = [
  ...EXPLOSIVES,
  RITUAL_DAGGER,
  ["gatling", /gatling/],
  ["mortar", /\bmortiers?\b|\bmortars?\b/],
  ["field-gun", /field gun|howitzer|obusier|\bcanon de (campagne|75)\b/],
  ["flare-gun", /flare (gun|pistol)|signal pistol|very pistol|pistolet (de signalisation|lance-?fusees?)|lance-?fusees?/],
  ["air-rifle", /^(?!.*(plomb|pellet|\bbb\b)).*(air comprime|\bair[- ](rifle|gun)\b)/],
  ["boomerang", /boomerang/],
  ["lewis-gun", /\blewis\b/],
  ["bren", /\bbren\b/],
  ["mg42", /\bmg ?-?(34|42)\b/],
  ["vickers", /vickers/],
  ["bar", /browning auto(matic)? rifle|\bm1918\b|fusil[- ]mitrailleur/],
  ["vickers", /(?<!sub[- ]?)machine[- ]?guns?\b|mitrailleuse/],
  ["crossbow", /crossbow|arbalete/],
  ["bow", /\b(long)?bows?\b|\barc\b/],
  ["spear", /\bspear|javelot|javelin|\blance\b(?!-)/],
  ["rock", /\brocks?\b|(?<!lance-)\bpierre\b|caillou/],
  ["garrote", /garrott?e|\bgarrot\b/],
  ["shuriken", /shuriken/],
  ["nunchaku", /nunchak/],
  ["torch", /burning torch|torche enflammee|^torche\b|flambeau/]
];
const NOT_OTHER = /enchant|electri|lampe|electric/;

/** The picture of a thrown or odd weapon, or of a machine gun; none otherwise. */
export function otherKeys(name, id = "") {
  const text = plain(name);
  if ( NOT_OTHER.test(text) ) return [];
  const key = named(OTHER, text) ?? named(OTHER, plain(id));
  return key ? [key] : [];
}

// Magazines, clips and belts named after their weapon; the others take the plain magazine or drum.
const both = (a, b) => new RegExp(`(${a}).*(${b})|(${b}).*(${a})`);
const MAG = "\\bchargeurs?\\b|\\bmagazines?\\b|\\bmags?\\b|\\bclips?\\b";
const DRUM = "\\btambours?\\b|\\bdrums?\\b";
const BERGMANN = "bergmann|\\bmp ?-?(?:18|28)\\b";
const MAGAZINES = [
  ["snail-drum", /snail[- ](drum|mag)|(tambour|chargeur) escargot/],
  ["snail-drum", both(DRUM, `${BERGMANN}|\\bluger\\b`)],
  ["lewis-pan", both(`${MAG}|${DRUM}|\\bplateaux?\\b|\\bpans?\\b`, "\\blewis\\b")],
  ["drum-magazine", both(DRUM, "thompson")],
  ["ammo-belt", /bandes? (de|a) (cartouches|munitions|mitrailleuse)|(ammo|ammunition|machine[- ]?gun) belt/],
  ["ammo-belt", both("\\bbandes?\\b|\\bbelts?\\b", "vickers|mitrailleuse|machine[- ]?gun")],
  ["thompson-magazine", both(MAG, "thompson")],
  ["bergmann-magazine", both(MAG, BERGMANN)],
  ["bar-magazine", both(MAG, "\\bbar\\b|\\bm1918\\b|fusil[- ]mitrailleur|browning auto(?:matic)? rifle")],
  ["luger-magazine", both(MAG, "\\bluger\\b|\\bp-?08\\b")],
  ["pistol-clip", both(MAG, "\\bc-?96\\b|mauser(?!.*(?:98|fusil|rifle))")],
  ["rifle-clip", /lames?[- ]chargeurs?|stripper clip|en[- ]bloc clip/],
  ["rifle-clip", both("\\bchargeurs?\\b|\\bclips?\\b", "\\bfusil|carabine|\\brifle|enfield|springfield|mosin|garand|mauser")],
  ["pocket-magazine", both(MAG, "\\.(?:22|25|32)\\b|6[.,]35|7[.,]65|de poche|pocket")]
];

// The books of the Mythos and of the occult, by their English, French or original title. "Cthulhu in the Necronomicon"
// is not the Necronomicon.
const MYTHOS_BOOKS = [
  ["necronomicon", /^(the |le )?necronomicon\b/],
  ["al-azif", /^(the |l.)?(kitab )?al[- ]azif\b/],
  ["king-in-yellow", /^(the king in yellow|le roi en jaune)\b/],
  ["rlyeh-text", /^(the |le )?(r.?lyeh text|textes? de r.?lyeh)\b/],
  ["book-of-eibon", /(book|livre) (of|d.) ?eibon|^liber ivonis|^(le )?livre d.ivon\b/],
  ["de-vermiis", /de vermii?s mysteriis|(mysteries of the worm|mysteres du ver)/],
  ["nameless-cults", /unaussprechlichen kulten|nameless cults|cultes innom?mables/],
  ["cultes-des-goules", /cultes? des goules/],
  ["pnakotic-manuscripts", /pnakoti(c|ques?)/],
  ["stone-tablets", /eltdown|g.?harne fragments|fragments de g.?harne|zanthu/],
  ["sea-tome", /cthaat aquadingen|ponape|(book|livre) (of|de) dagon|savoir de l.abysse|secretum maris/],
  ["revelations-of-glaaki", /revelations (of|de) gla.?aki/],
  ["azathoth-poems", /azathoth (and others|et autres)/],
  ["people-of-the-monolith", /(people of the|peuple du) monolithe?\b/],
  ["book-of-dzyan", /(book|livre|stanzas|stances) (of|de) dzyan/],
  ["celaeno-fragments", /celaeno fragments|fragments de celaeno/],
  ["cthulhu-notes", /cthulhu (in the|dans le) necronomicon/],
  ["clithanus", /clithanus/],
  ["opera-score", /requiem per shuggay/],
  ["monstres-kynde", /monstres and their kynde|monstres et leurs semblables/],
  ["books-of-hsan", /(books|livres) (cryptiques )?(of|de) hsan/],
  ["sussex-manuscript", /sussex manuscript|manuscrit du sussex|cultus maleficarum/],
  ["thaumaturgical-prodigies", /thaumaturgical prodigies|prodiges thaumaturgiques/],
  ["true-magick", /^true magick|^(la )?magie veritable/],
  ["key-of-solomon", /clavicula salomonis|clavicules? de salomon|keys? of solomon/],
  ["witch-hammer", /malleus maleficarum|marteau des sorcieres|hammer of (the )?witches/],
  ["theosophy", /isis (devoilee|unveiled)|(doctrine secrete|secret doctrine)/],
  ["alchemy-book", /alchimistes a travers|ecrits alchimiques|alchemical writings|alchemists through/],
  ["ceremonial-magic", /abra-?melin|^(le |the )?magus\b|histoire de la magie|history of magic|thaumaturgie veritable/],
  ["black-book", /costernulus/],
  ["folklore-study", /rameau d.or\b|golden bough|culte des sorcieres|witch-cult|monographie eli davenport|davenport monograph/],
  ["forest-tales", /contes de la vieille foret|tales of the old forest/],
  ["cipher-diary", /wilbur whateley/],
  ["sermons", /^(les? |the )?sermons?\b/],
  ["research-papers", /articles de renforth|renforth papers|(rapport|etude) geologique|geological (report|survey)|societe americaine de psychologie/],
  ["dream-book", /catechismes du chagrin|catechisms of sorrow/]
];

// By name, the first that matches: a newspaper before a diary ("journal").
const GEAR = [
  ...MYTHOS_BOOKS,
  ...EXPLOSIVES,
  RITUAL_DAGGER,
  ["watchmaker-loupe", /(lorgnon|loupe) d.horloger|loupe de (joaillier|bijoutier)|(watchmaker|jewell?er).{0,3} (loupe|glass)/],
  ["watchmaker-tools", /horlogerie|watchmaker.{0,2} tools?/],
  ["ritual-candles", /(ritual|black) candles?|bougies? (rituelles?|noires?)/],
  ["idol", /\bidols?\b|\bidoles?\b|statuette|figurine/],
  ["amulet", /amulet|talisman|medaillon|elder sign|signe des anciens/],
  ["scroll", /\bscrolls?\b|parchemin|parchment/],
  ["strange-vial", /\bfioles?\b|\bpotions?\b|strange (vial|liquid)/],
  ...MAGAZINES,
  ["drum-magazine", /drum magazine|chargeur (camembert|tambour|a tambour)/],
  ["magazine", /\bchargeurs?\b|(pistol|rifle|spare|ammo) magazine|\bclips? of\b|stripper clip/],
  ["shotgun-shells", /shotgun (shells?|cartridges?|ammo)|cartouches? (de chasse|de fusil de chasse|calibre)|chevrotines?/],
  ["rifle-ammo", /rifle (rounds?|cartridges?|ammo)|cartouches? de (fusil|carabine)/],
  // A box named by its calibre and its count alone: "Cal. .30-06 « gouvernemental » (100)".
  ["rifle-ammo", /^(cal\.? ?)?\.(\d\d-\d\d|\d\d (special|« haute puissance »)).*\(\d{2,3}\)$|(balles?|bullets?|rounds?).*(perce-armure|armou?r[- ]piercing)|armou?r[- ]piercing (bullets?|rounds?)/],
  ["pistol-ammo", /^(cal\.? ?)?\.\d\d\b.*\(\d{2,3}\)$/],
  ["arrows", /(?<!-)\barrows?\b|\bfleches?\b|crossbow bolts?|carreaux? d.arbalete/],
  ["pistol-ammo", /\bammo\b|ammunition|munitions?\b|cartridges?\b|cartouches?\b|\bbullets?\b|\bballes?\b(?!.*(tennis|golf|base-?ball|football))/],
  ["cigarettes", /cigarettes?\b|cigars?\b|cigares?\b|\btabac\b|tobacco/],
  ["flask", /\bflasks?\b|flasque|whisk(e)?y|bourbon|\bbrandy\b|\brh?um\b|\balcool\b(?! a \d)|liquor|cognac/],
  ["food", /\bfood\b|\brations?\b|nourriture|\bvivres\b|provisions|sandwich|conserves?\b/],
  ["wallet", /\bwallet\b|portefeuille|billets? de banque|liasse|\bcash\b/],
  ["jewel", /\bjewel(s|ry|lery)?\b|\bbijoux?\b|necklace|\bcollier\b|\brings?\b|\bbague\b|pendant\b|pendentif|\bbroche\b|brooch/],
  ["toolkit", /tool ?(kit|box|bag)\b|\btools\b|\boutils\b/],
  ["newspaper", /newspaper|coupure|gazette|clipping|journal (local|de presse)/],
  ["journal", /diary|notebook|carnet|\bjournal\b|calepin/],
  ["letter", /\bletters?\b|\blettres?\b|courrier|telegram|telegramme|\bdocuments?\b/],
  ["map", /\bmaps?\b|^cartes?$|^carte (de la|du|des|routiere|d.arkham)|^plan (de|du|d.)/],
  ["tome", /\btome\b|grimoire|necronomicon/],
  ["book", /\bbooks?\b|(?<!\d )\blivres?\b|\bmanuels?\b|\bmanual\b|dictionnaire|dictionary/],
  ["first-aid", /first[- ]aid|doctor.?s bag|medical (bag|kit)|trousse (de )?(secours|medecin|medicale|premiers)/],
  ["surgical-kit", /surgical|chirurgi|scalpel|bistouri/],
  ["bandages", /bandages?\b|^bandes\b|pansements?\b|\bgauze\b|compresses?\b/],
  ["syringe", /syringe|seringue|morphine/],
  ["stethoscope", /stethoscope/],
  ["vial", /chloroform|\bether\b|laudanum/],
  ["pills", /\bpills?\b|pilules?\b|medicament|\bmedicine\b|comprimes?\b|aspirin/],
  ["thermometer", /thermometer|thermometre/],
  ["crutch", /\bcrutch(es)?\b|bequilles?\b/],
  ["lockpicks", /lock ?picks?|crochets? (de )?serrur|rossignols?\b|passe-partout/],
  ["keys", /\bkeys?\b|\bcles?\b|\bclefs?\b|trousseau/],
  ["camera", /\bcamera\b|appareil[- ]photo/],
  ["rope", /\brope\b|\bcorde\b/],
  ["crowbar", /crow ?bar|pied[- ]de[- ]biche/],
  ["magnifier", /magnifying|\bloupe\b/],
  ["binoculars", /binocula(r|ire)|\bjumelles\b|field glasses/],
  ["watch", /\bwatch\b|\bmontre\b|gousset/],
  ["handcuffs", /hand ?cuffs|menottes/],
  // The 1920s equipment list; after the rest, so that the key of a safe stays a key.
  ["outboard-motor", /moteur (pour|de) (barque|bateau)|hors[- ]bord|outboard/],
  ["metal-rowboat", /\bbarque\b|row ?boat|rowing boat/],
  ["canoe", /\bcanoes?\b/],
  ["bear-trap", /piege a ours|bear trap/],
  ["spring-trap", /piege a (ressort|loup|machoires)|(spring|leg[- ]?hold|steel) trap/],
  ["cage-trap", /piege.*petits animaux|(cage|live) trap/],
  ["fishing-tackle", /canne a peche|fishing (rod|tackle|pole|gear)/],
  ["car-tent", /tente pour voiture|(car|auto) tent/],
  ["small-tent", /tente de 2 m|^tente$|^tent$|small tent|pup tent/],
  ["wall-tent", /^tente de \d|(wall|large) tent/],
  ["tent-pegs", /^piquets?\b|tent (pegs|stakes)|iron stakes/],
  ["tarpaulin", /\bbaches?\b|tarpaulin/],
  ["waterproof-blanket", /couverture impermeable|waterproof blanket/],
  ["camp-cot", /lits? de camp|camp(ing)? (cot|bed)/],
  ["camp-stove", /\brechaud\b|camp(ing)? stove/],
  ["cooking-kit", /necessaire de cuisine|batterie de cuisine|cook(ing)? ?kit/],
  ["folding-bathtub", /baignoire|bath ?tub/],
  ["canvas-backpack", /sac en toile|sac a dos|back ?pack|rucksack|knapsack/],
  ["water-bag", /\boutres?\b|water ?(bag|skin)/],
  ["insulated-canteen", /cantine isotherme|insulated (canteen|container)/],
  ["thermos", /thermos|vacuum (flask|bottle)/],
  ["canteen", /^bidon$|^bidon \(|\bgourde\b|\bcanteen\b/],
  ["carbide-can", /(bidon|boite) de carbure|(can|tin) of carbide|carbide \(|carbide can/],
  ["signal-flare", /fusees? (eclairantes?|de detresse|de signalisation)|\bflares?\b(?! gun)/],
  ["penlight", /style lumineux|pen ?light/],
  ["searchlight", /^projecteur|searchlight/],
  ["batteries", /^piles?\b(?! de)|^batteries\b|dry cells?/],
  ["telescope", /lunette (achromatique|d.approche|astronomique)|longue[- ]vue|telescope|spyglass/],
  ["compass", /\bboussole\b|\bcompass\b/],
  ["pedometer", /podometre|pedometer/],
  ["twine", /\bficelle\b|\btwine\b/],
  ["hair-dye", /coloration (pour|a) cheveux|teinture|hair (dye|color)/],
  ["hair-net", /filets? a cheveux|hair ?nets?/],
  ["hair-comb", /\bpeignes?\b|(hair|pocket) ?comb|^comb$/],
  ["curling-iron", /fer a friser|curling iron/],
  ["makeup-kit", /maquillage|make-?up/],
  ["mouthwash", /bain de bouche|mouth ?wash/],
  ["soap-bars", /\bsavons?\b|\bsoap\b/],
  ["ladies-toilet-set", /trousse de toilette (pour|de) (femme|dame)|(ladies|women|lady).{0,2} toilet/],
  ["mens-toilet-set", /trousse de toilette|(^|\b)(gentlem[ea]n|m[ea]n).{0,2} toilet|shaving (kit|set)|necessaire de rasage/],
  ["talcum-powder", /\btalc\b|talcum/],
  ["toothpaste", /dentifrice|tooth ?(paste|brush)|brosse a dents/],
  ["coconut-shampoo", /shampo/],
  ["metal-pulley", /\bpoulies?\b|\bpulleys?\b/],
  ["bench-grinder", /\bmeuleuse\b|\bgrinder\b/],
  ["hand-drill", /\bperceuse\b|\bchignole\b|hand drill/],
  ["hand-saw", /\bscie\b|hand ?saw|^saw$/],
  ["shovel", /\bpelle\b|\bshovel\b|\bspade\b/],
  ["padlock", /\bcadenas\b|padlock/],
  ["blowtorch", /lampe a souder|blow ?torch|chalumeau/],
  ["electrician-gloves", /gants? d.electricien|electrician.{0,2} gloves|rubber gloves/],
  ["lineman-belt", /monteur de ligne|lineman/],
  ["light-chain", /\bchaines?\b|\bchains?\b/],
  ["globe", /globe terrestre|^globe$|terrestrial globe/],
  ["bible", /^(la |the )?(sainte |holy )?bible$/],
  ["encyclopedia", /encyclop(a?)edi/],
  ["glass-bookcase", /bibliotheque (a|vitree)|book ?case/],
  ["writing-box", /\becritoire\b|writing (box|desk)|lap desk/],
  ["writing-tablet", /^tablette$|writing tablet|papier a lettres|writing paper/],
  ["notepad", /bloc[- ]notes|note ?pad/],
  ["fountain-pen", /stylo[- ]plume|^stylo$|fountain pen/],
  ["mechanical-pencil", /\bporte-?mine\b|mechanical pencil/],
  ["portable-typewriter", /machine a ecrire (portative|remington)|(portable|remington) typewriter/],
  ["desk-typewriter", /machine a ecrire|typewriter/],
  ["dictaphone", /dictaphone/],
  ["wire-recorder", /magnetophone|wire recorder/],
  ["pocket-microscope", /microscope de poche|pocket microscope/],
  ["desk-microscope", /\bmicroscope\b/],
  ["water-pipe", /narguile|water ?pipe|hookah|\bhouka/],
  ["police-whistle", /\bsifflet\b|\bwhistle\b/],
  ["briefcase", /\bmallette\b|brief ?case|porte[- ]documents/],
  ["safe", /coffre[- ]fort|^safe$|^safe \(/],
  ["umbrella", /\bparapluie\b|umbrella/],
  ["fire-extinguisher", /\bextincteur\b|extinguisher/],
  ["sponge-respirator", /masque a (eponge|gaz)|respirator|gas mask/],
  ["diving-suit", /combinaison de plongee|scaphandre|diving suit/],
  ["straitjacket", /^camisole$|camisole de force|strai(gh)?t ?jacket/],
  ["baby-carriage", /\blandau\b|\bpoussette\b|baby carriage|\bpram\b/],
  ["laxative", /laxati[fv]/],
  ["stomach-remedy", /indigestion|antacid/],
  ["rubbing-alcohol", /alcool a \d|rubbing alcohol/],
  ["epsom-salts", /\bepsom\b/],
  ["forceps", /\bforceps\b/],
  ["ankle-supports", /(maintiens?|supports?|chevilleres?).*chevilles?|chevillere|ankle (support|brace)/],
  ["bedpan", /^bassin$|bassin (de lit|hygienique)|bed ?pan/],
  ["wheelchair", /fauteuil roulant|wheel ?chair/],
  ["throat-atomizer", /atomiseur|atomizer/],
  ["wardrobe-trunk", /garde[- ]robe|wardrobe trunk/],
  ["steamer-trunk", /\bmalle\b|(steamer|travel) trunk|^trunk$/],
  ["travel-bag", /sac de voyage|travel(l?ing)? bag/],
  ["patent-leather-case", /cuir verni|patent leather/],
  ["suitcase", /\bvalises?\b|suit ?case/],
  // A ticket first: "ticket for a radio show". The equipment list names some by their distance or their class alone.
  ["ticket", /^(billets?|tickets?)\b|\btickets?$|^places? (de|dans un) (cinema|theatre)|^concert, |^\d[\d\s]* km$|^(entrepont|premiere classe|deuxieme classe), aller/],
  ["postcard", /cartes? postales?|post ?cards?/],
  ["telephone", /^telephone\b|^((candlestick|desk|wall) )?(tele)?phone$/],
  ["telegraph", /telegraph(e|ie|y)?\b/],
  ["radio", /^radio( set| receiver)?$|poste de (radio|t\.?s\.?f)|(recepteur|poste) radio|(portable|table) radio|radio (set|receiver)\b/],
  ["record", /disques? (pour|de) (phonographe|gramophone)|^disques?$|(phonograph|gramophone|shellac) records?/],
  ["phonograph", /phonograph|gramophone|victrola/],
  ["talking-board", /\bouija\b|(spirit|talking) board|planchette/],
  ["playing-cards", /(jeu|paquet) de cartes|cartes a jouer|playing cards|deck of cards/],
  ["chess-set", /\bechecs\b|echiquier|\bchess/],
  ["violin", /\bviolon\b|\bviolin\b|\bfiddle\b/],
  ["camera-film", /\bpellicules?\b|(camera|photographic) film|film roll|roll of film/],
  ["guitar", /\bguitare?\b/],
  ["saxophone", /\bsaxo(phone)?\b/],
  ["boxing-gloves", /gants?\b.*\bboxe\b|boxing gloves?/],
  ["bicycle", /^(velo|bicyclette|bicycle|bike)\b/],
  ["spare-wheel", /roue de secours|spare (wheel|tire|tyre)/],
  ["artillery-shells", /^projectiles?\b.*\d mm|\bobus\b|(artillery|mortar|howitzer) (shells?|rounds?|bombs?)/],
  ["beer", /^bieres?\b|\bbeer$|^beer\b/],
  ["cocktail", /^cocktails?\b|cocktail shaker/],
  ["gin", /^gin\b|\bgin$/],
  ["wine", /^vin\b|bouteille de vin|\bwine$|^wine\b/],
  ["meal", /^(repas|(petit[- ])?dejeuner|diner|souper|breakfast|lunch|dinner|supper|meal)\b|^poulet roti|^pot[- ]au[- ]feu/],
  // The groceries of the equipment list, by their whole name.
  ["groceries", /^(bacon|beurre|biscuits? aux figues|carottes?|gigot d.agneau|huile d.olive.*|jambon( fume)?|laitue|lard|mais|oranges?|petits pois|pommes? de terre|prunes?|peches?|riz|saucisses?( fumees?)?|tomates?|(œ|oe)ufs?|butter|carrots?|lettuce|ham|potato(es)?|tomato(es)?|eggs?|rice|sausages?|groceries)$/],
  ["desk", /^bureau( (en|de) \w+)?$|^(oak |writing )?desk$/],
  ["rocking-chair", /rocking[- ]chair|fauteuil a bascule/],
  ["persian-rug", /^tapis (persan|d.orient)|(persian|oriental) (rug|carpet)/],
  ["sofa", /^salon\b|^canape\b|^(sofa|couch|settee)\b/],
  ["refrigerator", /frigidaire|refrigerat(eur|or)|^glaciere\b|ice ?box/],
  ["vacuum-cleaner", /aspirateur|vacuum cleaner/],
  ["electric-fan", /ventilateur|(electric|table) fan\b/],
  ["golf-bag", /\bclubs?\b.*\bgolf\b|\bgolf (clubs?|bag)\b|sac de golf/],
  ["baseball-glove", /^(balle|gant).*\bbase-?ball\b|base-?ball (glove|mitt)|^base-?ball$/],
  ["tennis-racket", /raquette\b.*\btennis\b|tennis rac(k|qu)et/],
  ["car-tools", /^cric\b|(car|screw) jack\b|pompe a (air|velo|pneus?)|(tyre|tire|bicycle|air) pump|reparation de pneus?|(tyre|tire) (repair|patch)/],
  ["banjo", /\bbanjo\b/]
];
const DOCUMENTS = [...MYTHOS_BOOKS.map(([key]) => key), "book", "tome", "bible", "encyclopedia", "journal", "letter", "newspaper", "map"];

const CLOTHES = [
  ["dog-fur-coat", /fourrure de chien|dog fur/],
  ["sealskin-cap", /peau de phoque|sealskin/],
  ["football-helmet", /casque de football|football helmet/],
  ["football-boots", /crampons|football (boots|cleats)/],
  ["hiking-boots", /(bottes|chaussures) de (randonnee|marche)|hiking boots/],
  ["work-shoes", /chaussures de travail|work shoes/],
  ["oxford-shoes", /chaussures.*oxford|oxford shoes|chaussures de ville/],
  ["chesterfield-coat", /chesterfield/],
  ["winter-overcoat", /^manteau$|^manteau (d.homme|d.hiver|— )|^pardessus$|winter coat|^overcoat/],
  ["cashmere-suit", /costume en cachemire|cashmere suit/],
  ["worsted-suit", /costume en laine|worsted (wool )?suit|costume trois[- ]pieces|three[- ]piece suit|^costume$|^suit$/],
  ["mohair-jacket", /(veste|veston) en mohair|mohair (dress )?jacket/],
  ["corduroy-jacket", /velours cotele|corduroy/],
  ["work-overalls", /bleus? de travail|salopette|overalls/],
  ["percale-shirt", /percale|^chemise$|^shirt$|dress shirt/],
  ["poplin-shirt", /popeline|poplin/],
  ["sport-sweater", /chandail de sport|(sports?|golf) sweater/],
  ["mens-cardigan", /^chandail$|cardigan|^sweater$/],
  ["union-suit", /calecon[- ]combinaison|union suit/],
  ["long-drawers", /\bcalecons?\b|long (drawers|johns)/],
  ["sock-garters", /fixe[- ]chaussettes|(sock|hose) garters?|hose supporters/],
  ["flannel-socks", /\bchaussettes\b|\bsocks\b/],
  ["fedora", /chapeau (de|en) feutre|fedora|borsalino|felt hat/],
  ["straw-boater", /chapeau de paille|canotier|straw hat|\bboater\b/],
  ["golf-cap", /\bcasquette\b|(golf|flat|wool) cap/],
  ["bow-tie", /n.{1,2}ud papillon|bow[- ]?tie/],
  ["lavalliere", /lavalliere|ascot/],
  ["silk-tie", /\bcravates?\b|neck ?tie|silk tie|^tie$/],
  ["cufflinks", /boutons? de manchettes?|cuff ?links?/],
  ["suspenders", /\bbretelles\b|suspenders/],
  ["leather-belt", /ceinture (en|de) cuir|^ceinture$|leather belt|^belt$/],
  ["velvet-coat", /manteau (en|de) velours|velvet coat/],
  ["fur-coat", /manteau (de|en) (fourrure|renard|vison)|fur coat/],
  ["raincoat", /^impermeable|rain ?coat|mackintosh/],
  ["high-heels", /talons? hauts?|high[- ]heel/],
  ["pumps", /escarpins?|\bpumps\b/],
  ["mules", /\bmules (en|de)\b|leather mules|slippers|pantoufles?/],
  ["slip", /combinaison brodee|embroidered (slip|costume)|petticoat/],
  ["pleated-skirt", /jupe plissee|pleated (silk )?skirt/],
  ["khaki-skirt", /jupe en toile|khaki skirt/],
  ["wool-skirt", /jupe en (laine|lin)|(wool|linen) skirt/],
  ["bathing-cap", /bonnet de bain|bathing cap/],
  ["bathing-shoes", /chaussures? de bain|bathing shoes?/],
  ["swimsuit", /(tenue|maillot|costume) de bain|bathing (suit|dress)|swimsuit/],
  ["cloche-hat", /chapeau (en|de) velours|chapeau cloche|velvet hat|cloche hat/],
  ["turban", /\bturban\b/],
  ["handbag", /sac a main|hand ?bag/],
  ["wool-sweater", /chandail en laine|worsted (wool )?sweater/],
  ["gingham-dress", /robe (en|de) vichy|gingham/],
  ["couture-gown", /haute couture|robe de (soiree|bal)|evening (gown|dress)|designer dress/],
  ["french-dress", /robe a la francaise|french (repp )?dress/],
  ["taffeta-dress", /taffeta/],
  ["crepe-dress", /robe en crepe|crepe dress/],
  ["bloomers", /culottes? en soie|bloomers|knickers/],
  ["satin-robe", /deshabille|robe de chambre|peignoir|dressing gown/],
  ["nightgown", /\bneglige\b|chemise de nuit|night ?gown|negligee/],
  ["stockings", /\bbas de soie|stockings/],
  ["corset", /\bcorset|girdle/],
  ["gaiters", /jambieres|guetres|gaiters/],
  ["ladies-boots", /^bottes?$|^boots$|bottines?|(ladies|women).{0,3} boots/],
  ["tweed-jacket", /(veste|veston) en tweed|tweed jacket/],
  ["blouse", /\bblouse\b(?! blanche)/]
];

/** Pictures of the interface itself, never given to an item. */
export const HUD_ICONS = {
  "die": "green glass twenty-sided die, a triangular facet to the front"
};

/** Answers to a melee attack, flat: shown by the class `dasc-reaction` (base.css). */
export const REACTION_ICONS = {
  "dodge": "woman of the 1920s ducking under a blow, a hand on her cloche hat",
  "fight-back": "clenched fist, seen from the front",
  "maneuver": "a hand gripping a wrist",
  "no-response": "figure with its head bowed, arms hanging"
};

/** Vehicles, by kind: several makes share a picture. */
export const VEHICLE_ICONS = {
  "ford-model-t": "Ford Model T",
  "truck": "light truck",
  "sedan": "ordinary closed car",
  "touring-car": "old open touring car",
  "roadster": "two-seat roadster",
  "luxury-tourer": "large luxury tourer",
  "luxury-car": "American prestige car",
  "limousine": "chauffeur-driven limousine",
  "motorcycle": "motorcycle",
  "small-car": "small European car",
  "european-luxury": "Rolls-Royce",
  "sports-car": "European sports car",
  "biplane": "biplane",
  "balloon": "balloon"
};

// Tried last, on what the name starts with or on a make: "key of the Ford" and "tent for a car" are no cars.
const VEHICLES = [
  ["truck", /^(camion(nette)?|truck|lorry|pick-?up)\b|\b(pick-?up|truck)$|\bmodele? tt\b/],
  ["motorcycle", /^(moto(cyclette)?|motor ?(cycle|bike))\b|\bmotorcycle$|\bnorton\b|harley[- ]davidson|\bindian (scout|chief)\b/],
  ["limousine", /^limousine\b|\blimousine$/],
  ["ford-model-t", /\bford (modele?|model) t\b|\bford t\b/],
  ["touring-car", /\bbuick (modele? )?(d-?45|1917)|\bbuick\b.*\b191\d\b/],
  ["luxury-tourer", /\bpackard\b|\bcadillac\b/],
  ["luxury-car", /pierce-arrow|\bduesenberg\b/],
  ["european-luxury", /rolls-royce/],
  ["sports-car", /\bbentley\b|hispano-suiza|\blancia\b|mercedes|\bbugatti\b/],
  ["small-car", /\bbmw dixi\b|\bcitroen\b|\brenault\b|\baustin (7|seven)\b/],
  ["roadster", /\broadster\b/],
  ["sedan", /^(voiture|automobile|auto|car|sedan|berline)$|\bsedan$|\b(chevrolet|pontiac|studebaker|hudson super|oldsmobile|chrysler|dodge|buick)\b|\bford (modele?|model) a\b/],
  ["biplane", /^(biplan|biplane|avion|aeroplane|airplane)\b|\b(biplane|aeroplane|airplane)$/],
  ["balloon", /montgolfiere|hot[- ]air balloon/]
];
// What belongs to a vehicle, or a ride in one.
const NOT_VEHICLE = /^(cles?|clefs?|keys?|carte|photo\w*|plan|billet|ticket|roue|pneu|pieces?|permis|manuel|facture)\b|\b(keys?|tickets?|parts?|manual|photo(graph)?|tires?|tyres?)$/;

/** A pentagram for the spells: one colour and one sign for each type the system knows. */
export const SPELL_ICONS = {
  "spell": "spell without a type (green, flame)",
  "spell-combat": "combat (red, lightning)",
  "spell-summon": "summon (orange, claw marks)",
  "spell-call": "call a deity (violet, open eye)",
  "spell-dismiss": "dismiss (white, closed eye)",
  "spell-gate": "gate (turquoise, arch)",
  "spell-bind": "bind (gold, padlock)",
  "spell-contact": "contact (blue, spiral)",
  "spell-enchantment": "enchantment (pink, moon and star)"
};

// A spell may have several types: the first of these wins, enchantment says the least.
const SPELL_TYPES = ["combat", "summon", "call", "dismiss", "gate", "bind", "contact", "enchantment"];

export function spellKeys(system = {}) {
  const type = SPELL_TYPES.find(t => system?.type?.[t]);
  return type ? [`spell-${type}`, "spell"] : ["spell"];
}

export function vehicleKeys(name) {
  const text = plain(name).trim().replace(/\s*\(.*\)$/, "");
  const key = NOT_VEHICLE.test(text) ? null : named(VEHICLES, text);
  return key ? [key] : [];
}

export function clothesKeys(name) {
  const key = named(CLOTHES, plain(name).trim());
  return key ? [key] : [];
}

/**
 * The picture of a piece of gear or of a book, or none.
 * A book is a tome when reading it teaches the Mythos or the occult; else its name may say it is a diary, a letter…
 */
export function gearKeys(name, type = "item", system = {}) {
  const key = named(GEAR, plain(name).trim());
  if ( type !== "book" ) return key ? [key] : [];
  const gains = system.gains ?? {};
  const occult = (gains.cthulhuMythos?.final > 0) || (gains.cthulhuMythos?.initial > 0) || (gains.occult > 0) || (system.mythosRating > 0);
  if ( DOCUMENTS.includes(key) && (key !== "book") ) return [key];
  return [occult ? "tome" : "book"];
}

/** A stock icon: none, Foundry's own library, the system's, or a pictogram. A picture the Keeper chose is left alone. */
export const isStock = src => !src || /^\/?(icons|systems)\//.test(src) || /\.svg(\?|$)/i.test(src);

/* ---------------------------------------- In Foundry ---------------------------------------- */

/** What is known of a weapon's main skill, read from the stored data (ready before the items are prepared). */
function mainSkill(item) {
  const main = item._source?.system?.skill?.main ?? {};
  const skill = main.id ? item.parent?.items?.get(main.id)?._source : null;
  return skill ?? (main.name ? { name: main.name } : null);
}

/** The pictures that suit an item: a handgun's, else a long gun's. */
function pictureKeys(item) {
  const name = item._source?.name ?? item.name;
  const id = item.flags?.CoC7?.cocidFlag?.id;
  const skill = mainSkill(item);
  const system = item._source?.system ?? item.system;
  if ( isFists({ type: item.type, name, system, flags: item.flags }) ) return ["fist"];
  const other = otherKeys(name, id);
  if ( other.length ) return other;
  const hint = skill ? `${skill.name} ${skill.flags?.CoC7?.cocidFlag?.id ?? ""}` : "";
  const hand = handgunKeys(name, id, hint);
  if ( hand.length ) return hand;
  const long = longGunKeys(name, id, skill, item._source?.system?.properties);
  return long.length ? long : meleeKeys(name, id, hint);
}

/**
 * The picture shown for an item, or null to leave its own.
 * `flags.das-cthulhu.icon`: "none" (never), a name of HANDGUN_ICONS, LONGGUN_ICONS, MELEE_ICONS, OTHER_ICONS, LIGHT_ICONS, CLOTHES_ICONS, GEAR_ICONS or VEHICLE_ICONS, or the path of any picture.
 * @param {Item} item
 * @param {{weapons: string[], lights?: string[], clothes?: string[], gear?: string[], vehicles?: string[]}} [files]
 * @returns {string|null}
 */
export function iconFor(item, files = ICON_FILES) {
  let family = { weapon: "weapons", item: "lights", book: "gear", spell: "spells" }[item?.type];
  if ( !family ) return null;
  const own = item.flags?.[MODULE_ID]?.icon;
  if ( own === "none" ) return null;
  if ( own && /[/.]/.test(own) ) return own;
  if ( !own && !isStock(item._source?.img) ) return null;
  let keys = own ? [own] : ({ weapons: () => pictureKeys(item), lights: () => lightKeys(item), spells: () => spellKeys(item._source?.system ?? item.system) }[family]?.() ?? []);
  // An object that is no light, or a book: clothes, else gear, else a vehicle.
  if ( ["lights", "gear"].includes(family) && !keys.some(k => files.lights?.includes(k)) ) {
    const name = item._source?.name ?? item.name;
    if ( !own ) keys = (item.type === "item") ? clothesKeys(name) : [];
    family = keys.some(k => files.clothes?.includes(k)) ? "clothes" : "gear";
    if ( !own && (family === "gear") ) keys = gearKeys(name, item.type, item._source?.system ?? item.system);
    if ( !own && !keys.length && (item.type === "item") ) keys = vehicleKeys(name);
    if ( (family === "gear") && keys.some(k => files.vehicles?.includes(k)) ) family = "vehicles";
  }
  const key = keys.find(k => files[family]?.includes(k));
  return key ? `${ICON_FOLDER}/${family}/${key}.webp` : null;
}

let enabled = true;
const readSetting = () => { try { enabled = game.settings.get(MODULE_ID, "periodIcons"); } catch { enabled = true; } };

/** What `iconFor` reads of an item, taken from a compendium index entry. */
export function indexItem(entry) {
  const { type, name, img, system = {}, flags = {} } = entry;
  return { type, name, img, system, flags, _source: { name, img, system }, getFlag: (scope, key) => flags[scope]?.[key] };
}

/** Beyond name, type and picture: what the choice of a picture looks at. */
const INDEX_FIELDS = ["system.properties", "system.skill", "system.gains", "system.mythosRating", "system.type", "system.range.normal.damage",
  `flags.${MODULE_ID}`, "flags.CoC7.cocidFlag"];

/**
 * The fields still to ask for. The server refuses a field together with one of its parents ("a.b" then "a.b.c"),
 * and the system or another module may already index a parent.
 * @param {Iterable<string>} indexed  Fields the compendium asks for anyway.
 */
export function missingFields(indexed, wanted = INDEX_FIELDS) {
  const known = [...indexed];
  return wanted.filter(field => !known.some(other => (field === other) || field.startsWith(`${other}.`)));
}

/** A compendium lists its index, not prepared items: the same pictures are put on its rows. */
async function dressCompendium(app, element) {
  const pack = app.collection;
  if ( !enabled || (pack?.documentName !== "Item") ) return;
  const index = await pack.getIndex({ fields: missingFields(pack.indexFields) });
  for ( const row of element.querySelectorAll("[data-entry-id]") ) {
    const entry = index.get(row.dataset.entryId);
    const picture = row.querySelector("img.thumbnail");
    if ( !entry || !picture ) continue;
    try { const img = iconFor(indexItem(entry)); if ( img ) picture.src = img; }
    catch (error) { console.error(`${MODULE_ID} | icon of ${entry.name}`, error); }
  }
}

/** Prepare every item again after the setting changed. */
export function refreshIcons() {
  readSetting();
  for ( const item of game.items ) item.reset();
  for ( const actor of game.actors ) actor.reset();
  for ( const token of canvas?.tokens?.placeables ?? [] ) if ( !token.document.actorLink ) token.actor?.reset();
  for ( const app of foundry.applications.instances.values() ) if ( app.collection?.documentName === "Item" ) app.render();
}

/** Call at init, once the settings are registered: items are prepared right after. */
export function registerIcons() {
  readSetting();
  const proto = CONFIG.Item.documentClass.prototype;
  const prepare = proto.prepareDerivedData;
  proto.prepareDerivedData = function() {
    prepare.call(this);
    if ( !enabled ) return;
    try { const img = iconFor(this); if ( img ) this.img = img; }
    catch (error) { console.error(`${MODULE_ID} | icon of ${this.name}`, error); }
  };
  Hooks.on("renderCompendium", (app, element) => {
    dressCompendium(app, element).catch(error => console.error(`${MODULE_ID} | compendium icons`, error));
  });
  // A sheet saves the picture it shows along with the rest: the shown picture must never be written as the item's own.
  Hooks.on("preUpdateItem", (item, changes) => {
    if ( (changes.img !== undefined) && (changes.img === item.img) && (changes.img !== item._source.img) ) delete changes.img;
  });
}
