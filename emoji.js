/* Picks a picture (emoji) for a card: first from words in the card, then its topic, then its type. */
window.CardArt = (() => {
  const WORDS = {
    // food & drink
    apple: "🍎", pomme: "🍎", banana: "🍌", banane: "🍌", orange: "🍊", strawberry: "🍓", fraise: "🍓", grape: "🍇", raisin: "🍇",
    mango: "🥭", mangue: "🥭", lemon: "🍋", citron: "🍋", watermelon: "🍉", pasteque: "🍉", carrot: "🥕", carotte: "🥕",
    potato: "🥔", potatoes: "🥔", "pomme de terre": "🥔", "pommes de terre": "🥔", onion: "🧅", oignon: "🧅", pepper: "🫑", broccoli: "🥦", brocoli: "🥦", spinach: "🥬",
    bread: "🍞", pain: "🍞", baguette: "🥖", croissant: "🥐", cake: "🎂", gateau: "🍰", tart: "🥧", tarte: "🥧", biscuit: "🍪",
    rice: "🍚", riz: "🍚", pasta: "🍝", pates: "🍝", cereal: "🥣", chicken: "🍗", poulet: "🍗", fish: "🐟", poisson: "🐟",
    beef: "🥩", milk: "🥛", lait: "🥛", cheese: "🧀", fromage: "🧀", butter: "🧈", egg: "🥚", oeuf: "🥚", "ice cream": "🍨",
    glace: "🍨", sugar: "🍬", honey: "🍯", miel: "🍯", candies: "🍬", water: "💧", eau: "💧", juice: "🧃", jus: "🧃",
    coffee: "☕", cafe: "☕", tea: "🍵", wine: "🍷", vin: "🍷", beer: "🍺", chocolate: "🍫", chocolat: "🍫", salt: "🧂",
    salad: "🥗", salade: "🥗", sandwich: "🥪", pizza: "🍕", soup: "🍲", breakfast: "🍳", lunch: "🍱", dinner: "🍽️", meal: "🍽️",
    jam: "🍓", yogurt: "🥛", drink: "🥤", boisson: "🥤", bill: "🧾", addition: "🧾", receipt: "🧾", money: "💵", argent: "💵",
    // people & family
    mother: "👩", mere: "👩", father: "👨", pere: "👨", brother: "👦", frere: "👦", sister: "👧", soeur: "👧", fils: "👦",
    daughter: "👧", baby: "👶", child: "🧒", children: "🧒", enfant: "🧒", grandmother: "👵", grandfather: "👴", family: "👨‍👩‍👧",
    famille: "👨‍👩‍👧", husband: "🤵", wife: "👰", uncle: "🧔", aunt: "👩", cousin: "🧑", friend: "🧑‍🤝‍🧑", ami: "🧑‍🤝‍🧑", girl: "👧",
    boy: "👦", woman: "👩", man: "👨", student: "🧑‍🎓", teacher: "🧑‍🏫", professor: "🧑‍🏫", doctor: "🧑‍⚕️", engineer: "🧑‍💻",
    baker: "🧑‍🍳", cook: "🧑‍🍳", farmer: "🧑‍🌾", driver: "🚕", mechanic: "🧑‍🔧", lawyer: "⚖️", journalist: "📰", actor: "🎭",
    singer: "🎤", artist: "🎨", architect: "📐", photographer: "📷", accountant: "🧮", hairdresser: "💇", "it professional": "💻",
    // places
    bakery: "🥖", boulangerie: "🥖", pharmacy: "💊", pharmacie: "💊", bank: "🏦", banque: "🏦", school: "🏫", ecole: "🏫",
    college: "🎓", university: "🎓", library: "📚", bibliotheque: "📚", bookstore: "📖", hospital: "🏥", hotel: "🏨",
    restaurant: "🍽️", market: "🧺", marche: "🧺", mall: "🛍️", shop: "🛍️", store: "🏬", church: "⛪", temple: "🛕", mosque: "🕌",
    park: "🌳", parc: "🌳", garden: "🌷", jardin: "🌷", "swimming pool": "🏊", piscine: "🏊", office: "🏢", bureau: "🏢",
    station: "🚉", gare: "🚉", cinema: "🎬", house: "🏠", maison: "🏠", home: "🏠", gym: "🏋️", city: "🏙️", ville: "🏙️",
    street: "🛣️", rue: "🛣️", florist: "💐", butchery: "🥩", "hair salon": "💇", grocery: "🛒", epicerie: "🛒",
    // transport & travel
    bus: "🚌", voiture: "🚗", "my car": "🚗", "a car": "🚗", train: "🚆", plane: "✈️", avion: "✈️", bike: "🚲", velo: "🚲", motorcycle: "🏍️",
    moto: "🏍️", foot: "🚶", pied: "🚶", walk: "🚶", ticket: "🎟️", billet: "🎟️", suitcase: "🧳", valise: "🧳", travel: "🧳",
    journey: "🧳", voyage: "🧳", map: "🗺️", left: "⬅️", gauche: "⬅️", right: "➡️", droite: "➡️", straight: "⬆️",
    // things & school
    pen: "🖊️", stylo: "🖊️", pencil: "✏️", crayon: "✏️", book: "📘", livre: "📘", notebook: "📓", cahier: "📓", computer: "💻",
    ordinateur: "💻", phone: "📱", telephone: "📱", portable: "📱", table: "🪑", chair: "🪑", chaise: "🪑", lamp: "💡",
    window: "🪟", fenetre: "🪟", bag: "🎒", sac: "🎒", clothes: "👕", vetements: "👕", shirt: "👔", chemise: "👔", dress: "👗",
    robe: "👗", shoes: "👟", coat: "🧥", manteau: "🧥", earphones: "🎧", speakers: "🔊", alarm: "⏰", reveil: "⏰", toy: "🧸",
    // nature, weather, time
    winter: "❄️", hiver: "❄️", snow: "🌨️", neige: "🌨️", cold: "🥶", froid: "🥶", spring: "🌸", printemps: "🌸", summer: "☀️",
    ete: "☀️", sun: "☀️", soleil: "☀️", hot: "🥵", chaud: "🥵", fall: "🍂", automne: "🍂", rain: "🌧️", pleut: "🌧️",
    tree: "🌳", arbre: "🌳", river: "🏞️", ocean: "🌊", beach: "🏖️", plage: "🏖️", morning: "🌅", matin: "🌅", evening: "🌇",
    soir: "🌇", night: "🌙", nuit: "🌙", today: "📅", week: "📅", month: "🗓️", year: "🗓️", birthday: "🎂", anniversaire: "🎂",
    time: "⏰", heure: "⏰", day: "📅", jour: "📅",
    // animals
    dog: "🐶", chien: "🐶", cat: "🐱", chat: "🐱", animal: "🐾", mosquito: "🦟", moustique: "🦟", horse: "🐴",
    // activities & feelings
    football: "⚽", cricket: "🏏", tennis: "🎾", basketball: "🏀", badminton: "🏸", volleyball: "🏐", chess: "♟️", echecs: "♟️",
    cards: "🃏", cartes: "🃏", "video games": "🎮", piano: "🎹", guitar: "🎸", guitare: "🎸", violin: "🎻", flute: "🪈",
    drums: "🥁", music: "🎵", musique: "🎵", song: "🎶", chanson: "🎶", dance: "💃", danse: "💃", swim: "🏊", yoga: "🧘",
    sport: "🏅", read: "📖", write: "✍️", sing: "🎤", sleep: "😴", dormir: "😴", "go to bed": "🛌", couche: "🛌",
    wake: "⏰", reveille: "⏰", shower: "🚿", douche: "🚿", brush: "🪥", teeth: "🦷", cook: "🧑‍🍳", cuisine: "🧑‍🍳",
    film: "🎬", movie: "🎬", happy: "😄", heureux: "😄", sad: "😢", triste: "😢", tired: "😩", fatigue: "😩", angry: "😠",
    sick: "🤒", malade: "🤒", cold_ill: "🤧", rhume: "🤧", calm: "😌", nervous: "😬", funny: "😂", shy: "🙈", kind: "🤗",
    intelligent: "🧠", lazy: "🦥", serious: "🧐", beautiful: "🌹", handsome: "😎", old: "👴", new: "✨", young: "🧒",
    tall: "🦒", small: "🐭", big: "🐘", fat: "🐘", thin: "🥢", long: "📏", short: "📏", easy: "👌", difficult: "🧗",
    clean: "🧼", dirty: "🧽", hello: "👋", bonjour: "👋", bye: "👋", "au revoir": "👋", thanks: "🙏", merci: "🙏", sorry: "🙇",
    please: "🙏", congratulations: "🎉", luck: "🍀", chance: "🍀", celebrate: "🎉", party: "🎉", fete: "🎉", win: "🏆",
  };
  const TOPICS = [
    [/salutation|greeting/i, "👋"], [/alphabet/i, "🔤"], [/nombre|number/i, "🔢"], [/jour|semaine/i, "📅"], [/mois|ann[ée]e/i, "🗓️"],
    [/famille/i, "👨‍👩‍👧"], [/aliment|nourriture|food/i, "🍽️"], [/pays|nationalit/i, "🌍"], [/pr[ée]position|direction/i, "🧭"],
    [/n[ée]gati/i, "🚫"], [/interrog/i, "❓"], [/comparaison/i, "⚖️"], [/adjecti/i, "🎨"], [/m[ée]tier|profession/i, "💼"],
    [/futur/i, "🔮"], [/imp[ée]rati/i, "📣"], [/partiti/i, "🧀"], [/article/i, "📰"], [/pronom/i, "🙋"], [/jouer/i, "⚽"],
    [/pronomina|reflexive/i, "🪞"], [/verb/i, "🏃"], [/saison/i, "🍂"],
  ];
  const TYPES = { vocab: "📘", sentence: "💬", conj: "🔁", transform: "🔄", table: "📊", rule: "💡", exercise: "✍️", link: "🎧" };

  const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, " ");
  for (const k of Object.keys(WORDS)) { const n = norm(k); if (n !== k) { WORDS[n] = WORDS[k]; delete WORDS[k]; } }
  const keys = Object.keys(WORDS).sort((a, b) => b.length - a.length); // longest phrase first ("pomme de terre" before "pomme")

  function pick(card, fallback) {
    for (const text of [card.en, card.fr]) {
      const t = ` ${norm(text).replace(/[^a-z ]/g, " ")} `;
      for (const k of keys) {
        if (t.includes(` ${k} `) || t.includes(` ${k}s `) || t.includes(` ${k}es `)) return WORDS[k];
      }
    }
    if (fallback) return fallback;
    for (const [re, e] of TOPICS) if (re.test(card.topic || "")) return e;
    return TYPES[card.type] || "✨";
  }
  return { pick };
})();
