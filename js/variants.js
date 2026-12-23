const SWATCH_COLORS = {
  black: "#111111",
  white: "#f5f5f5",
  red: "#d32f2f",
  blue: "#1e5bd8",
  green: "#2e9d4a",
  yellow: "#f5c400",
  orange: "#f57c00",
  pink: "#e91e8c",
  purple: "#7b3fbf",
  ash: "#9e9e9e",
  grey: "#9e9e9e",
  gray: "#9e9e9e",
  silver: "#c0c0c0",
  gold: "#d4af37",
  brown: "#795548"
};

function variantLabel(variant) {
  return variant.color || variant.name;
}

// "Black / Red bars" -> half black, half red. Unknown names -> null (text chip).
function swatchBackground(label) {
  const words = String(label || "").toLowerCase().match(/[a-z]+/g) || [];
  const colors = words.map(word => SWATCH_COLORS[word]).filter(Boolean);
  if (!colors.length) return null;
  if (colors.length === 1) return colors[0];
  return `linear-gradient(135deg, ${colors[0]} 50%, ${colors[1]} 50%)`;
}

function renderSwatches(container, group, activeIndex, onSelect) {
  container.innerHTML = "";
  if (group.variants.length < 2) return;

  group.variants.forEach((variant, index) => {
    const label = variantLabel(variant);
    const background = swatchBackground(label);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "swatch";
    button.title = variant.in_stock ? label : `${label} (Out of Stock)`;
    button.setAttribute("aria-label", button.title);
    button.classList.toggle("active", index === activeIndex);
    button.classList.toggle("is-out", !variant.in_stock);

    if (background) {
      button.style.background = background;
    } else {
      button.classList.add("swatch--text");
      button.textContent = label;
    }

    button.addEventListener("click", () => onSelect(index));
    container.appendChild(button);
  });
}

function defaultVariantIndex(group) {
  const index = group.variants.findIndex(variant => variant.in_stock);
  return index === -1 ? 0 : index;
}

// Horizontal swipe on touch screens. Swallows the click that follows a swipe so
// the lightbox doesn't open by accident.
function attachSwipe(element, onNext, onPrev) {
  let startX = 0;
  let startY = 0;
  let swipedAt = 0;

  element.addEventListener("touchstart", event => {
    startX = event.touches[0].clientX;
    startY = event.touches[0].clientY;
  }, { passive: true });

  element.addEventListener("touchend", event => {
    const dx = event.changedTouches[0].clientX - startX;
    const dy = event.changedTouches[0].clientY - startY;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
    swipedAt = Date.now();
    if (dx < 0) onNext();
    else onPrev();
  });

  element.addEventListener("click", event => {
    if (Date.now() - swipedAt < 400) {
      event.stopPropagation();
      event.preventDefault();
    }
  });
}

function formatLkr(value) {
  return `${value.toLocaleString("en-LK")} LKR`;
}

// Current price, plus the crossed-out old price when the item is on sale.
function renderPrice(element, variant) {
  const sale = getSaleInfo(variant);
  element.innerHTML = "";
  const now = document.createElement("span");
  now.className = "price-now";
  now.textContent = formatLkr(variant.price);
  element.appendChild(now);
  if (sale) {
    const old = document.createElement("s");
    old.className = "price-old";
    old.textContent = formatLkr(sale.oldPrice);
    element.appendChild(old);
  }
}

function renderSaleBadge(element, variant) {
  const sale = getSaleInfo(variant);
  element.hidden = !sale;
  element.textContent = sale ? `Save ${formatLkr(sale.oldPrice - variant.price)}` : "";
}

function fitsSummary(fits, max = 2) {
  if (!fits.length) return "";
  if (fits.some(isUniversalFit)) return "Universal fit";
  const shown = fits.slice(0, max).join(", ");
  return fits.length > max ? `${shown} +${fits.length - max} more` : shown;
}

// Short /p/<id> links go through api/share.js so WhatsApp and Facebook show
// the product's own photo and price. Elsewhere (e.g. localhost) link directly.
function productShareUrl(productId) {
  const id = encodeURIComponent(productId);
  return /(^|\.)motoz\.store$|\.vercel\.app$/.test(location.hostname)
    ? `${location.origin}/p/${id}`
    : `${location.origin}/product.html?id=${id}`;
}

function variantTitle(groupName, variant) {
  return `${groupName}${variant.color ? ` (${variant.color})` : ""}`;
}

function requestRestockNotice(groupName, variant) {
  const message =
    `Hi MotoZ! Please let me know when this is back in stock:\n` +
    `${variantTitle(groupName, variant)}\n${productShareUrl(variant.id)}`;
  window.open(`https://wa.me/${getNextWhatsappPhone()}?text=${encodeURIComponent(message)}`, "_blank");
}

const NOTIFY_BUTTON_HTML = `<span class="cart-icon">🔔</span> Notify Me`;

// Add to Cart for in-stock colors, Notify Me (WhatsApp) for sold-out ones.
function setCartButtonState(button, variant, addHtml) {
  button.disabled = false;
  button.classList.toggle("notify", !variant.in_stock);
  button.innerHTML = variant.in_stock ? addHtml : NOTIFY_BUTTON_HTML;
}
