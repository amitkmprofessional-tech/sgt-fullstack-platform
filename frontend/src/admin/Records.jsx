import { useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Mail,
  Package,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { Resource, Badge } from "./shared";
import { statuses, date, label } from "./format";
import RecordDialog from "./RecordDialog";

export function Overview() {
  return (
    <Resource>
      {([products, enquiries, appointments, gifts, ink]) => (
        <>
          <div className="metrics">
            {[
              ["Products", "products", Package, products],
              ["Gift enquiries", "enquiries", Mail, enquiries, gifts],
              [
                "Tattoo appointments",
                "appointments",
                CalendarDays,
                appointments,
                ink,
              ],
            ].map(([title, kind, Icon, all, pending]) => (
              <a key={kind} className="panel metric" href={"/admin/" + kind}>
                <span>
                  <Icon />
                  {title}
                </span>
                <strong>{all.pagination.total}</strong>
                <span>
                  {pending
                    ? pending.pagination.total + " pending"
                    : "View catalogue"}
                  <ArrowRight />
                </span>
              </a>
            ))}
          </div>
          <div className="queues">
            {[
              [gifts, "enquiries", "Pending enquiries"],
              [ink, "appointments", "Appointment requests"],
            ].map(([items, kind, title]) => (
              <section className="panel" key={kind}>
                <div className="bar">
                  <h2>{title}</h2>
                  <a href={"/admin/" + kind + "?status=PENDING"}>View all</a>
                </div>
                {items.data.length === 0 ? (
                  <p>No pending {kind}.</p>
                ) : (
                  items.data.map((item) => (
                    <a
                      key={item.id}
                      className="queue"
                      href={"/admin/" + kind + "?record=" + item.id}
                    >
                      <span>
                        <b>{item.name}</b>
                        {item.product || item.service}
                      </span>
                      <span>
                        {item.preferredDate ? "Preferred" : "Received"}
                        <b>{date(item.preferredDate || item.createdAt)}</b>
                      </span>
                    </a>
                  ))
                )}
              </section>
            ))}
          </div>
        </>
      )}
    </Resource>
  );
}

const pageSize = 10;
export function Collection({ kind }) {
  const query = new URLSearchParams(location.search);
  const initial = query.get("status");
  const [status, filter] = useState(
    statuses[kind]?.includes(initial) ? initial : "",
  );
  const [page, setPage] = useState(1);
  const [version, refresh] = useState(0);
  const [notice, notify] = useState("");
  const [modal, open] = useState(() =>
    statuses[kind] && /^[a-f0-9-]{36}$/i.test(query.get("record"))
      ? { id: query.get("record") }
      : null,
  );
  const products = kind === "products";
  const tattoo = kind === "appointments";
  const path =
    kind +
    "?page=" +
    page +
    "&limit=" +
    pageSize +
    (status ? "&status=" + status : "");
  function close() {
    open(null);
    if (query.has("record")) history.replaceState(null, "", location.pathname);
  }
  return (
    <>
      <div className="bar tools">
        <p>
          {products
            ? "Manage the storefront catalogue."
            : tattoo
              ? "Pending requests still need confirmation."
              : "Review customer messages and update their status."}
        </p>
        {products ? (
          <button className="primary" onClick={() => open({ action: "Add" })}>
            <Plus />
            Add product
          </button>
        ) : (
          <label>
            Filter by status
            <select
              value={status}
              onChange={(e) => {
                filter(e.target.value);
                setPage(1);
                notify("");
              }}
            >
              <option value="">All statuses</option>
              {statuses[kind].map((s) => (
                <option key={s} value={s}>
                  {label(s)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {notice && (
        <p className="success" role="status">
          {notice}
        </p>
      )}
      <Resource key={version} path={path}>
        {({ data, pagination }) => (
          <>
            <div className="panel listing">
              {!data.length ? (
                <p className="empty">
                  No {status ? status.toLowerCase() + " " : ""}
                  {kind} found.
                </p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      {(products
                        ? ["Product", "Category", "Price", "Actions"]
                        : [
                            "Customer",
                            tattoo ? "Service" : "Product",
                            "Message",
                            tattoo ? "Preferred date" : "Received",
                            "Status",
                            "Details",
                          ]
                      ).map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.map((item) => (
                      <tr key={item.id}>
                        {products ? (
                          <>
                            <td>
                              <div className="thumb">
                                <img
                                  src={item.imageUrl}
                                  alt=""
                                  referrerPolicy="no-referrer"
                                  onError={(ev) => {
                                    ev.currentTarget.hidden = true;
                                  }}
                                />
                                <b>{item.name}</b>
                              </div>
                            </td>
                            <td data-label="Category">{item.category}</td>
                            <td data-label="Price">
                              {new Intl.NumberFormat("en-IN", {
                                style: "currency",
                                currency: item.currency,
                                maximumFractionDigits: 0,
                              }).format(item.price)}
                              {item.isSamplePrice && (
                                <span className="hint">Sample price</span>
                              )}
                            </td>
                            <td>
                              <div className="buttons">
                                <button
                                  onClick={() => open({ action: "Edit", item })}
                                >
                                  <Pencil />
                                  Edit
                                </button>
                                <button
                                  className="danger"
                                  aria-label={"Delete " + item.name}
                                  onClick={() =>
                                    open({ action: "Delete", item })
                                  }
                                >
                                  <Trash2 />
                                </button>
                              </div>
                            </td>
                          </>
                        ) : (
                          <>
                            <td>
                              <b>{item.name}</b>
                              <a className="phone" href={"tel:" + item.phone}>
                                {item.phone}
                              </a>
                            </td>
                            <td data-label={tattoo ? "Service" : "Product"}>
                              {item.product || item.service}
                            </td>
                            <td data-label="Message">
                              <span className="excerpt">{item.message}</span>
                            </td>
                            <td
                              data-label={
                                tattoo ? "Preferred date" : "Received"
                              }
                            >
                              {date(item.preferredDate || item.createdAt)}
                            </td>
                            <td data-label="Status">
                              <Badge value={item.status} />
                            </td>
                            <td>
                              <button
                                className="view"
                                onClick={() => open({ id: item.id })}
                              >
                                View <ChevronRight />
                              </button>
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <div className="bar pager">
                <span>
                  {pagination.total} total · Page {page} of{" "}
                  {Math.max(1, pagination.totalPages)}
                </span>
                <div className="buttons">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage(page - 1)}
                  >
                    <ChevronLeft /> Previous
                  </button>
                  <button
                    disabled={page >= pagination.totalPages}
                    onClick={() => setPage(page + 1)}
                  >
                    Next <ChevronRight />
                  </button>
                </div>
              </div>
            </div>
            {modal && (
              <RecordDialog
                kind={kind}
                {...modal}
                close={close}
                saved={(message) => {
                  close();
                  notify(message);
                  if (modal.action === "Add") setPage(1);
                  else if (
                    data.length === 1 &&
                    page > 1 &&
                    (modal.action === "Delete" || status)
                  )
                    setPage(page - 1);
                  refresh(version + 1);
                }}
              />
            )}
          </>
        )}
      </Resource>
    </>
  );
}
