function setMainImage(src) {
  const mainImage = document.getElementById("mainImage");
  if (mainImage) {
    setProductImage(mainImage, src, "full");
    mainImage.dataset.lightbox = "true";
    mainImage.classList.add("zoomable");
  }
}

function renderGallery(images) {
  const thumbs = document.getElementById("thumbContainer");
  if (!thumbs) return;

  thumbs.innerHTML = "";
  if (images.length < 2) return;

  images.forEach((src, index) => {
    const img = document.createElement("img");
    setProductImage(img, src, "thumb");
    img.className = `thumb${index === 0 ? " active" : ""}`;
    img.alt = "thumbnail";
    img.loading = "lazy";
    img.decoding = "async";

    img.addEventListener("click", () => {
      document.querySelectorAll(".thumb").forEach(t => t.classList.remove("active"));
      img.classList.add("active");
      setMainImage(src);
    });

    thumbs.appendChild(img);
  });
}
