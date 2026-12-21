const prisma = require("../lib/prisma");

function isCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function serialize(record) {
  if (!record.preferredDate) return record;
  return { ...record, preferredDate: record.preferredDate.toISOString().slice(0, 10) };
}

// Preserve the original customer response contract as internal fields evolve.
const customerFields = { id: true, name: true, phone: true, message: true, createdAt: true };
const enquiryFields = { ...customerFields, product: true };
const appointmentFields = { ...customerFields, service: true, preferredDate: true };

function createHandler(model, fields, select) {
  return async (req, res, next) => {
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return res.status(400).json({ error: "Send a JSON object." });
    }

    const input = {};
    for (const field of fields) {
      if (typeof body[field] !== "string" || !body[field].trim()) {
        return res.status(400).json({ error: `${field} is required and must be a non-empty string.` });
      }
      input[field] = body[field].trim();
    }

    if (!/^\d{10}$/.test(input.phone)) {
      return res.status(400).json({ error: "phone must contain exactly 10 digits." });
    }
    if (input.preferredDate && !isCalendarDate(input.preferredDate)) {
      return res.status(400).json({ error: "preferredDate must be a valid date in YYYY-MM-DD format." });
    }
    if (input.preferredDate) {
      input.preferredDate = new Date(input.preferredDate + "T00:00:00.000Z");
    }
    try {
      const record = await model.create({ data: input, select });
      return res.status(201).json(serialize(record));
    } catch (error) {
      return next(error);
    }
  };
}

function listHandler(model, select) {
  return async (req, res, next) => {
    res.set("Cache-Control", "no-store");
    try {
      const records = await model.findMany({
        select,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      });
      return res.json(records.map(serialize));
    } catch (error) {
      return next(error);
    }
  };
}

module.exports = {
  createEnquiry: createHandler(prisma.enquiry, ["name", "phone", "product", "message"], enquiryFields),
  createAppointment: createHandler(prisma.appointment, ["name", "phone", "preferredDate", "service", "message"], appointmentFields),
  listEnquiries: listHandler(prisma.enquiry, enquiryFields),
  listAppointments: listHandler(prisma.appointment, appointmentFields),
};
