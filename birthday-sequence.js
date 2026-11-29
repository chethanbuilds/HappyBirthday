/**
 * ✨ Birthday Surprise Sequence Orchestrator for Sundrii (Suha)
 * Integrates:
 *  1. Exact "For You" ASCII Envelope (letter.py) with radial burning
 *  2. Cursive Calligraphy Writing Animation (thankU3.py style)
 *  3. Descending sparkler line leading down to her Living ASCII Face Portrait
 *  - NO crackers, NO fireworks, NO extra popups, NO outer box
 */

(() => {
  'use strict';

  class BirthdayController {
    constructor() {
      this.introStage = document.getElementById('intro-stage');
      this.celebrationStage = document.getElementById('celebration-stage');
      this.portraitStage = document.getElementById('portrait-stage');

      this.envelopeViewer = null;
      this.handwritingEngine = null;

      this.init();
    }

    init() {
      // 1. Initialize Calligraphy Handwriting Engine (thankU3.py style)
      if (window.HandwritingEngine) {
        this.handwritingEngine = new window.HandwritingEngine(
          'handwriting-canvas',
          (tx, ty) => this.onTextFinished(tx, ty),
          (lx, ly) => this.onLineComplete(lx, ly)
        );
      }

      // 2. Initialize Exact ASCII Envelope Viewer (letter.py math & seal)
      if (window.EnvelopeViewer) {
        this.envelopeViewer = new window.EnvelopeViewer('envelope-canvas', () => {
          this.onEnvelopeOpened();
        });
      }
    }

    onEnvelopeOpened() {
      // Smoothly hide intro envelope stage
      if (this.introStage) {
        this.introStage.classList.add('fade-out');
        setTimeout(() => {
          this.introStage.style.display = 'none';
        }, 650);
      }

      // Transition to Calligraphy Writing Stage
      if (this.celebrationStage) {
        this.celebrationStage.classList.add('active');
      }

      // Start calligraphy handwriting animation
      if (this.handwritingEngine) {
        setTimeout(() => {
          this.handwritingEngine.start();
        }, 350);
      }
    }

    onTextFinished(textX, textY) {
      // Wishes "Happy Birthday Sundrii" and "Stay Happy" have been inscribed.
    }

    onLineComplete(lineX, lineY) {
      // The cursive wish has finished writing!
      // Smoothly reveal her Living ASCII face portrait directly below the text
      setTimeout(() => {
        this.revealPortrait();
      }, 450);
    }

    revealPortrait() {
      if (this.portraitStage) {
        this.portraitStage.classList.add('active');
      }

      // Initialize / start Living ASCII Portrait from t = 0
      if (window.__WALLPAPER__) {
        if (typeof window.__WALLPAPER__.start === 'function') {
          window.__WALLPAPER__.start();
        } else if (typeof window.__WALLPAPER__.restart === 'function') {
          window.__WALLPAPER__.restart();
        } else if (typeof window.__WALLPAPER__.clearElapsed === 'function') {
          window.__WALLPAPER__.clearElapsed();
        }
        if (typeof window.__WALLPAPER__.resize === 'function') {
          window.__WALLPAPER__.resize();
        }
      } else {
        window.dispatchEvent(new Event('resize'));
      }
    }
  }

  // Auto-initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => new BirthdayController());
  } else {
    new BirthdayController();
  }
})();
