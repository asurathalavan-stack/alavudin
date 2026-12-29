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
            <a className="btn btn-sm" href="/video-studio.html" target="_blank" rel="noreferrer">
              Video Studio
            </a>
            <a className="btn btn-primary btn-sm" href="/whiteboard-animator.html" target="_blank" rel="noreferrer">
              ↗ Open Fullscreen Tab
            </a>
          </div>
        </div>
        <div className="wb-hero-banner">
          <img
            src="/images/whiteboard-hand-hero.svg"
            alt="WHITEBOARD ANIMATION — hand holding a marker drawing hand-drawn illustrations"
            loading="eager"
          />
        </div>
        <div className="wb-showcase">
          <img
            src="/whiteboard-showcase.svg"
            alt="வெண்பலகை விளக்கம்: புவி வெப்பமடைதல் — hand-drawn whiteboard animation"
            loading="eager"
          />
          <div className="wb-showcase-copy">
            <span className="eyebrow">Whiteboard Skill Showcase</span>
            <h2>புவி வெப்பமடைதல்</h2>
            <p className="sub small">
              Hand-drawn SVG illustration with stroke-reveal animation — draw the subject first, then
              connect with arrows and reveal the label. Paper #FAF9F6 · ink #202124 · blue #2463EB · red #E44B45.
            </p>
            <a className="btn btn-sm" href="/whiteboard-showcase.svg" target="_blank" rel="noreferrer">Open SVG ↗</a>
          </div>
        </div>
        <div className="wb-embed-wrap">
          <iframe src="/whiteboard-animator.html" title="Whiteboard Animation Video Generator" allow="autoplay; fullscreen; clipboard-write" />
        </div>
      </div>
    </div>
  );
}
