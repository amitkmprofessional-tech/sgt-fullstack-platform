import { ArrowUpRight } from "lucide-react";

export default function DeveloperProfile() {
  return (
    <section className="developer" aria-labelledby="developer-name">
      <div className="wrap">
        <img
          src="/amit-kumar-mishra.webp"
          alt="Amit Kumar Mishra"
          width="144"
          height="144"
          loading="lazy"
        />
        <div>
          <small className="label">Behind the website</small>
          <h2 id="developer-name">Amit Kumar Mishra</h2>
          <p>Web App Developer &amp; Maintenance</p>
        </div>
        <div className="actions">
          <a
            className="btn"
            href="https://www.linkedin.com/in/amit-kumar-mishra-b46382240/"
            target="_blank"
            rel="noopener noreferrer"
          >
            LinkedIn <ArrowUpRight aria-hidden="true" />
          </a>
          <a
            className="btn outline"
            href="https://github.com/amitkmprofessional-tech"
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub <ArrowUpRight aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
