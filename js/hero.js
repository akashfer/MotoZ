const HERO_SLIDE_COUNT = 8;
const HERO_INTERVAL_MS = 4000;

// Prefer items that come in several colors - they show off the store best.
function pickHeroGroups(groups) {
  return groups
    .filter(group => group.variants.some(variant => variant.in_stock))
    .sort((a, b) => b.variants.length - a.variants.length)
    .slice(0, HERO_SLIDE_COUNT);
}

function renderHeroStats(groups) {
  const stats = document.getElementById("heroStats");
  if (!stats || !groups.length) return;

  const colorOptions = groups
    .filter(group => group.variants.length > 1)
    .reduce((sum, group) => sum + group.variants.length, 0);
  const categories = new Set(groups.map(group => (group.category || "").trim().toLowerCase())).size;
  stats.innerHTML = `
    <div><strong>${groups.length}</strong><span>Products</span></div>
    <div><strong>${colorOptions}</strong><span>Color options</span></div>
    <div><strong>${categories}</strong><span>Categories</span></div>
  `;
}

async function renderHero() {
  const stage = document.getElementById("heroStage");
  const dots = document.getElementById("heroDots");
  if (!stage) return;

  if (window.PRODUCTS_READY) {
    await window.PRODUCTS_READY;
  }

  renderHeroStats(window.PRODUCT_GROUPS);
  const groups = pickHeroGroups(window.PRODUCT_GROUPS);
  if (!groups.length) {
    const showcase = document.getElementById("heroShowcase");
    if (showcase) showcase.hidden = true;
    return;
  }

  stage.innerHTML = "";
  dots.innerHTML = "";

  const slides = groups.map((group, index) => {
    const variant = group.variants[defaultVariantIndex(group)];
    const slide = document.createElement("a");
    slide.className = "hero-slide";
    slide.href = `product.html?id=${variant.id}`;
    slide.innerHTML = `
      <img alt="${group.name}" decoding="async" ${index === 0 ? 'fetchpriority="high"' : 'loading="lazy"'}>
      <div class="hero-slide__caption">
        <div>
          <span class="hero-slide__category">${group.category || ""}</span>
          <strong class="hero-slide__name">${group.name}</strong>
        </div>
        <span class="hero-slide__price"></span>
      </div>
      <div class="swatches hero-slide__swatches"></div>
    `;
    setProductImage(slide.querySelector("img"), variant.images[0], "full");
    renderPrice(slide.querySelector(".hero-slide__price"), variant);
    // Decorative dots (not buttons) - the whole slide is already a link.
    const swatches = slide.querySelector(".swatches");
    if (group.variants.length > 1) {
      group.variants.forEach(item => {
        const background = swatchBackground(variantLabel(item));
        if (!background) return;
        const dot = document.createElement("span");
        dot.className = "swatch";
        dot.style.background = background;
        swatches.appendChild(dot);
      });
    }
    stage.appendChild(slide);

    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "hero__dot";
    dot.setAttribute("aria-label", `Show ${group.name}`);
    dot.addEventListener("click", () => {
      show(index);
      restart();
    });
    dots.appendChild(dot);

    return slide;
  });

  let current = 0;
  let timer = null;

  function show(index) {
    current = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => slide.classList.toggle("is-active", i === current));
    dots.querySelectorAll(".hero__dot").forEach((dot, i) => dot.classList.toggle("is-active", i === current));
  }

  function restart() {
    clearInterval(timer);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    timer = setInterval(() => show(current + 1), HERO_INTERVAL_MS);
  }

  const showcase = document.getElementById("heroShowcase");
  showcase.addEventListener("mouseenter", () => clearInterval(timer));
  showcase.addEventListener("mouseleave", restart);
  attachSwipe(stage, () => { show(current + 1); restart(); }, () => { show(current - 1); restart(); });

  show(0);
  restart();
}

document.addEventListener("DOMContentLoaded", renderHero);
