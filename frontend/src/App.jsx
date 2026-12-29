import DeveloperProfile from "./components/DeveloperProfile";
import RequestDialog from "./components/RequestDialog";
import BackendStatus from "./components/BackendStatus";
import { useState, useRef, useEffect } from "react";
import {
  Gift,
  MapPin,
  ArrowUpRight,
  ArrowRight,
  Feather,
  Menu,
  X,
  Search,
  Heart,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  ArrowUp,
} from "lucide-react";
import { getProducts } from "./services/api";
import { gallery, tattoos } from "./data";
import "./App.css";

const links = {
  home: "Home",
  gifts: "Gifts",
  tattoos: "Tattoos",
  gallery: "Gallery",
  about: "Why Us",
};
const allGifts = "All Gifts";
function Brand() {
  return (
    <a className="brand" href="#home">
      <Gift size={38} />
      <span>
        Shubham<small>Gifts & Tattoo</small>
      </span>
    </a>
  );
}
function Header() {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("home");
  useEffect(() => {
    function update() {
      const sections = [...Object.keys(links), "contact"];
      setActive(
        sections
          .filter(
            (id) =>
              document.getElementById(id).getBoundingClientRect().top <= 130,
          )
          .pop() || "home",
      );
    }
    update();
    window.addEventListener("scroll", update);
    return () => window.removeEventListener("scroll", update);
  }, []);
  return (
    <header
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <div
        className="wrap row"
        onClick={(e) => {
          if (e.target.closest("a")) setOpen(false);
        }}
      >
        <Brand />
        <nav id="links" className={open ? "open" : ""}>
          {Object.entries(links).map(([id, label]) => (
            <a
              key={id}
              href={"#" + id}
              aria-current={active === id ? "location" : undefined}
            >
              {label}
            </a>
          ))}
        </nav>
        <a className="btn" href="#contact">
          Contact Us <ArrowUpRight />
        </a>
        <button
          className="menu"
          aria-label="Navigation menu"
          aria-controls="links"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  );
}
const photoWidths = {
  "/1.webp": 1000,
  "/studio/lamp.webp": 1320,
  "/studio/shop.webp": 960,
};

function Photo({ src, sizes, ...props }) {
  const width = photoWidths[src] ?? (src.startsWith("/studio/") ? 850 : null);
  const small = src.replace(".webp", "-small.webp");
  return (
    <img
      src={src}
      srcSet={width ? `${small} 480w, ${src} ${width}w` : undefined}
      sizes={width ? sizes : undefined}
      {...props}
    />
  );
}

const studio = {
  street: "#27/1, Hindu Complex, MSR Main Road",
  city: "Mathikere, Bengaluru 560054",
  maps: "https://maps.app.goo.gl/1HnGPfyiKhz8UZyq5",
};

function StudioCard() {
  return (
    <a className="studio-card" href={studio.maps} target="_blank" rel="noopener noreferrer">
      <img src="/studio/shop-small.webp" alt="Shubham Gifts storefront" />
      <span>
        <small><MapPin aria-hidden="true" /> Visit our studio</small>
        {studio.street}<br />{studio.city}
      </span>
      <span className="studio-arrow">
        <ArrowUpRight aria-hidden="true" />
        Maps
      </span>
    </a>
  );
}

