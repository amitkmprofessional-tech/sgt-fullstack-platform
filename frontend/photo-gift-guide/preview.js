const frame = document.querySelector("#frame");
const preview = document.querySelector("#preview");
const shape = document.querySelector("#shape");
const result = document.querySelector("#result");
let localUrl;

function update() {
  frame.style.aspectRatio = shape.value;
  if (!preview.naturalWidth) return;
  const [w, h] = shape.value.split("/").map(Number);
  const scale = (preview.naturalWidth / preview.naturalHeight) / (w / h);
  const loss = Math.round(100 * (1 - Math.min(scale, 1 / scale)));
  result.textContent = loss
    ? `About ${loss}% of the image is cropped across the ${scale > 1 ? "left and right" : "top and bottom"} edges combined.`
    : "The picture fits this shape without visible cropping.";
}

shape.addEventListener("change", update);
preview.addEventListener("load", update);
preview.addEventListener("error", () => {
  result.textContent = "Could not display this image. Try a JPEG, PNG or WebP file.";
});
document.querySelector("#photo").addEventListener("change", (event) => {
  const file = event.target.files[0];
  if (!file) return;
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 15 * 1024 * 1024) {
    result.textContent = "Choose a JPEG, PNG or WebP file up to 15 MB. The previous preview is unchanged.";
    return;
  }
  if (localUrl) URL.revokeObjectURL(localUrl);
  localUrl = URL.createObjectURL(file);
  preview.alt = "Your photo cropped to the selected shape";
  preview.src = localUrl;
});
update();
