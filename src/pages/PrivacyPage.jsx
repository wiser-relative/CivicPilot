const SECTIONS = [
  {
    index: '01',
    title: 'Image handling',
    body: 'Photos submitted through CivicPilot are resized in your browser and sent solely for multimodal issue classification and complaint drafting. Faces and license plates are excluded from public map summaries.',
  },
  {
    index: '02',
    title: 'Location & clustering',
    body: 'Location context is used strictly to identify the relevant municipal jurisdiction, place markers on the Community Map, and group duplicate reports within the same block.',
  },
  {
    index: '03',
    title: 'No ad tracking',
    body: 'CivicPilot does not run third-party advertising trackers or sell resident activity. Optional reporter names and email addresses are used only to sign your drafted complaint.',
  },
];

export default function PrivacyPage() {
  return (
    <section className="cp-editorial-page cp-anim-page">
      <div className="cp-container cp-editorial-container">
        <header className="cp-swiss-header">
          <div className="cp-swiss-label">Privacy Policy</div>
          <div>
            <h1 className="cp-editorial-title">
              Clear rules for public civic data.
            </h1>
            <p className="cp-editorial-lead">
              Civic tools depend on resident trust. Below is the exact scope of
              what CivicPilot processes and why.
            </p>
          </div>
        </header>

        <div className="cp-swiss-divider" />

        <div className="cp-swiss-section">
          <div className="cp-swiss-label">Policy</div>
          <div className="cp-swiss-list">
            {SECTIONS.map((sec) => (
              <article key={sec.index} className="cp-swiss-row">
                <span className="cp-swiss-index">{sec.index}</span>
                <div>
                  <h2 className="cp-swiss-row-title">{sec.title}</h2>
                  <p className="cp-swiss-row-desc">{sec.body}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
