function formatPrice(value) {
  return `${value.toLocaleString("en-LK")} LKR`;
}

function normalizeCategory(product) {
  const raw = (product.category || "").trim();
  return raw || "Other";
}

function createProductCard(group) {
  const card = document.createElement("div");
  card.className = "card";
  const hasVariants = group.variants.length > 1;

  card.innerHTML = `
    <div class="variant-media">
      <img class="zoomable" data-lightbox="true" alt="${group.name}" loading="lazy" decoding="async" width="520" height="520">
      ${hasVariants ? `
        <button type="button" class="variant-nav prev" aria-label="Previous color">&#8249;</button>
        <button type="button" class="variant-nav next" aria-label="Next color">&#8250;</button>
        <span class="variant-count"></span>
      ` : ""}
      <span class="sale-badge" hidden></span>
    </div>
    <h3>${group.name}</h3>
    ${group.fits.length ? `<div class="card-fits" title="Fits: ${group.fits.join(", ")}">Fits: ${fitsSummary(group.fits)}</div>` : ""}
    <div class="swatches"></div>
    ${hasVariants ? `<div class="variant-label"></div>` : ""}
    <div class="price"></div>
    <span class="stock-badge"></span>
    <div class="card-actions">
      <a class="btn view-product">View Product</a>
      <button class="btn secondary add-to-cart"><span class="cart-icon">🛒</span> Add to Cart</button>
    </div>
  `;

  const media = card.querySelector(".variant-media");
  const image = media.querySelector("img");
  const swatches = card.querySelector(".swatches");
  const label = card.querySelector(".variant-label");
  const count = card.querySelector(".variant-count");
  const price = card.querySelector(".price");
  const saleBadge = card.querySelector(".sale-badge");
  const stock = card.querySelector(".stock-badge");
  const viewLink = card.querySelector(".view-product");
  const addButton = card.querySelector(".add-to-cart");
  const addButtonHtml = addButton.innerHTML;

  let current = defaultVariantIndex(group);

  const show = index => {
    const total = group.variants.length;
    current = (index + total) % total;
    const variant = group.variants[current];

    setProductImage(image, variant.images[0], "thumb");
    renderPrice(price, variant);
    renderSaleBadge(saleBadge, variant);
    stock.textContent = variant.in_stock ? "In Stock" : "Out of Stock";
    stock.className = `stock-badge ${variant.in_stock ? "in" : "out"}`;
    viewLink.href = `product.html?id=${variant.id}`;
    setCartButtonState(addButton, variant, addButtonHtml);
    if (label) label.textContent = variantLabel(variant);
    if (count) count.textContent = `${current + 1} / ${total}`;
    renderSwatches(swatches, group, current, show);
  };

  if (hasVariants) {
    media.querySelector(".prev").addEventListener("click", () => show(current - 1));
    media.querySelector(".next").addEventListener("click", () => show(current + 1));
    attachSwipe(media, () => show(current + 1), () => show(current - 1));
  }

  addButton.addEventListener("click", () => {
    const variant = group.variants[current];
    if (!variant.in_stock) {
      requestRestockNotice(group.name, variant);
      return;
    }

    addToCart({
      productId: variant.id,
      name: group.name,
      price: variant.price,
      color: variant.color || "Default",
      quantity: 1,
      image: variant.images[0],
      oldPrice: getSaleInfo(variant)?.oldPrice || 0
    });
    showToast(`${variantTitle(group.name, variant)} added to cart`);

    addButton.textContent = "Added ✓";
    addButton.disabled = true;
    setTimeout(() => setCartButtonState(addButton, group.variants[current], addButtonHtml), 1200);
  });

  show(current);
  return card;
}

function renderProducts(container, groups, activeBike, clearBike) {
  container.innerHTML = "";
  if (!groups.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state products__empty";
    const message = document.createElement("p");
    message.textContent = activeBike
      ? `No matching products for ${activeBike}.`
      : "No products match your filters.";
    empty.appendChild(message);
    if (activeBike) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn";
      button.textContent = "Show all bikes";
      button.addEventListener("click", clearBike);
      empty.appendChild(button);
    }
    container.appendChild(empty);
    return;
  }
  groups.forEach(group => container.appendChild(createProductCard(group)));
}

const SALE_TAB = "On Sale";

// Sort by the price shown on the card (its default color). "featured" keeps
// the sheet's order.
function sortGroups(groups, mode) {
  if (mode === "featured") return groups;
  const priceOf = group => group.variants[defaultVariantIndex(group)].price;
  const direction = mode === "price-desc" ? -1 : 1;
  return groups
    .map((group, index) => ({ group, index }))
    .sort((a, b) => direction * (priceOf(a.group) - priceOf(b.group)) || a.index - b.index)
    .map(item => item.group);
}
const BIKE_KEY = "motoz_my_bike";

