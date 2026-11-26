const CHANNELS = [
  {
    index: 'General',
    title: 'Product & resident feedback',
    address: 'hello@civicpilot.org',
    description:
      'Questions, accessibility feedback, or suggestions for improving local issue routing.',
  },
  {
    index: 'Cities',
    title: 'Municipal & 311 pilots',
    address: 'cities@civicpilot.org',
    description:
      'Connect CivicPilot triage directly to your public works, transit, or parks intake.',
  },
  {
    index: 'Support',
    title: 'Map & privacy requests',
    address: 'support@civicpilot.org',
    description:
      'Report map pin corrections, duplicate merge reviews, or image removal requests.',
  },
];

export default function ContactPage() {
  return (
    <section className="cp-editorial-page cp-anim-page">
      <div className="cp-container cp-editorial-container">
        <header className="cp-swiss-header">
          <div className="cp-swiss-label">Contact</div>
          <div>
            <h1 className="cp-editorial-title">Direct lines, zero ticket queues.</h1>
            <p className="cp-editorial-lead">
              Reach the CivicPilot team directly depending on what you need.
            </p>
          </div>
        </header>

        <div className="cp-swiss-divider" />

        <div className="cp-swiss-section">
          <div className="cp-swiss-label">Channels</div>
          <div className="cp-swiss-list">
            {CHANNELS.map((channel) => (
              <article key={channel.index} className="cp-swiss-row">
                <span className="cp-swiss-index">{channel.index}</span>
                <div>
                  <h2 className="cp-swiss-row-title">{channel.title}</h2>
                  <a
                    href={`mailto:${channel.address}`}
                    className="cp-contact-address"
                  >
                    {channel.address}
                  </a>
                  <p className="cp-swiss-row-desc">{channel.description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
