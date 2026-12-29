/**
 * Vehicle data for VIN fitment — vehicle selector.
 *
 * Static reference catalog covering popular Indian car makes, models,
 * model years (2015–2025), and trim variants.
 *
 * Structure:
 *   makes    → [{ value, label }]
 *   models   → { [makeValue]: [{ value, label }] }
 *   years    → [{ value, label }]
 *   variants → { [makeValue-modelValue]: [{ value, label }] }
 */

/** Vehicle categories shown in the picker. */
export const VEHICLE_TYPES = [
  { value: "car", label: "Car" },
  { value: "bike", label: "Bike" },
];

const CAR_MAKES = [
  { value: "maruti-suzuki", label: "Maruti Suzuki" },
  { value: "hyundai", label: "Hyundai" },
  { value: "tata", label: "Tata" },
  { value: "toyota", label: "Toyota" },
  { value: "honda", label: "Honda" },
  { value: "mahindra", label: "Mahindra" },
  { value: "kia", label: "Kia" },
  { value: "volkswagen", label: "Volkswagen" },
  { value: "renault", label: "Renault" },
  { value: "ford", label: "Ford" },
  { value: "mg", label: "MG" },
  { value: "nissan", label: "Nissan" },
];

const BIKE_MAKES = [
  { value: "hero", label: "Hero" },
  { value: "honda-motorcycle", label: "Honda" },
  { value: "bajaj", label: "Bajaj" },
  { value: "tvs", label: "TVS" },
  { value: "royal-enfield", label: "Royal Enfield" },
  { value: "yamaha", label: "Yamaha" },
  { value: "suzuki", label: "Suzuki" },
  { value: "ktm", label: "KTM" },
  { value: "jawa", label: "Jawa / Yezdi" },
  { value: "ola-electric", label: "Ola Electric" },
  { value: "ather", label: "Ather" },
  { value: "triumph", label: "Triumph" },
  { value: "harley-davidson", label: "Harley-Davidson" },
  { value: "bmw-motorrad", label: "BMW Motorrad" },
  { value: "kawasaki", label: "Kawasaki" },
  { value: "revolt", label: "Revolt" },
];

/**
 * Unified make list. `type` lets the picker show only cars or only bikes; a
 * shared brand (Honda, Suzuki) keeps distinct values so saved selections never
 * collide.
 */
export const VEHICLE_MAKES = [
  ...CAR_MAKES.map((make) => ({ ...make, type: "car" })),
  ...BIKE_MAKES.map((make) => ({ ...make, type: "bike" })),
];

/** Makes filtered by vehicle type. */
export function getMakesByType(type) {
  return VEHICLE_MAKES.filter((make) => make.type === type);
}

