import { Link } from 'react-router-dom';
import { FiInstagram, FiLinkedin, FiMail, FiPhone, FiCode } from 'react-icons/fi';
import SEO from '../../../components/SEO/SEO';
import { useGetAboutPageQuery } from '../../../store/ActionApi/aboutApi';
import './AboutUs.scss';

const SITE_URL = 'https://kidroo.in';

// Website credit — intentionally static, not editable from admin (keep in sync with seoRenderRoutes.ts)
const DEVELOPER = {
  name: 'Yagnik Pansuriya',
  role: 'Website Developer',
  phone: '+91 8160472558',
  instagram: 'yagnikpansuriya529',
};

const instagramUrl = (handle) => `https://www.instagram.com/${encodeURIComponent(handle)}/`;
const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
const paragraphs = (text = '') => text.split('\n').map((p) => p.trim()).filter(Boolean);

const OwnerCard = ({ owner }) => (
  <article className="owner-card">
    <div className="owner-card__photo">
      {owner.image
        ? <img src={owner.image} alt={`${owner.name}, ${owner.role || 'Owner'} of Kidroo Toys`} loading="lazy" width="320" height="320" />
        : <span aria-hidden="true">{initials(owner.name)}</span>}
    </div>
    <div className="owner-card__body">
      <h3 className="owner-card__name">{owner.name}</h3>
      {owner.role && <p className="owner-card__role">{owner.role}</p>}
      {paragraphs(owner.bio).map((p, i) => <p key={i} className="owner-card__bio">{p}</p>)}
      {(owner.instagram || owner.linkedin || owner.email || owner.phone) && (
        <div className="owner-card__links">
          {owner.instagram && <a href={instagramUrl(owner.instagram)} target="_blank" rel="noopener noreferrer" aria-label={`${owner.name} on Instagram`}><FiInstagram /></a>}
          {owner.linkedin && <a href={owner.linkedin} target="_blank" rel="noopener noreferrer" aria-label={`${owner.name} on LinkedIn`}><FiLinkedin /></a>}
          {owner.email && <a href={`mailto:${owner.email}`} aria-label={`Email ${owner.name}`}><FiMail /></a>}
          {owner.phone && <a href={`tel:${owner.phone.replace(/\s/g, '')}`} aria-label={`Call ${owner.name}`}><FiPhone /></a>}
        </div>
      )}
    </div>
  </article>
);

const AboutSkeleton = () => (
  <div className="about-page about-page--loading" aria-busy="true">
    <div className="about-hero"><div className="container"><div className="sk sk--title" /><div className="sk sk--line" /></div></div>
    <div className="container about-sec"><div className="sk sk--block" /></div>
  </div>
);

