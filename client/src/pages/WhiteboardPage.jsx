import React from 'react';

export default function WhiteboardPage() {
  return (
    <div className="page" style={{ paddingTop: 20, paddingBottom: 24 }}>
      <div className="container" style={{ width: 'min(1440px, 96vw)' }}>
        <div className="page-head" style={{ marginBottom: 12 }}>
          <div>
            <span className="eyebrow">✏️ Whiteboard Animation Studio</span>
            <h1 style={{ fontSize: 'clamp(22px, 2.8vw, 32px)', marginBottom: 4 }}>Whiteboard Animator</h1>
            <p className="sub small" style={{ margin: 0 }}>
              Hand-drawn SVG stroke reveal with live dry-erase marker cursor, 6 layouts, Tamil &amp; English voiceover, and 16:9 Record View (press <b>H</b> inside for OBS).
            </p>
          </div>
          <div className="row tight">
            <a className="btn btn-primary btn-sm" href="/whiteboard-animator.html" target="_blank" rel="noreferrer">
              ↗ Open Fullscreen Tab
            </a>
          </div>
        </div>
        <div className="wb-embed-wrap">
          <iframe src="/whiteboard-animator.html" title="Whiteboard Animation Video Generator" allow="autoplay; fullscreen; clipboard-write" />
        </div>
      </div>
    </div>
  );
}