export const VEHICLE_MODELS = {
  "maruti-suzuki": [
    { value: "alto", label: "Alto" },
    { value: "swift", label: "Swift" },
    { value: "baleno", label: "Baleno" },
    { value: "dzire", label: "Dzire" },
    { value: "ertiga", label: "Ertiga" },
    { value: "brezza", label: "Brezza" },
    { value: "wagonr", label: "WagonR" },
    { value: "s-presso", label: "S-Presso" },
    { value: "ignis", label: "Ignis" },
    { value: "ciaz", label: "Ciaz" },
    { value: "xl6", label: "XL6" },
    { value: "grand-vitara", label: "Grand Vitara" },
    { value: "fronx", label: "Fronx" },
    { value: "jimny", label: "Jimny" },
    { value: "invicto", label: "Invicto" },
  ],
  hyundai: [
    { value: "i10", label: "i10 / Grand i10" },
    { value: "i20", label: "i20 / Grand i20" },
    { value: "creta", label: "Creta" },
    { value: "venue", label: "Venue" },
    { value: "verna", label: "Verna" },
    { value: "tucson", label: "Tucson" },
    { value: "elantra", label: "Elantra" },
    { value: "aura", label: "Aura" },
    { value: "exter", label: "Exter" },
    { value: "alcazar", label: "Alcazar" },
    { value: "ioniq", label: "Ioniq 5" },
  ],
  tata: [
    { value: "tiago", label: "Tiago" },
    { value: "altroz", label: "Altroz" },
    { value: "nexon", label: "Nexon" },
    { value: "harrier", label: "Harrier" },
    { value: "safari", label: "Safari" },
    { value: "punch", label: "Punch" },
    { value: "tigor", label: "Tigor" },
    { value: "curvv", label: "Curvv" },
    { value: "avinya", label: "Avinya" },
  ],
  toyota: [
    { value: "fortuner", label: "Fortuner" },
    { value: "innova", label: "Innova Crysta" },
    { value: "glanza", label: "Glanza" },
    { value: "urban-cruiser", label: "Urban Cruiser" },
    { value: "camry", label: "Camry" },
    { value: "hycross", label: "Innova Hycross" },
    { value: "vellfire", label: "Vellfire" },
    { value: "rumion", label: "Rumion" },
    { value: "taisor", label: "Taisor" },
  ],
  honda: [
    { value: "city", label: "City" },
    { value: "amaze", label: "Amaze" },
    { value: "jazz", label: "Jazz" },
    { value: "civic", label: "Civic" },
    { value: "crv", label: "CR-V" },
    { value: "wrv", label: "WR-V" },
    { value: "elevate", label: "Elevate" },
  ],
  mahindra: [
    { value: "scorpio", label: "Scorpio / Scorpio-N" },
    { value: "xuv700", label: "XUV700" },
    { value: "thar", label: "Thar" },
    { value: "bolero", label: "Bolero" },
    { value: "xuv300", label: "XUV300" },
    { value: "marazzo", label: "Marazzo" },
    { value: "alturas", label: "Alturas G4" },
    { value: "xe", label: "XUV400 / BE" },
  ],
  kia: [
    { value: "seltos", label: "Seltos" },
    { value: "sonet", label: "Sonet" },
    { value: "carnival", label: "Carnival" },
    { value: "ev6", label: "EV6" },
    { value: "carens", label: "Carens" },
    { value: "syros", label: "Syros" },
  ],
  volkswagen: [
    { value: "polo", label: "Polo" },
    { value: "vento", label: "Vento" },
    { value: "taigun", label: "Taigun" },
    { value: "tiguan", label: "Tiguan" },
    { value: "virtus", label: "Virtus" },
    { value: "jetta", label: "Jetta" },
  ],
  renault: [
    { value: "kwid", label: "Kwid" },
    { value: "triber", label: "Triber" },
    { value: "kiger", label: "Kiger" },
    { value: "duster", label: "Duster" },
    { value: "capture", label: "Captur" },
  ],
  ford: [
    { value: "ecosport", label: "EcoSport" },
    { value: "endeavour", label: "Endeavour" },
    { value: "figo", label: "Figo" },
    { value: "aspire", label: "Aspire" },
    { value: "mustang", label: "Mustang" },
    { value: "freestyle", label: "Freestyle" },
  ],
  mg: [
    { value: "hector", label: "Hector" },
    { value: "zs-ev", label: "ZS EV" },
    { value: "gloster", label: "Gloster" },
    { value: "astor", label: "Astor" },
    { value: "comet", label: "Comet EV" },
    { value: "windsor", label: "Windsor EV" },
  ],
  nissan: [
    { value: "magnite", label: "Magnite" },
    { value: "terrano", label: "Terrano" },
    { value: "sunny", label: "Sunny" },
    { value: "kicks", label: "Kicks" },
    { value: "micra", label: "Micra" },
  ],

  // ── Bikes & scooters ──────────────────────────────────────────────
  hero: [
    { value: "splendor-plus", label: "Splendor Plus" },
    { value: "hf-deluxe", label: "HF Deluxe" },
    { value: "passion-pro", label: "Passion Pro" },
    { value: "glamour", label: "Glamour" },
    { value: "xtreme-160r", label: "Xtreme 160R" },
    { value: "xpulse-200", label: "XPulse 200" },
    { value: "destini-125", label: "Destini 125" },
    { value: "maestro-edge-125", label: "Maestro Edge 125" },
    { value: "pleasure-plus", label: "Pleasure+ 110" },
    { value: "vida-v1", label: "Vida V1" },
  ],
  "honda-motorcycle": [
    { value: "activa-6g", label: "Activa 6G" },
    { value: "activa-125", label: "Activa 125" },
    { value: "dio", label: "Dio" },
    { value: "shine", label: "Shine" },
    { value: "sp-125", label: "SP 125" },
    { value: "unicorn", label: "Unicorn" },
    { value: "hornet-20", label: "Hornet 2.0" },
    { value: "cb350", label: "CB 350" },
    { value: "cbr-250r", label: "CBR 250R" },
    { value: "grazia", label: "Grazia 125" },
    { value: "livo", label: "Livo" },
    { value: "cd-110-dream", label: "CD 110 Dream" },
  ],
  bajaj: [
    { value: "pulsar-125", label: "Pulsar 125" },
    { value: "pulsar-150", label: "Pulsar 150" },
    { value: "pulsar-ns200", label: "Pulsar NS200" },
    { value: "pulsar-n250", label: "Pulsar N250" },
    { value: "platina", label: "Platina" },
    { value: "ct-100", label: "CT 100" },
    { value: "discover-125", label: "Discover 125" },
    { value: "dominar-400", label: "Dominar 400" },
    { value: "avenger-220", label: "Avenger 220" },
    { value: "chetak", label: "Chetak" },
    { value: "freedom-125", label: "Freedom 125" },
  ],
  tvs: [
    { value: "apache-rtr-160", label: "Apache RTR 160" },
    { value: "apache-rtr-200", label: "Apache RTR 200" },
    { value: "apache-rtr-310", label: "Apache RTR 310" },
    { value: "jupiter", label: "Jupiter" },
    { value: "ntorq-125", label: "NTORQ 125" },
    { value: "raider-125", label: "Raider 125" },
    { value: "sport", label: "Sport" },
    { value: "star-city-plus", label: "Star City+" },
    { value: "ronin", label: "Ronin" },
    { value: "iqube", label: "iQube" },
    { value: "xl100", label: "XL100" },
  ],
  "royal-enfield": [
    { value: "classic-350", label: "Classic 350" },
    { value: "bullet-350", label: "Bullet 350" },
    { value: "hunter-350", label: "Hunter 350" },
    { value: "meteor-350", label: "Meteor 350" },
    { value: "himalayan-450", label: "Himalayan 450" },
    { value: "interceptor-650", label: "Interceptor 650" },
    { value: "continental-gt-650", label: "Continental GT 650" },
    { value: "super-meteor-650", label: "Super Meteor 650" },
    { value: "guerrilla-450", label: "Guerrilla 450" },
  ],
  yamaha: [
    { value: "fz-s", label: "FZ-S" },
    { value: "fzs-fi", label: "FZS-Fi" },
    { value: "r15-v4", label: "R15 V4" },
    { value: "mt-15", label: "MT-15" },
    { value: "rayzr-125", label: "RayZR 125" },
    { value: "fascino-125", label: "Fascino 125" },
    { value: "aerox-155", label: "Aerox 155" },
  ],
  suzuki: [
    { value: "access-125", label: "Access 125" },
    { value: "burgman-street", label: "Burgman Street" },
    { value: "gixxer-150", label: "Gixxer 150" },
    { value: "gixxer-sf-250", label: "Gixxer SF 250" },
    { value: "v-strom-sx", label: "V-Strom SX" },
    { value: "avenis", label: "Avenis" },
    { value: "swish", label: "Swish" },
  ],
  ktm: [
    { value: "duke-200", label: "Duke 200" },
    { value: "duke-250", label: "Duke 250" },
    { value: "duke-390", label: "Duke 390" },
    { value: "rc-200", label: "RC 200" },
    { value: "rc-390", label: "RC 390" },
    { value: "adventure-250", label: "Adventure 250" },
    { value: "adventure-390", label: "Adventure 390" },
  ],
  jawa: [
    { value: "jawa-42", label: "Jawa 42" },
    { value: "jawa-350", label: "Jawa 350" },
    { value: "yezdi-roadster", label: "Yezdi Roadster" },
    { value: "yezdi-classic", label: "Yezdi Classic" },
    { value: "yezdi-scrambler", label: "Yezdi Scrambler" },
    { value: "42-bobber", label: "42 Bobber" },
  ],
  "ola-electric": [
    { value: "s1-x", label: "S1 X" },
    { value: "s1-air", label: "S1 Air" },
    { value: "s1-pro", label: "S1 Pro" },
    { value: "roadster-x", label: "Roadster X" },
  ],
  ather: [
    { value: "450x", label: "450X" },
    { value: "450s", label: "450S" },
    { value: "rizta", label: "Rizta" },
  ],
  triumph: [
    { value: "speed-400", label: "Speed 400" },
    { value: "scrambler-400x", label: "Scrambler 400X" },
    { value: "speed-twin-900", label: "Speed Twin 900" },
    { value: "street-triple-765", label: "Street Triple 765" },
  ],
  "harley-davidson": [
    { value: "x440", label: "X440" },
    { value: "nightster", label: "Nightster" },
    { value: "sportster-s", label: "Sportster S" },
    { value: "fat-boy", label: "Fat Boy" },
  ],
  "bmw-motorrad": [
    { value: "g-310-r", label: "G 310 R" },
    { value: "g-310-gs", label: "G 310 GS" },
    { value: "s-1000-rr", label: "S 1000 RR" },
  ],
  kawasaki: [
    { value: "ninja-300", label: "Ninja 300" },
    { value: "ninja-400", label: "Ninja 400" },
    { value: "z650", label: "Z650" },
    { value: "versys-650", label: "Versys 650" },
  ],
  revolt: [
    { value: "rv400", label: "RV400" },
    { value: "rv300", label: "RV300" },
  ],
};

