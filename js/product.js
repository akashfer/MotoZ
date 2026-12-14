function formatPrice(value) {
  return `${value.toLocaleString("en-LK")} LKR`;
}

function getProductId() {
  const params = new URLSearchParams(window.location.search);
  return params.get("id");
}

async function renderProduct() {
  if (window.PRODUCTS_READY) {
    await window.PRODUCTS_READY;
  }

  if (window.PRODUCTS_ERROR) {
    renderProductsLoadError(document.getElementById("productView"));
    return;
  }

  const match = findGroupByProductId(getProductId());

  if (!match) {
    document.getElementById("productView").innerHTML =
      "<div class=\"empty-state\"><p>Product not found.</p><a class=\"btn\" href=\"index.html#shop\">Browse Products</a></div>";
    return;
  }

  const { group } = match;
  let current = match.index;
  const hasVariants = group.variants.length > 1;

  const addButton = document.getElementById("addToCartButton");
  const addButtonHtml = addButton.innerHTML;
  const colorRow = document.getElementById("colorRow");
  const colorName = document.getElementById("colorName");
  const swatches = document.getElementById("colorSwatches");
  const media = document.getElementById("mainMedia");

  document.getElementById("productName").textContent = group.name;
  document.getElementById("productCategory").textContent = group.category || "";

  if (group.fits.length) {
    const chips = document.getElementById("fitsChips");
    group.fits.forEach(fit => {
      const chip = document.createElement("span");
      chip.className = isUniversalFit(fit) ? "fit-chip fit-chip--universal" : "fit-chip";
      chip.textContent = isUniversalFit(fit) ? "Universal - fits most bikes" : fit;
      chips.appendChild(chip);
    });
    document.getElementById("fitsRow").hidden = false;
  }

  const breadcrumb = document.getElementById("breadcrumb");
  const crumb = document.createElement("span");
  crumb.textContent = group.name;
  breadcrumb.appendChild(crumb);
  document.getElementById("prevVariant").hidden = !hasVariants;
  document.getElementById("nextVariant").hidden = !hasVariants;
  colorRow.style.display = hasVariants || group.variants[0].color ? "" : "none";

  const show = index => {
    const total = group.variants.length;
    current = (index + total) % total;
    const variant = group.variants[current];

    renderPrice(document.getElementById("productPrice"), variant);
    renderSaleBadge(document.getElementById("saleBadge"), variant);
    document.title = `${group.name}${variant.color ? ` - ${variant.color}` : ""} | MotoZ`;
    colorName.textContent = variant.color || "";
    renderSwatches(swatches, group, current, show);

    const stock = document.getElementById("productStock");
    stock.textContent = variant.in_stock ? "In Stock" : "Out of Stock";
    stock.className = `stock-badge ${variant.in_stock ? "in" : "out"}`;

    setCartButtonState(addButton, variant, addButtonHtml);

    setMainImage(variant.images[0]);
    renderGallery(variant.images);

    // Keep the URL pointing at the selected color so shared links open it.
    history.replaceState(null, "", `?id=${encodeURIComponent(variant.id)}`);
    recordRecentlyViewed(variant.id);
  };

  if (hasVariants) {
    document.getElementById("prevVariant").addEventListener("click", () => show(current - 1));
    document.getElementById("nextVariant").addEventListener("click", () => show(current + 1));
    attachSwipe(media, () => show(current + 1), () => show(current - 1));
  }

  addButton.addEventListener("click", () => {
    const variant = group.variants[current];
    if (!variant.in_stock) {
      requestRestockNotice(group.name, variant);
      return;
    }
    const quantity = Number(document.getElementById("quantityInput").value);

    if (Number.isNaN(quantity) || quantity <= 0) {
      showToast("Please enter a valid quantity.", "error");
      return;
    }

    addToCart({
      productId: variant.id,
      name: group.name,
      price: variant.price,
      color: variant.color || "Default",
      quantity,
      image: variant.images[0],
      oldPrice: getSaleInfo(variant)?.oldPrice || 0
    });

    showToast(`${quantity} × ${variantTitle(group.name, variant)} added to cart`);
  });

  setProductSeo(group);
  recordRecentlyViewed(group.variants[current].id);
  setupShare(group, () => group.variants[current]);
  renderRelated(group);
  renderRecentlyViewed(group);
  show(current);
}

