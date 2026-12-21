// Sample INR values only. Images are paths relative to the storefront.
function sampleProduct(id, name, description, category, price, imageUrl) {
  return { id, name, description, category, price, currency: "INR", isSamplePrice: true, imageUrl };
}

module.exports = [
  sampleProduct(1, "Customized Mug", "Ceramic mug with a name and floral print.", "Gifts", 299, "/0.webp"),
  sampleProduct(2, "Photo Frame", "Wooden frame for a favourite portrait.", "Gifts", 499, "/1.webp"),
  sampleProduct(3, "Customized Pillow", "Soft pillow with a personal photo print.", "Gifts", 549, "/3.webp"),
  sampleProduct(4, "Engraved Keychain", "Wooden keychain engraved with initials.", "Accessories", 149, "/2.webp"),
  sampleProduct(5, "Wall Clock", "Wooden clock with a floral motif.", "Home Decor", 899, "/5.webp"),
  sampleProduct(6, "Customized Moon Lamp", "Personalised moon lamp with a wooden stand.", "Home Decor", 999, "/4.webp"),
];