/** Common model years (2015 – 2026) */
export const VEHICLE_YEARS = Array.from({ length: 12 }, (_, i) => {
  const year = 2015 + i;
  return { value: String(year), label: String(year) };
});

/**
 * Trim variants keyed by "make-model".
 */
const _variants = {
  "maruti-suzuki-alto": ["Std", "LXi", "VXi", "VXi+"],
  "maruti-suzuki-swift": ["LXi", "VXi", "ZXi", "ZXi+"],
  "maruti-suzuki-baleno": ["Sigma", "Delta", "Zeta", "Alpha"],
  "maruti-suzuki-dzire": ["LXi", "VXi", "ZXi", "ZXi+"],
  "maruti-suzuki-ertiga": ["LXi", "VXi", "ZXi", "ZXi+"],
  "maruti-suzuki-brezza": ["LXi", "VXi", "ZXi", "ZXi+"],
  "maruti-suzuki-wagonr": ["LXi", "VXi", "ZXi"],
  "maruti-suzuki-s-presso": ["Std", "LXi", "VXi"],
  "maruti-suzuki-ignis": ["Sigma", "Delta", "Zeta", "Alpha"],
  "maruti-suzuki-ciaz": ["Sigma", "Delta", "Zeta", "Alpha"],
  "maruti-suzuki-xl6": ["Delta", "Zeta", "Alpha"],
  "maruti-suzuki-grand-vitara": ["Sigma", "Delta", "Zeta", "Alpha"],
  "maruti-suzuki-fronx": ["Sigma", "Delta", "Zeta", "Alpha"],
  "maruti-suzuki-jimny": ["Zeta", "Alpha"],
  "maruti-suzuki-invicto": ["Zeta", "Alpha"],

  "hyundai-i10": ["Era", "Magna", "Sportz", "Asta"],
  "hyundai-i20": ["Magna", "Sportz", "Asta", "N-Line"],
  "hyundai-creta": ["E", "EX", "S", "SX", "SX+"],
  "hyundai-venue": ["E", "S", "SX", "SX+"],
  "hyundai-verna": ["S", "SX", "SX+"],
  "hyundai-tucson": ["E", "GL", "GLS", "Platinum"],
  "hyundai-elantra": ["S", "SX", "SX+"],
  "hyundai-aura": ["E", "Magna", "Sportz", "Asta"],
  "hyundai-exter": ["E", "EX", "S", "SX", "SX+"],
  "hyundai-alcazar": ["E", "EX", "S", "SX", "SX+"],
  "hyundai-ioniq": ["RWD", "AWD"],

  "tata-tiago": ["XE", "XT", "XZ", "XZ+"],
  "tata-altroz": ["XE", "XT", "XZ", "XZ+"],
  "tata-nexon": ["XE", "XM", "XZ", "XZ+"],
  "tata-harrier": ["XE", "XM", "XZ", "XZ+"],
  "tata-safari": ["XE", "XM", "XZ", "XZ+"],
  "tata-punch": ["Pure", "Adventure", "Accomplished", "Creative"],
  "tata-tigor": ["XE", "XT", "XZ", "XZ+"],
  "tata-curvv": ["Smart", "Pure", "Creative", "Accomplished"],

  "toyota-fortuner": ["2.4 MT", "2.4 AT", "2.8 AT 4x4", "Legender"],
  "toyota-innova": ["G", "GX", "VX", "ZX"],
  "toyota-glansa": ["G", "G+"],
  "toyota-urban-cruiser": ["S", "G", "V"],
  "toyota-camry": ["Hybrid"],
  "toyota-hycross": ["G", "GX", "VX", "ZX"],
  "toyota-vellfire": ["Luxury"],
  "toyota-rumion": ["S", "G", "V"],
  "toyota-taisor": ["S", "G", "V"],

  "honda-city": ["S", "V", "VX", "ZX"],
  "honda-amaze": ["S", "V", "VX"],
  "honda-jazz": ["V", "VX"],
  "honda-civic": ["V", "VX", "ZX"],
  "honda-crv": ["V", "VX"],
  "honda-wrv": ["S", "V", "VX"],
  "honda-elevate": ["S", "V", "VX", "ZX"],

  "mahindra-scorpio": ["S", "S5", "S7", "S9", "S11", "Z8", "Z8L"],
  "mahindra-xuv700": ["MX", "AX3", "AX5", "AX7"],
  "mahindra-thar": ["AX", "LX", "AX Option"],
  "mahindra-bolero": ["B6", "B6+"],
  "mahindra-xuv300": ["W4", "W6", "W8", "W10"],
  "mahindra-marazzo": ["M2", "M4", "M6", "M8"],
  "mahindra-alturas": ["4X2", "4X4"],

  "kia-seltos": ["HTE", "HTK", "HTK+", "HTX", "GT Line"],
  "kia-sonet": ["HTE", "HTK", "HTK+", "HTX", "GT Line"],
  "kia-carnival": ["Premium", "Prestige", "Limited", "Platinum"],
  "kia-ev6": ["RWD", "AWD", "GT Line"],
  "kia-carens": ["Premium", "Prestige", "Prestige+", "Luxury", "Luxury+"],
  "kia-syros": ["HTE", "HTK", "HTK+", "HTX"],

  "volkswagen-polo": ["Trendline", "Comfortline", "Highline", "GT"],
  "volkswagen-vento": ["Trendline", "Comfortline", "Highline"],
  "volkswagen-taigun": ["Comfortline", "Highline", "GT"],
  "volkswagen-tiguan": ["Comfortline", "Highline", "Elegance"],
  "volkswagen-virtus": ["Comfortline", "Highline", "GT"],

  "renault-kwid": ["RXE", "RXL", "RXT", "Climber"],
  "renault-triber": ["RXE", "RXL", "RXT", "RXT+"],
  "renault-kiger": ["RXE", "RXL", "RXT", "RXT+"],
  "renault-duster": ["RXE", "RXL", "RXT", "RXZ"],
  "renault-captur": ["RXE", "RXL", "RXT"],

  "ford-ecosport": ["Ambiente", "Trend", "Titanium", "S"],
  "ford-endeavour": ["Ambiente", "Trend", "Titanium", "Sport"],
  "ford-figo": ["Ambiente", "Trend", "Titanium"],
  "ford-aspire": ["Ambiente", "Trend", "Titanium"],
  "ford-mustang": ["GT", "Mach 1", "Dark Horse"],
  "ford-freestyle": ["Ambiente", "Trend", "Titanium"],

  "mg-hector": ["Style", "Super", "Smart", "Sharp"],
  "mg-zs-ev": ["Excite", "Exclusive"],
  "mg-gloster": ["Super", "Smart", "Sharp", "Savvy"],
  "mg-astor": ["Style", "Super", "Smart", "Sharp"],
  "mg-comet": ["Excite", "Exclusive"],
  "mg-windsor": ["Excite", "Exclusive"],

  "nissan-magnite": ["Pure", "XL", "XV", "XV+"],
  "nissan-terrano": ["XL", "XV", "XVL"],
  "nissan-sunny": ["XL", "XV"],
  "nissan-kicks": ["XL", "XV", "XVL"],
  "nissan-micra": ["XE", "XL", "XV"],
};

export function getVariants(make, model) {
  const key = `${make}-${model}`;
  const list = _variants[key];
  if (!list) return [{ value: "standard", label: "Standard" }];
  return list.map((v) => ({ value: v.toLowerCase().replace(/\s+/g, "-"), label: v }));
}

/**
 * Convert a variant label to a value slug (since _variants uses labels).
 */
function variantToValue(label) {
  return label.toLowerCase().replace(/\s+/g, "-");
}

/**
 * Build the full variants map in the standard { value, label } format.
 */
export const VEHICLE_VARIANTS = {};
for (const [key, labels] of Object.entries(_variants)) {
  VEHICLE_VARIANTS[key] = labels.map((label) => ({
    value: variantToValue(label),
    label,
  }));
}