const PLACEHOLDER_DESCRIPTION = /^sample description$/i;

// Search engines: one canonical page per product (its first color), a real
// meta description, and Product data with a price/stock offer per color.
function setProductSeo(group) {
  const canonicalId = group.variants[0].id;
  const origin = location.origin;
  const pageUrl = id => `${origin}/product.html?id=${encodeURIComponent(id)}`;
  const absolute = src => new URL(getFullImageUrl(src), location.href).href;

  const ownDescription = group.variants
    .map(variant => variant.description)
    .find(text => text && !PLACEHOLDER_DESCRIPTION.test(text));
  const colors = group.variants.map(variant => variant.color).filter(Boolean);
  const prices = group.variants.map(variant => variant.price);
  const description = ownDescription || [
    `Buy ${group.name}`,
    colors.length > 1 ? ` in ${colors.length} colors` : "",
    ` at MotoZ. From ${formatLkr(Math.min(...prices))}`,
    group.fits.length ? `, fits ${fitsSummary(group.fits, 3)}` : "",
    ". Island-wide delivery in Sri Lanka, order on WhatsApp."
  ].join("");

  document.getElementById("canonicalLink").href = pageUrl(canonicalId);
  document.querySelector('meta[name="description"]').content = description;

  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: group.name,
    description,
    sku: String(canonicalId),
    category: group.category || undefined,
    image: Array.from(new Set(group.variants.map(variant => absolute(variant.images[0])))),
    offers: group.variants.map(variant => ({
      "@type": "Offer",
      name: variant.color || group.name,
      price: variant.price,
      priceCurrency: "LKR",
      availability: variant.in_stock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url: pageUrl(variant.id)
    }))
  };

  const script = document.createElement("script");
  script.type = "application/ld+json";
  script.textContent = JSON.stringify(data);
  document.head.appendChild(script);
}

function setupShare(group, getVariant) {
  const button = document.getElementById("shareButton");
  const menu = document.getElementById("shareMenu");

  const shareData = () => {
    const variant = getVariant();
    const url = productShareUrl(variant.id);
    const text = `${variantTitle(group.name, variant)} - ${formatLkr(variant.price)} at MotoZ`;
    return { url, text };
  };

  const closeMenu = () => {
    menu.hidden = true;
    button.setAttribute("aria-expanded", "false");
  };

  button.addEventListener("click", async () => {
    const { url, text } = shareData();

    // Phones: the native share sheet already lists WhatsApp, Facebook, etc.
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title: group.name, text, url });
      } catch (err) {
        // Share sheet closed - nothing to do.
      }
      return;
    }

    document.getElementById("shareWhatsapp").href =
      `https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`;
    document.getElementById("shareFacebook").href =
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
    menu.hidden = !menu.hidden;
    button.setAttribute("aria-expanded", String(!menu.hidden));
  });

  document.getElementById("shareCopy").addEventListener("click", async () => {
    const { url } = shareData();
    try {
      await navigator.clipboard.writeText(url);
      showToast("Link copied");
    } catch (err) {
      showToast("Couldn't copy - long-press the address bar instead", "error");
    }
    closeMenu();
  });

  menu.querySelectorAll("a").forEach(link => link.addEventListener("click", closeMenu));
  document.addEventListener("click", event => {
    if (!event.target.closest(".share")) closeMenu();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeMenu();
  });
}

const RELATED_COUNT = 4;

// Same category first, then parts for the same bikes, then anything else;
// in-stock items before sold-out ones within each tier.
function renderRelated(group) {
  const section = document.getElementById("relatedSection");
  const container = document.getElementById("relatedProducts");
  if (!section || !container) return;

  const sharesBike = other =>
    other.fits.some(fit => !isUniversalFit(fit) && group.fits.some(own => own.toLowerCase() === fit.toLowerCase()));
  const score = other =>
    (other.category === group.category ? 4 : 0) +
    (sharesBike(other) ? 2 : 0) +
    (other.variants.some(variant => variant.in_stock) ? 1 : 0);

  const related = window.PRODUCT_GROUPS
    .filter(other => other !== group)
    .map((other, index) => ({ other, index, score: score(other) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, RELATED_COUNT)
    .map(item => item.other);

  if (!related.length) return;
  related.forEach(other => container.appendChild(createProductCard(other)));
  section.hidden = false;
}

document.addEventListener("DOMContentLoaded", renderProduct);
