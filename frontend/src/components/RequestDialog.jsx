import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { sendEnquiry, requestAppointment } from "../services/api";
import { tattoos } from "../data";

export default function RequestDialog({ product, service, dismiss }) {
  const appointment = Boolean(service);
  const dialog = useRef(null);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const pending = status === "sending";

  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  function close() {
    if (pending) return;
    dialog.current.close();
    dismiss();
  }

  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    if (Object.values(fields).some((value) => !value.trim())) {
      setError("Fill in all fields, including your name and message.");
      return;
    }
    setError("");
    setStatus("sending");
    try {
      if (appointment) await requestAppointment(fields);
      else await sendEnquiry(fields);
      setStatus("sent");
    } catch (err) {
      setError(err.message);
      setStatus("idle");
    }
  }

  return (
    <dialog
      className="request"
      ref={dialog}
      aria-labelledby="request-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <button
        className="close"
        aria-label="Close"
        onClick={close}
        disabled={pending}
      >
        <X />
      </button>
      <h3 id="request-title">
        {appointment ? "Tattoo appointment" : "Gift enquiry"}
      </h3>
      {status === "sent" ? (
        <>
          <p role="status">
            {appointment
              ? "Appointment request received. Your booking is still awaiting confirmation."
              : "Thank you! Your gift enquiry has been received."}
          </p>
          <button className="btn" onClick={close}>
            Done
          </button>
        </>
      ) : (
        <form onSubmit={submit}>
          {appointment && (
            <p>
              Request a preferred date. Your booking is only confirmed once the
              studio agrees to it.
            </p>
          )}
          <fieldset disabled={pending}>
            {appointment ? (
              <>
                <label>
                  Service
                  <select name="service" defaultValue={service} required>
                    {tattoos.map(([style]) => (
                      <option key={style}>{style}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Preferred date
                  <input name="preferredDate" type="date" required />
                </label>
              </>
            ) : (
              <label>
                Product
                <input name="product" value={product} readOnly />
              </label>
            )}
            <label>
              Name
              <input name="name" autoComplete="name" required />
            </label>
            <label>
              Phone (10 digits)
              <input
                type="tel"
                inputMode="numeric"
                name="phone"
                autoComplete="tel-national"
                pattern="[0-9]{10}"
                title="Enter exactly 10 digits without spaces or a country code"
                required
              />
            </label>
            <label>
              Message
              <textarea name="message" rows="3" required />
            </label>
            <button className="btn" type="submit" disabled={pending}>
              {pending
                ? "Sending…"
                : appointment
                  ? "Request appointment"
                  : "Send enquiry"}
            </button>
          </fieldset>
          {error && <p role="alert">{error}</p>}
        </form>
      )}
    </dialog>
  );
}
