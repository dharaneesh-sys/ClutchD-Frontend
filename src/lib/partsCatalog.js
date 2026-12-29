/**
 * Client-side parts taxonomy for the storefront.
 *
 * The backend only exposes two broad categories (Accessories / Spare Parts),
 * which is too coarse for a real parts store. Products are grouped here by
 * what they actually are, using their name/description/brand, so the store can
 * show category-by-category rows without inventing products or prices.
 */

export const PARTS_CATEGORIES = [
  {
    slug: "braking",
    name: "Braking",
    description: "Pads, shoes, discs and clutch parts",
    icon: "brake-parts",
    keywords: ["brake", "pad", "shoe", "disc", "caliper", "clutch"],
  },
  {
    slug: "care",
    name: "Care & Fluids",
    description: "Engine oils, cleaners and maintenance",
    icon: "filters",
    keywords: ["oil", "clean", "shine", "fluid", "lubricant", "polish", "care"],
  },
  {
    slug: "electrical",
    name: "Electrical & Lighting",
    description: "Batteries, bulbs, horns and locks",
    icon: "electrical",
    keywords: ["battery", "bulb", "light", "buzzer", "horn", "lock", "wiring", "electrical"],
  },
  {
    slug: "drive",
    name: "Drive & Transmission",
    description: "Belts, rollers, chains and CVT parts",
    icon: "suspension",
    keywords: ["belt", "roller", "chain", "cvt", "drive", "transmission", "sprocket"],
  },
  {
    slug: "engine",
    name: "Engine & Ignition",
    description: "Spark plugs, filters and engine components",
    icon: "engine-parts",
    keywords: ["spark", "plug", "engine", "filter", "gasket", "piston", "ignition", "cap"],
  },
  {
    slug: "body",
    name: "Body & Accessories",
    description: "Wheels, mirrors, styling and interior",
    icon: "accessories",
    keywords: ["wheel", "mirror", "body", "cover", "mat", "seat", "accessor", "alloy"],
  },
];

export const MORE_PARTS = {
  slug: "more-parts",
  name: "More Parts",
  description: "Everything else in the catalog",
  icon: "spare-parts",
  keywords: [],
};

const ALL_CATEGORIES = [...PARTS_CATEGORIES, MORE_PARTS];

const normalize = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Product text used for classification. */
function productText(product) {
  return normalize(
    [
      product?.name,
      product?.description,
      product?.brand,
      product?.category,
    ]
      .filter(Boolean)
      .join(" "),
  );
}

/**
 * Classify a product into one of the storefront categories.
 * Highest keyword match wins; ties keep the earlier (more specific) category.
 */
export function categorizeProduct(product) {
  const text = productText(product);
  if (!text) return MORE_PARTS.slug;

  let best = { slug: MORE_PARTS.slug, score: 0 };
  for (const category of PARTS_CATEGORIES) {
    let score = 0;
    for (const keyword of category.keywords) {
      if (text.includes(keyword)) score += 1;
    }
    if (score > best.score) best = { slug: category.slug, score };
  }
  return best.slug;
}

export function getCategoryMeta(slug) {
  return ALL_CATEGORIES.find((category) => category.slug === slug) || null;
}

/** Products belonging to a storefront category. */
export function getCategoryProducts(products, slug) {
  if (!Array.isArray(products)) return [];
  if (slug === MORE_PARTS.slug) {
    return products.filter((product) => categorizeProduct(product) === MORE_PARTS.slug);
  }
  return products.filter((product) => categorizeProduct(product) === slug);
}

/** Category list with live counts, ordered for the storefront. */
export function getCategoryCounts(products) {
  const list = Array.isArray(products) ? products : [];
  return ALL_CATEGORIES.map((category) => ({
    ...category,
    productCount: list.filter((product) => categorizeProduct(product) === category.slug).length,
  })).filter((category) => category.productCount > 0);
}

/** Unique brands present in the catalog, most-stocked first. */
export function getBrands(products, limit = 10) {
  const counts = new Map();
  for (const product of Array.isArray(products) ? products : []) {
    const brand = String(product?.brand || "").trim();
    if (!brand) continue;
    counts.set(brand, (counts.get(brand) || 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([name, count]) => ({ name, count }));
}

/** Newest products first (the API returns created_at). */
export function sortNewest(products) {
  return [...(Array.isArray(products) ? products : [])].sort(
    (a, b) => new Date(b?.createdAt || 0) - new Date(a?.createdAt || 0),
  );
}

/** In-stock products first, then newest. */
export function sortAvailable(products) {
  return [...(Array.isArray(products) ? products : [])].sort((a, b) => {
    const stock = Number(Boolean(b?.availability)) - Number(Boolean(a?.availability));
    if (stock !== 0) return stock;
    return new Date(b?.createdAt || 0) - new Date(a?.createdAt || 0);
  });
}
