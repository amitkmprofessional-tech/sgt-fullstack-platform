const prisma = require("./prisma");

function positiveInteger(value) {
  return (
    typeof value === "string" &&
    /^[1-9]\d*$/.test(value) &&
    Number(value) <= 2147483647
  );
}

function listRecords(
  model,
  { select, statuses, serialize = (record) => record },
) {
  const keys = statuses ? ["page", "limit", "status"] : ["page", "limit"];
  return async (req, res) => {
    const query = req.query;
    const { page = "1", limit = "20", status } = query;
    if (
      Object.keys(query).some((key) => !keys.includes(key)) ||
      !positiveInteger(page) ||
      !positiveInteger(limit) ||
      Number(limit) > 100
    ) {
      return res
        .status(400)
        .json({ error: "Use a positive page and a limit from 1 to 100." });
    }
    if (status !== undefined && !statuses?.includes(status)) {
      return res.status(400).json({ error: "Invalid status filter." });
    }

    const where = status ? { status } : {};
    const take = Number(limit);
    const skip = (Number(page) - 1) * take;
    const [total, records] = await prisma.$transaction(
      [
        model.count({ where }),
        model.findMany({
          where,
          select,
          take,
          skip,
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        }),
      ],
      { isolationLevel: "RepeatableRead" },
    );

    res.json({
      data: records.map(serialize),
      pagination: {
        page: Number(page),
        limit: take,
        total,
        totalPages: Math.ceil(total / take),
      },
    });
  };
}

function jsonObject(req) {
  return (
    req.is("application/json") &&
    req.body &&
    typeof req.body === "object" &&
    !Array.isArray(req.body)
  );
}

module.exports = { listRecords, positiveInteger, jsonObject };