function buildCategoryTabs(container, categories, onSelect) {
  container.innerHTML = "";
  categories.forEach(category => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = category === SALE_TAB ? "tab tab--sale" : "tab";
    button.textContent = category;
    button.dataset.category = category;
    button.addEventListener("click", () => onSelect(category));
    container.appendChild(button);
  });
}

function setActiveTab(container, category) {
  container.querySelectorAll(".tab").forEach(tab => {
    tab.classList.toggle("active", tab.dataset.category === category);
  });
}

// Fills the "My bike" dropdown from the sheet's fits column (Universal is not
// a bike to pick). Returns the remembered bike, or "" for all bikes.
function setupBikeFilter(groups, onChange) {
  const wrapper = document.getElementById("bikeFilter");
  const select = document.getElementById("bikeSelect");
  if (!wrapper || !select) return "";

  const bikes = new Map();
  groups.forEach(group => group.fits.forEach(fit => {
    if (!isUniversalFit(fit) && !bikes.has(fit.toLowerCase())) bikes.set(fit.toLowerCase(), fit);
  }));
  if (!bikes.size) return "";

  const sorted = Array.from(bikes.values()).sort((a, b) => a.localeCompare(b));
  select.innerHTML = `<option value="">All bikes</option>`;
  sorted.forEach(bike => {
    const option = document.createElement("option");
    option.value = bike;
    option.textContent = bike;
    select.appendChild(option);
  });

  let saved = "";
  try {
    saved = localStorage.getItem(BIKE_KEY) || "";
  } catch (err) {
    saved = "";
  }
  if (!sorted.includes(saved)) saved = "";
  select.value = saved;
  wrapper.hidden = false;

  select.addEventListener("change", () => {
    try {
      localStorage.setItem(BIKE_KEY, select.value);
    } catch (err) {
      // Not remembered - filter still applies for this visit.
    }
    onChange(select.value);
  });

  return saved;
}

async function renderCatalog() {
  const container = document.getElementById("productContainer");
  const searchInput = document.getElementById("searchInput");
  const tabsContainer = document.getElementById("categoryTabs");
  if (!container) return;

  if (window.PRODUCTS_READY) {
    await window.PRODUCTS_READY;
  }

  if (window.PRODUCTS_ERROR) {
    renderProductsLoadError(container);
    return;
  }

  const groups = window.PRODUCT_GROUPS;
  const categories = [
    "All",
    ...(groups.some(group => group.onSale) ? [SALE_TAB] : []),
    ...Array.from(new Set(groups.map(normalizeCategory))).sort()
  ];

  let activeCategory = "All";
  let searchTerm = "";
  let sortMode = "featured";
  let activeBike = setupBikeFilter(groups, bike => {
    activeBike = bike;
    applyFilters();
  });

  const applyFilters = () => {
    const term = searchTerm.toLowerCase();
    const filtered = groups.filter(group => {
      const category = normalizeCategory(group);
      const matchesCategory =
        activeCategory === "All" ||
        (activeCategory === SALE_TAB ? group.onSale : category === activeCategory);
      const variantText = group.variants
        .map(variant => `${variant.name} ${variant.color} ${variant.description}`)
        .join(" ");
      const haystack = `${group.name} ${group.category || ""} ${group.fits.join(" ")} ${variantText}`.toLowerCase();
      const matchesSearch = !term || haystack.includes(term);
      return matchesCategory && matchesSearch && groupFitsBike(group, activeBike);
    });

    renderProducts(container, sortGroups(filtered, sortMode), activeBike, () => {
      const select = document.getElementById("bikeSelect");
      select.value = "";
      select.dispatchEvent(new Event("change"));
    });
    const count = document.getElementById("productCount");
    if (count) count.textContent = `${filtered.length} item${filtered.length === 1 ? "" : "s"}`;
    if (tabsContainer) {
      setActiveTab(tabsContainer, activeCategory);
    }
  };

  if (tabsContainer) {
    buildCategoryTabs(tabsContainer, categories, category => {
      activeCategory = category;
      applyFilters();
    });
    setActiveTab(tabsContainer, activeCategory);
  }

  const sortSelect = document.getElementById("sortSelect");
  if (sortSelect) {
    sortSelect.addEventListener("change", () => {
      sortMode = sortSelect.value;
      applyFilters();
    });
  }

  if (searchInput) {
    searchInput.addEventListener("input", event => {
      searchTerm = event.target.value.trim();
      applyFilters();
    });
  }

  applyFilters();
}

document.addEventListener("DOMContentLoaded", renderCatalog);

