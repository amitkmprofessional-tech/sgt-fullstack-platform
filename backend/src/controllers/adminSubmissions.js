const { EnquiryStatus, AppointmentStatus } = require("@prisma/client");
const prisma = require("../lib/prisma");
const { listRecords, jsonObject } = require("../lib/adminCollection");

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

function handlers(model, statusEnum, extraFields) {
  const statuses = Object.values(statusEnum);
  const select = {
    id: true,
    name: true,
    phone: true,
    message: true,
    createdAt: true,
    status: true,
    ...extraFields,
  };
  function serialize(row) {
    if (!row.preferredDate) return row;
    return {
      ...row,
      preferredDate: row.preferredDate.toISOString().slice(0, 10),
    };
  }
  const list = listRecords(model, { select, statuses, serialize });

  async function get(req, res) {
    const { id } = req.params;
    if (!uuid.test(id))
      return res.status(400).json({ error: "Invalid submission ID." });
    const record = await model.findUnique({
      where: { id: id.toLowerCase() },
      select,
    });
    if (!record) return res.status(404).json({ error: "Record not found." });
    res.json(serialize(record));
  }

  async function update(req, res) {
    const { id } = req.params;
    if (!uuid.test(id))
      return res.status(400).json({ error: "Invalid submission ID." });
    if (
      !jsonObject(req) ||
      Object.keys(req.body).length !== 1 ||
      !statuses.includes(req.body.status)
    ) {
      return res
        .status(400)
        .json({ error: "Supply only status: " + statuses.join(", ") });
    }
    const record = await model.update({
      where: { id: id.toLowerCase() },
      data: { status: req.body.status },
      select,
    });
    res.json(serialize(record));
  }
  return { list, get, update };
}

module.exports = {
  enquiries: handlers(prisma.enquiry, EnquiryStatus, { product: true }),
  appointments: handlers(prisma.appointment, AppointmentStatus, {
    preferredDate: true,
    service: true,
  }),
};
