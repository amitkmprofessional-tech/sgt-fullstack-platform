const bcrypt = require("bcrypt");

function checkLength(password) {
  if (typeof password !== "string")
    throw new TypeError("Expected a password string.");
  if (Buffer.byteLength(password, "utf8") > 72) {
    throw new RangeError("Password exceeds 72 UTF-8 bytes.");
  }
}

function validatePassword(password) {
  checkLength(password);
  if (!password.trim())
    throw new RangeError("Password cannot be entirely whitespace.");
  if (Array.from(password).length < 15) {
    throw new RangeError("Password must contain at least 15 characters.");
  }
}

async function hashPassword(password) {
  validatePassword(password);
  return bcrypt.hash(password, 12);
}

async function verifyPassword(password, hash) {
  checkLength(password);
  if (!password.trim() || Array.from(password).length < 15) return false;
  return bcrypt.compare(password, hash);
}

module.exports = { hashPassword, verifyPassword, validatePassword };