const slides = [
  ["studio/lamp", "Glowing couple lamp with an engraved heart and lilies"],
  ["hero", "Ribbon-wrapped gift, name mug and photo frame"],
  [6, "Fine line floral tattoo"],
  [3, "Custom photo pillow"],
];
function Hero() {
  const [slide, setSlide] = useState(0);
  return (
    <section id="home">
      <div className="wrap hero">
        <div>
          <StudioCard />
          <h1>
            Personalised gifts
            <br />
            &amp; <em>custom tattoos</em>
          </h1>
          <p>
            Turn your favourite memories into thoughtful gifts and meaningful
            tattoos, made just for you.
          </p>
          <div className="actions">
            <a className="btn" href="#gifts">
              <Gift />
              Explore Gifts
            </a>
            <a className="btn outline" href="#tattoos">
              <Feather />
              Tattoo Services
            </a>
          </div>
        </div>
        <div className="photo">
          <Photo sizes="(max-width: 800px) 92vw, 45vw" fetchPriority="high" src={"/" + slides[slide][0] + ".webp"} alt={slides[slide][1]} />
          <div className="glints" aria-hidden="true" key={slide}>
            <span>✦</span><span>✦</span><span>✦</span><span>✦</span>
          </div>
          <div className="seal" aria-hidden="true">
            <svg viewBox="0 0 100 100">
              <defs>
                <path
                  id="ring"
                  d="M50 50m-36 0a36 36 0 1 1 72 0a36 36 0 1 1 -72 0"
                />
              </defs>
              <text>
                <textPath href="#ring" textLength="225">
                  MADE WITH LOVE ✦ MADE WITH LOVE ✦{" "}
                </textPath>
              </text>
            </svg>
            <Heart />
          </div>
          <div className="controls">
            <button
              aria-label="Previous image"
              onClick={() => setSlide((slide + slides.length - 1) % slides.length)}
            >
              <ChevronLeft />
            </button>
            <button
              aria-label="Next image"
              onClick={() => setSlide((slide + 1) % slides.length)}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
function Title({ label, children }) {
  return (
    <>
      <small className="label">{label}</small>
      <h2>{children}</h2>
    </>
  );
}
function Catalogue({ show, request }) {
  const [query, search] = useState("");
  const [category, filter] = useState(allGifts);
  const [categories, setCategories] = useState([allGifts]);
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState("loading");
  const [attempt, retry] = useState(0);
  const term = query.trim();

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(
      async () => {
        try {
          const group = category === allGifts ? "" : category;
          const products = await getProducts(
            { search: term, category: group },
            controller.signal,
            () => setStatus("retrying"),
          );
          if (controller.signal.aborted) return;
          // Only a complete catalogue can supply all available filters.
          if (!term && !group) {
            setCategories([
              allGifts,
              ...new Set(products.map((product) => product.category)),
            ]);
          }
          setResults(products);
          setStatus("ready");
        } catch {
          if (!controller.signal.aborted) setStatus("error");
        }
      },
      term ? 250 : 0,
    );

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, category, attempt]);

  return (
    <section className="wrap" id="gifts">
      <div className="row heading">
        <div>
          <Title label="The collection">Explore Gifts</Title>
        </div>
        <label>
          <Search />
          <input
            aria-label="Search gifts"
            type="search"
            placeholder="Search gifts..."
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
      </div>
      <div className="filters">
        {categories.map((c) => (
          <button
            key={c}
            aria-pressed={category === c}
            onClick={() => filter(c)}
          >
            {c}
          </button>
        ))}
      </div>
      {status === "loading" && <p role="status">Loading gifts…</p>}
      {status === "retrying" && <p role="status">Waiting for the gift catalogue. Retrying automatically…</p>}
      {status === "error" && (
        <p role="alert">
          Couldn’t load gifts.{" "}
          <button onClick={() => retry((value) => value + 1)}>Try again</button>
        </p>
      )}
      {status === "ready" && results.length > 0 && (
        <div className="grid">
          {results.map((product) => (
            <div key={product.id} className="product">
              <button className="card" onClick={() => show(product)}>
                <Photo src={product.imageUrl} sizes="(max-width: 800px) 45vw, 30vw" loading="lazy" alt="" />
                <div className="row">
                  {product.name}
                  <ArrowUpRight />
                </div>
                {product.category}
              </button>
              <button
                className="enquire"
                onClick={() => request({ product: product.name })}
              >
                Enquire Now <ArrowRight />
              </button>
            </div>
          ))}
        </div>
      )}
      {status === "ready" && !results.length && (
        <p role="status">
          No matching gifts.{" "}
          <button
            onClick={() => {
              search("");
              filter(allGifts);
            }}
          >
            Clear search and filters
          </button>
        </p>
      )}
    </section>
  );
}
function Services({ request }) {
  const [selected, select] = useState(0);
  return (
    <section id="tattoos">
      <div className="wrap split">
        <img
          loading="lazy"
          src={"/" + (6 + selected) + ".webp"}
          alt={tattoos[selected][0] + " tattoo example"}
        />
        <div>
          <Title label="Tattoo services">Your story in ink</Title>
          {tattoos.map(([name, description], i) => (
            <button
              key={name}
              className="service"
              aria-pressed={selected === i}
              onClick={() => select(i)}
            >
              <span className="row">
                {name}
                <ArrowRight />
              </span>
              {description}
            </button>
          ))}
          <button
            className="btn"
            onClick={() => request({ service: tattoos[selected][0] })}
          >
            Book Appointment <ArrowUpRight />
          </button>
          <a className="discuss" href="#contact">
            Discuss a design
          </a>
        </div>
      </div>
    </section>
  );
}
function App() {
  const [request, setRequest] = useState(null);
  const dialog = useRef(null);
  const [item, setItem] = useState(null);
  function show(next) {
    setItem(next);
    dialog.current.showModal();
  }
  return (
    <>
      <Header />
      <main>
        <Hero />
        <Catalogue show={show} request={setRequest} />
        <Services request={setRequest} />
        <section className="wrap" id="gallery">
          <Title label="Gallery">Design inspiration</Title>
          <div className="grid gallery">
            {gallery.map(([id, name]) => {
              const imageUrl = "/" + id + ".webp";
              return (
                <button key={id} onClick={() => show({ name, imageUrl })}>
                  <Photo loading="lazy" sizes="(max-width: 800px) 30vw, 15vw" src={imageUrl} alt={name} />
                </button>
              );
            })}
          </div>
        </section>
        <section id="about">
          <div className="wrap">
            <Title label="Why choose us">The Shubham touch</Title>
            <div className="grid">
              {[
                [
                  Heart,
                  "Personal details",
                  "Start with a name, a date or a photograph that means something to you.",
                ],
                [
                  Sparkles,
                  "Two ways to create",
                  "Explore the same idea as a keepsake or a tattoo with our team.",
                ],
                [
                  MapPin,
                  "Local studio",
                  "Meet in Gokula to discuss your design, from lettering to placement.",
                ],
              ].map(([Icon, title, copy]) => (
                <article key={title}>
                  <Icon />
                  <h3>{title}</h3>
                  <p>{copy}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section className="wrap guides" aria-label="Studio guides">
          <Title label="Studio guides">Plan your design</Title>
          <div>
            <a href="/photo-gift-guide/">
              <img src="/studio/octagon-small.webp" loading="lazy" alt="" />
              <span>Choose a photo for a gift</span><ArrowUpRight />
            </a>
            <a href="/tattoo-design-guide/">
              <img src="/6.webp" loading="lazy" alt="" />
              <span>Prepare a tattoo design brief</span><ArrowUpRight />
            </a>
          </div>
        </section>
        <section id="contact" className="wrap">
          <Photo className="storefront" src="/studio/shop.webp" sizes="(max-width: 800px) 84vw, 380px" alt="Shubham Gifts entrance with purple lettering and a blue gift logo" loading="lazy" />
          <div>
            <Title label="Contact us">Visit the studio</Title>
            <p>
              Shubham Gifts & Tattoo
              <br />
              {studio.street}
              <br />
              {studio.city}
            </p>
            <p>
              Bring a photo, sketch or idea to discuss customisation and
              availability.
            </p>
            <a
              className="btn"
              href={studio.maps}
              target="_blank"
              rel="noreferrer"
            >
              Open in Google Maps <ArrowUpRight />
            </a>
          </div>
        </section>
        <DeveloperProfile />
      </main>
      <footer>
        <div className="wrap row">
          <Brand />
          <a href="#home">
            Back to top <ArrowUp />
          </a>
        </div>
        <BackendStatus />
      </footer>
      {request && (
        <RequestDialog {...request} dismiss={() => setRequest(null)} />
      )}
      <dialog
        ref={dialog}
        aria-label={item?.name}
        onClick={(e) => {
          if (e.target === dialog.currentTarget) dialog.current.close();
        }}
      >
        {item && (
          <div>
            <button
              className="close"
              aria-label="Close"
              onClick={() => dialog.current.close()}
            >
              <X />
            </button>
            <img src={item.imageUrl} alt={item.name} />
            <article>
              <h3>{item.name}</h3>
              {item.description && <p>{item.description}</p>}
              <a
                href="#contact"
                className="btn"
                onClick={() => dialog.current.close()}
              >
                Visit the studio <ArrowRight />
              </a>
            </article>
          </div>
        )}
      </dialog>
    </>
  );
}
export default App;