const AboutUs = () => {
  const { data: page, isLoading, isError } = useGetAboutPageQuery();

  if (isLoading) return <AboutSkeleton />;

  if (isError || !page) {
    return (
      <div className="about-page">
        <SEO title="About Us" canonical={`${SITE_URL}/about`} />
        <section className="about-hero"><div className="container"><h1 className="about-hero__title">About Kidroo Toys</h1><p className="about-hero__sub">We couldn&apos;t load this page right now. Please try again shortly.</p></div></section>
      </div>
    );
  }

  const { hero = {}, story = {}, stats = [], owners = [], ownersSection = {}, milestones = [], values = [], cta = {}, seo = {} } = page;
  const canonical = `${SITE_URL}/about`;

  // Mirrors the server-rendered JSON-LD (seoRenderRoutes.ts buildAbout) so crawlers see the same graph either way
  const jsonLd = [
    { '@context': 'https://schema.org', '@type': 'AboutPage', '@id': `${canonical}#webpage`, url: canonical, name: seo.title || hero.title, description: seo.description || hero.subtitle, inLanguage: 'en-IN', isPartOf: { '@id': `${SITE_URL}/#website` }, about: { '@id': `${SITE_URL}/#organization` } },
    {
      '@context': 'https://schema.org', '@type': 'Organization', '@id': `${SITE_URL}/#organization`, name: 'Kidroo Toys', url: SITE_URL, logo: `${SITE_URL}/logo.png`,
      foundingDate: String(page.foundedYear || 2025), foundingLocation: { '@type': 'Country', name: 'India' }, areaServed: { '@type': 'Country', name: 'India' },
      ...(owners.length && { founder: owners.map((_, i) => ({ '@id': `${canonical}#owner-${i + 1}` })) }),
    },
    ...owners.map((o, i) => {
      const sameAs = [o.instagram && instagramUrl(o.instagram), o.linkedin].filter(Boolean);
      return {
        '@context': 'https://schema.org', '@type': 'Person', '@id': `${canonical}#owner-${i + 1}`, name: o.name, jobTitle: o.role || undefined,
        description: o.bio || undefined, image: o.image || undefined, worksFor: { '@id': `${SITE_URL}/#organization` }, ...(sameAs.length && { sameAs }),
      };
    }),
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` }, { '@type': 'ListItem', position: 2, name: 'About Us', item: canonical }] },
  ];

  return (
    <div className="about-page">
      <SEO
        title={seo.title || hero.title || 'About Us'}
        description={seo.description || hero.subtitle}
        keywords={seo.keywords}
        canonical={canonical}
        image={story.image || owners.find((o) => o.image)?.image}
        jsonLd={jsonLd}
      />

      {/* ── Hero ── */}
      <section className="about-hero">
        <div className="container">
          <nav className="about-crumbs" aria-label="Breadcrumb">
            <Link to="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">About Us</span>
          </nav>
          {hero.eyebrow && <span className="about-eyebrow">{hero.eyebrow}</span>}
          <h1 className="about-hero__title">{hero.title || 'About Kidroo Toys'}</h1>
          {hero.subtitle && <p className="about-hero__sub">{hero.subtitle}</p>}
        </div>
      </section>

      {/* ── Story ── */}
      {(story.content || story.image) && (
        <section className="about-sec" aria-labelledby="about-story">
          <div className={`container about-story${story.image ? '' : ' about-story--text'}`}>
            <div className="about-story__text">
              <h2 id="about-story" className="about-h2">{story.heading || 'Our Story'}</h2>
              {paragraphs(story.content).map((p, i) => <p key={i}>{p}</p>)}
            </div>
            {story.image && (
              <div className="about-story__media">
                <img src={story.image} alt={story.imageAlt || 'Kidroo Toys'} width="600" height="450" />
              </div>
            )}
          </div>
        </section>
      )}

      {/* ── Stats ── */}
      {stats.length > 0 && (
        <section className="about-stats" aria-label="Kidroo in numbers">
          <div className="container">
            <ul className="about-stats__grid">
              {stats.map((s, i) => (
                <li key={i} className="about-stat">
                  {s.icon && <span className="about-stat__icon" aria-hidden="true">{s.icon}</span>}
                  <strong className="about-stat__value">{Number(s.value).toLocaleString('en-IN')}{s.suffix}</strong>
                  <span className="about-stat__label">{s.label}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* ── Owners ── */}
      {owners.length > 0 && (
        <section className="about-sec" aria-labelledby="about-owners">
          <div className="container">
            <div className="about-sec__head">
              <h2 id="about-owners" className="about-h2">{ownersSection.heading || 'Meet the Owners'}</h2>
              {ownersSection.subtitle && <p className="about-sec__sub">{ownersSection.subtitle}</p>}
            </div>
            <div className={`owners-grid${owners.length === 1 ? ' owners-grid--single' : ''}`}>
              {owners.map((o) => <OwnerCard key={o._id} owner={o} />)}
            </div>
          </div>
        </section>
      )}

      {/* ── Journey ── */}
      {milestones.length > 0 && (
        <section className="about-sec about-sec--alt" aria-labelledby="about-journey">
          <div className="container">
            <div className="about-sec__head">
              <h2 id="about-journey" className="about-h2">Our Journey</h2>
              {page.foundedYear && <p className="about-sec__sub">Serving families since {page.foundedYear}</p>}
            </div>
            <ol className="about-timeline">
              {milestones.map((m, i) => (
                <li key={i} className="about-timeline__item">
                  <span className="about-timeline__year">{m.year}</span>
                  <div>
                    <h3 className="about-timeline__title">{m.title}</h3>
                    {m.description && <p className="about-timeline__desc">{m.description}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {/* ── Values ── */}
      {values.length > 0 && (
        <section className="about-sec" aria-labelledby="about-values">
          <div className="container">
            <div className="about-sec__head">
              <h2 id="about-values" className="about-h2">What We Stand For</h2>
            </div>
            <div className="about-values">
              {values.map((v, i) => (
                <div key={i} className="about-value">
                  {v.icon && <span className="about-value__icon" aria-hidden="true">{v.icon}</span>}
                  <h3 className="about-value__title">{v.title}</h3>
                  {v.description && <p className="about-value__desc">{v.description}</p>}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── Developer (static) ── */}
      <section className="about-sec about-sec--tight" aria-labelledby="about-dev">
        <div className="container">
          <div className="dev-credit">
            <span className="dev-credit__icon" aria-hidden="true"><FiCode /></span>
            <div className="dev-credit__info">
              <h2 id="about-dev" className="dev-credit__label">Website Developed By</h2>
              <p className="dev-credit__name">{DEVELOPER.name}</p>
              <p className="dev-credit__role">{DEVELOPER.role}</p>
            </div>
            <div className="dev-credit__links">
              <a href={`tel:${DEVELOPER.phone.replace(/\s/g, '')}`}><FiPhone /> {DEVELOPER.phone}</a>
              <a href={instagramUrl(DEVELOPER.instagram)} target="_blank" rel="nofollow noopener noreferrer"><FiInstagram /> @{DEVELOPER.instagram}</a>
            </div>
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      {cta.heading && (
        <section className="about-cta">
          <div className="container">
            <h2 className="about-cta__title">{cta.heading}</h2>
            {cta.text && <p className="about-cta__text">{cta.text}</p>}
            <Link to={cta.buttonUrl || '/shop'} className="about-cta__btn">{cta.buttonText || 'Shop Now'}</Link>
          </div>
        </section>
      )}
    </div>
  );
};

export default AboutUs;
