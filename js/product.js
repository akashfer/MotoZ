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

  const match = findGroupByProductId(getProductId());

  if (!match) {
    document.getElementById("productView").innerHTML =
      "<div class=\"empty-state\">Product not found.</div>";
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
  document.getElementById("prevVariant").hidden = !hasVariants;
  document.getElementById("nextVariant").hidden = !hasVariants;
  colorRow.style.display = hasVariants || group.variants[0].color ? "" : "none";

  const show = index => {
    const total = group.variants.length;
    current = (index + total) % total;
    const variant = group.variants[current];

    document.getElementById("productPrice").textContent = formatPrice(variant.price);
    document.title = `${group.name}${variant.color ? ` - ${variant.color}` : ""} | MotoZ`;
    colorName.textContent = variant.color || "";
    renderSwatches(swatches, group, current, show);

    addButton.disabled = !variant.in_stock;
    if (variant.in_stock) addButton.innerHTML = addButtonHtml;
    else addButton.textContent = "Out of Stock";

    setMainImage(variant.images[0]);
    renderGallery(variant.images);

    // Keep the URL pointing at the selected color so shared links open it.
    history.replaceState(null, "", `?id=${encodeURIComponent(variant.id)}`);
  };

  if (hasVariants) {
    document.getElementById("prevVariant").addEventListener("click", () => show(current - 1));
    document.getElementById("nextVariant").addEventListener("click", () => show(current + 1));
    attachSwipe(media, () => show(current + 1), () => show(current - 1));
  }

  addButton.addEventListener("click", () => {
    const variant = group.variants[current];
    const quantity = Number(document.getElementById("quantityInput").value);

    if (Number.isNaN(quantity) || quantity <= 0) {
      alert("Please enter a valid quantity.");
      return;
    }

    addToCart({
      productId: variant.id,
      name: group.name,
      price: variant.price,
      color: variant.color || "Default",
      quantity
    });

    alert("Added to cart.");
  });

  show(current);
}

document.addEventListener("DOMContentLoaded", renderProduct);
