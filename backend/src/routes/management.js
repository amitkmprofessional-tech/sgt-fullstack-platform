const express = require("express");
const requireAdmin = require("../middleware/requireAdmin");
const products = require("../controllers/adminProducts");
const { enquiries, appointments } = require("../controllers/adminSubmissions");

const router = express.Router();
router.use(requireAdmin);
router.use(express.json({ limit: "32kb" }));

router.get("/products", products.list);
router.post("/products", products.create);
router.patch("/products/:id", products.update);
router.delete("/products/:id", products.remove);

for (const [path, handlers] of Object.entries({ enquiries, appointments })) {
  router.get("/" + path, handlers.list);
  router.get("/" + path + "/:id", handlers.get);
  router.patch("/" + path + "/:id", handlers.update);
}

router.use((error, req, res, next) => {
  if (error.code === "P2025")
    return res.status(404).json({ error: "Record not found." });
  next(error);
});

module.exports = router;
