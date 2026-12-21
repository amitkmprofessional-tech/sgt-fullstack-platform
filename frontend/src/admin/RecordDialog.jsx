import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { adminRequest } from "../services/admin";
import { Resource, Badge } from "./shared";
import { statuses, date, label } from "./format";

function ProductFields({ item }) {
  return (
    <>
      <label>
        Product name
        <input required name="name" maxLength={150} defaultValue={item?.name} />
      </label>
      <label>
        Description
        <textarea
          rows="3"
          required
          name="description"
          maxLength={3000}
          defaultValue={item?.description}
        />
      </label>
      <div className="pair">
        <label>
          Category
          <input
            required
            name="category"
            maxLength={80}
            defaultValue={item?.category}
          />
        </label>
        <label>
          Price (INR)
          <input
            required
            name="price"
            type="number"
            min="0"
            max="2147483647"
            step="1"
            defaultValue={item?.price}
          />
        </label>
      </div>
      <label>
        Image URL
        <input
          name="imageUrl"
          required
          maxLength={2048}
          defaultValue={item?.imageUrl}
          placeholder="/image.webp or https://…"
        />
      </label>
      {(!item || item.isSamplePrice) && (
        <p>The catalogue marks this as a sample price.</p>
      )}
    </>
  );
}

function productBody(values) {
  const data = Object.fromEntries(
    Object.entries(values).map(([key, v]) => [key, v.trim()]),
  );
  if (Object.values(data).some((v) => !v))
    throw new Error("Complete all product fields.");
  const image = data.imageUrl;
  let valid =
    image.startsWith("/") && image.length > 1 && !image.startsWith("//");
  if (/^https?:\/\//i.test(image)) {
    try {
      const url = new URL(image);
      valid = !url.username && !url.password;
    } catch {
      valid = false;
    }
  }
  if (!valid || /[\s\\]/.test(image))
    throw new Error(
      "Use a local image path starting with / or a full HTTP or HTTPS image URL.",
    );
  data.price = Number(data.price);
  if (
    !Number.isInteger(data.price) ||
    data.price < 0 ||
    data.price > 2147483647
  )
    throw new Error("Enter a non-negative whole price.");
  return data;
}

function Customer({ kind, row }) {
  return (
    <>
      <div className="bar">
        <strong>{row.name}</strong>
        <Badge value={row.status} />
      </div>
      <a href={"tel:" + row.phone}>{row.phone}</a>
      <dl>
        <dt>{row.product ? "Product" : "Service"}</dt>
        <dd>{row.product || row.service}</dd>
        {row.preferredDate && (
          <>
            <dt>Preferred date</dt>
            <dd>{date(row.preferredDate)}</dd>
          </>
        )}
        <dt>Received</dt>
        <dd>{date(row.createdAt)}</dd>
        <dt>Message</dt>
        <dd>{row.message}</dd>
      </dl>
      {row.preferredDate && row.status === "PENDING" && (
        <p>This date is requested. The appointment is awaiting confirmation.</p>
      )}
      <label>
        Status
        <select name="status" defaultValue={row.status}>
          {statuses[kind].map((s) => (
            <option key={s} value={s}>
              {label(s)}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}

export default function RecordDialog({ kind, id, item, action, close, saved }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const deleting = action === "Delete";
  const customer = kind !== "products";
  const title = customer
    ? kind === "enquiries"
      ? "Gift enquiry"
      : "Appointment details"
    : action + " product";
  useEffect(() => {
    const node = ref.current;
    node.showModal();
    return () => node.close();
  }, []);
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new FormData(e.currentTarget));
    setError("");
    setBusy(true);
    try {
      const method = deleting ? "DELETE" : action === "Add" ? "POST" : "PATCH";
      const path = kind + (method === "POST" ? "" : "/" + (id || item.id));
      const body = deleting
        ? undefined
        : customer
          ? { status: values.status }
          : productBody(values);
      await adminRequest(path, { method, body });
      saved(
        customer
          ? "Status updated."
          : deleting
            ? "Product deleted."
            : "Product saved.",
      );
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  function content(fields) {
    return (
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          {fields}
          {error && <div role="alert">{error}</div>}
          <div className="buttons">
            <button type="button" onClick={close}>
              Cancel
            </button>
            <button className={"primary" + (deleting ? " destroy" : "")}>
              {busy
                ? "Saving…"
                : customer
                  ? "Update status"
                  : deleting
                    ? "Delete product"
                    : "Save product"}
            </button>
          </div>
        </fieldset>
      </form>
    );
  }
  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="bar">
        <h2 id="modal-title">{title}</h2>
        <button disabled={busy} aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {customer ? (
        <Resource path={kind + "/" + id}>
          {(row) => content(<Customer kind={kind} row={row} />)}
        </Resource>
      ) : (
        content(
          deleting ? (
            <p>
              Permanently delete <b>{item.name}</b> from the storefront? This
              cannot be undone.
            </p>
          ) : (
            <ProductFields item={item} />
          ),
        )
      )}
    </dialog>
  );
}
