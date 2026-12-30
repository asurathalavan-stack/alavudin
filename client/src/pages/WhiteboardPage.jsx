import React from 'react';

export default function WhiteboardPage() {
  return (
    <div className="page" style={{ paddingTop: 16, paddingBottom: 16 }}>
      <div className="container" style={{ width: 'min(1520px, 97vw)' }}>
        <div className="page-head" style={{ marginBottom: 10 }}>
          <div>
            <span className="eyebrow">✏️ Inkplainer Whiteboard Studio · WHTB</span>
            <h1 style={{ fontSize: 'clamp(22px, 2.8vw, 32px)', marginBottom: 4 }}>Inkplainer Whiteboard Animation</h1>
            <p className="sub small" style={{ margin: 0 }}>
              Open-source whiteboard video maker powered by{' '}
              <a href="https://github.com/NadirWeb-App/Inkplainer-OS" target="_blank" rel="noreferrer">
                Inkplainer-OS
              </a>{' '}
              (Apache 2.0). Layers, text, slicer, smooth hand movement, and 720p–1440p MP4 / WebM export — all in your browser.
            </p>
          </div>
          <div className="row tight">
            <a className="btn btn-primary btn-sm" href="/whiteboard/index.html" target="_blank" rel="noreferrer">
              ↗ Open Fullscreen
            </a>
          </div>
        </div>
        <div className="wb-embed-wrap">
          <iframe
            src="/whiteboard/index.html"
            title="Inkplainer Whiteboard Animation Maker"
            allow="fullscreen; clipboard-write; autoplay"
            loading="eager"
          />
        </div>
      </div>
    </div>
  );
}
