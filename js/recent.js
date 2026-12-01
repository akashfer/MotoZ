const RECENT_KEY = "motoz_recently_viewed";
const RECENT_LIMIT = 10;

function readRecentIds() {
  try {
    const ids = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(ids) ? ids : [];
  } catch (err) {
    return [];
  }
}

// Newest first, one entry per product (the last color the customer looked at).
function recordRecentlyViewed(productId) {
  const match = findGroupByProductId(productId);
  if (!match) return;
  const sameGroup = id => {
    const other = findGroupByProductId(id);
    return other && other.group === match.group;
  };
  const ids = [productId, ...readRecentIds().filter(id => !sameGroup(id))].slice(0, RECENT_LIMIT);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(ids));
  } catch (err) {
    // Not remembered - nothing else depends on it.
  }
}

function createRecentCard(group, variant) {
  const card = document.createElement("a");
  card.className = "recent-card";
  card.href = `product.html?id=${encodeURIComponent(variant.id)}`;

  const img = document.createElement("img");
  img.alt = group.name;
  img.loading = "lazy";
  img.decoding = "async";
  setProductImage(img, variant.images[0], "thumb");

  const name = document.createElement("span");
  name.className = "recent-card__name";
  name.textContent = variantTitle(group.name, variant);

  const price = document.createElement("span");
  price.className = "price recent-card__price";
  renderPrice(price, variant);

  card.append(img, name, price);
  return card;
}

// excludeGroup: the product currently open, which shouldn't list itself.
async function renderRecentlyViewed(excludeGroup) {
  const section = document.getElementById("recentSection");
  const row = document.getElementById("recentProducts");
  if (!section || !row) return;

  if (window.PRODUCTS_READY) {
    await window.PRODUCTS_READY;
  }

  const items = readRecentIds()
    .map(id => findGroupByProductId(id))
    .filter(match => match && match.group !== excludeGroup);
  if (!items.length) return;

  row.innerHTML = "";
  items.forEach(({ group, index }) => row.appendChild(createRecentCard(group, group.variants[index])));
  section.hidden = false;
}

document.addEventListener("DOMContentLoaded", () => {
  // The product page calls renderRecentlyViewed itself, after recording.
  if (!document.getElementById("productView")) renderRecentlyViewed(null);
});
