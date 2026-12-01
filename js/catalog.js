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
    </div>
    <h3>${group.name}</h3>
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
    price.textContent = formatPrice(variant.price);
    stock.textContent = variant.in_stock ? "In Stock" : "Out of Stock";
    stock.className = `stock-badge ${variant.in_stock ? "in" : "out"}`;
    viewLink.href = `product.html?id=${variant.id}`;
    addButton.disabled = !variant.in_stock;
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
    if (!variant.in_stock) return;

    addToCart({
      productId: variant.id,
      name: group.name,
      price: variant.price,
      color: variant.color || "Default",
      quantity: 1,
      image: variant.images[0]
    });
    showToast(`${group.name}${variant.color ? ` (${variant.color})` : ""} added to cart`);

    addButton.textContent = "Added ✓";
    addButton.disabled = true;
    setTimeout(() => {
      addButton.innerHTML = addButtonHtml;
      addButton.disabled = !group.variants[current].in_stock;
    }, 1200);
  });

  show(current);
  return card;
}

function renderProducts(container, groups) {
  container.innerHTML = "";
  if (!groups.length) {
    container.innerHTML = `<div class="empty-state products__empty">No products match your search.</div>`;
    return;
  }
  groups.forEach(group => container.appendChild(createProductCard(group)));
}

function buildCategoryTabs(container, categories, onSelect) {
  container.innerHTML = "";
  categories.forEach(category => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tab";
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

async function renderCatalog() {
  const container = document.getElementById("productContainer");
  const searchInput = document.getElementById("searchInput");
  const tabsContainer = document.getElementById("categoryTabs");
  if (!container) return;

  if (window.PRODUCTS_READY) {
    await window.PRODUCTS_READY;
  }

  const categories = [
    "All",
    ...Array.from(new Set(window.PRODUCT_GROUPS.map(normalizeCategory))).sort()
  ];

  let activeCategory = "All";
  let searchTerm = "";

  const applyFilters = () => {
    const term = searchTerm.toLowerCase();
    const filtered = window.PRODUCT_GROUPS.filter(group => {
      const category = normalizeCategory(group);
      const matchesCategory = activeCategory === "All" || category === activeCategory;
      const variantText = group.variants
        .map(variant => `${variant.name} ${variant.color} ${variant.description}`)
        .join(" ");
      const haystack = `${group.name} ${group.category || ""} ${variantText}`.toLowerCase();
      const matchesSearch = !term || haystack.includes(term);
      return matchesCategory && matchesSearch;
    });

    renderProducts(container, filtered);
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

  if (searchInput) {
    searchInput.addEventListener("input", event => {
      searchTerm = event.target.value.trim();
      applyFilters();
    });
  }

  applyFilters();
}

document.addEventListener("DOMContentLoaded", renderCatalog);

