/**
 * ✨ Exact ASCII Envelope Canvas Component for Sundrii (Suha)
 * Faithfully ports the geometry and aesthetics of letter.py
 * Features:
 *  - 100% exact math & colors: airmail slashes, dark creases, parchment texture, ink "FOR YOU", purple wax heart seal
 *  - Burning animation with radial embers on click
 *  - Fully responsive with HiDPI canvas rendering
 */

(() => {
  'use strict';

  class EnvelopeViewer {
    constructor(canvasId, onOpenCallback) {
      this.canvas = document.getElementById(canvasId);
      if (!this.canvas) return;

      this.ctx = this.canvas.getContext('2d');
      this.data = window.ENVELOPE_DATA;
      this.onOpen = onOpenCallback;

      this.isBurning = false;
      this.burnProgress = 0.0;
      this.burnDuration = 1800; // ms
      this.burnStart = 0;
      this.embers = [];
      this.ambientStars = [];

      this.baseW = (this.data && this.data.width) || 560;
      this.baseH = (this.data && this.data.height) || 360;
      this.cols = (this.data && this.data.cols) || 70;
      this.rows = (this.data && this.data.rows) || 36;
      this.igx = (this.data && this.data.igx) || (this.baseW / 2);
      this.igy = (this.data && this.data.igy) || (this.baseH * 0.52);

      this.hover = false;
      this.hoverTime = 0;

      this.initStars();
      this.resize();
      this.bindEvents();
      this.animate = this.animate.bind(this);
      requestAnimationFrame(this.animate);
    }

    initStars() {
      this.ambientStars = [];
      for (let i = 0; i < 28; i++) {
        this.ambientStars.push({
          x: Math.random() * this.baseW,
          y: Math.random() * this.baseH,
          ch: ['.', '*', '+', '·', '°'][Math.floor(Math.random() * 5)],
          phase: Math.random() * Math.PI * 2,
          speed: 1.2 + Math.random() * 2.0,
          size: 7 + Math.random() * 4
        });
      }
    }

    resize() {
      if (!this.canvas) return;
      const rect = this.canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

      this.displayWidth = rect.width || this.baseW;
      this.displayHeight = rect.height || this.baseH;

      this.canvas.width = Math.round(this.displayWidth * dpr);
      this.canvas.height = Math.round(this.displayHeight * dpr);

      this.scaleX = (this.displayWidth * dpr) / this.baseW;
      this.scaleY = (this.displayHeight * dpr) / this.baseH;
    }

    bindEvents() {
      const container = this.canvas.parentElement;
      if (container) {
        container.addEventListener('mouseenter', () => { this.hover = true; });
        container.addEventListener('mouseleave', () => { this.hover = false; });
        container.addEventListener('click', () => { this.triggerBurn(); });
      }

      this.canvas.addEventListener('click', (e) => {
        e.stopPropagation();
        this.triggerBurn();
      });

      this.canvas.addEventListener('touchstart', (e) => {
        e.stopPropagation();
        this.triggerBurn();
      }, { passive: true });

      // Auto-trigger if untouched after 5.5s (matching letter.py auto T_CLICK = 4.55s)
      this.autoTimer = setTimeout(() => {
        if (!this.isBurning) this.triggerBurn();
      }, 5500);

      window.addEventListener('resize', () => {
        this.resize();
      });
    }

    triggerBurn() {
      if (this.isBurning) return;
      if (this.autoTimer) {
        clearTimeout(this.autoTimer);
        this.autoTimer = null;
      }
      this.isBurning = true;
      this.burnStart = performance.now();

      // Spawn initial burst of embers from wax seal
      for (let i = 0; i < 45; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.0 + Math.random() * 4.5;
        this.embers.push({
          x: this.igx,
          y: this.igy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 1.2,
          life: 1.0,
          decay: 0.012 + Math.random() * 0.02,
          color: Math.random() > 0.35 ? '#ffb732' : '#ff4757',
          ch: ['*', '.', '✦', '+'][Math.floor(Math.random() * 4)]
        });
      }
    }

    updateEmbers(dt) {
      if (!this.isBurning) return;

      // Spawn new embers along the burning flame front
      if (this.burnProgress < 0.98) {
        const spawnCount = Math.floor(6 + Math.random() * 8);
        for (let i = 0; i < spawnCount; i++) {
          const ang = Math.random() * Math.PI * 2;
          const radius = (this.burnProgress * 280) + (Math.random() - 0.5) * 20;
          const ex = this.igx + Math.cos(ang) * radius;
          const ey = this.igy + Math.sin(ang) * (radius * 0.7);

          if (ex >= 0 && ex <= this.baseW && ey >= 0 && ey <= this.baseH) {
            this.embers.push({
              x: ex,
              y: ey,
              vx: (Math.random() - 0.5) * 2.2,
              vy: -1.5 - Math.random() * 2.5,
              life: 1.0,
              decay: 0.02 + Math.random() * 0.03,
              color: Math.random() > 0.4 ? '#ffa502' : '#ff6b81',
              ch: ['*', '.', '·', '✦'][Math.floor(Math.random() * 4)]
            });
          }
        }
      }

      for (let i = this.embers.length - 1; i >= 0; i--) {
        const p = this.embers[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.035; // gentle upward draft / gravity balance
        p.life -= p.decay;
        if (p.life <= 0) {
          this.embers.splice(i, 1);
        }
      }
    }

    animate(now) {
      if (!this.ctx || !this.data) return;

      const dt = 16.6;
      this.hoverTime += dt * 0.002;

      if (this.isBurning) {
        const elapsed = now - this.burnStart;
        this.burnProgress = Math.min(1.0, elapsed / this.burnDuration);
        this.updateEmbers(dt);

        if (this.burnProgress >= 1.0 && this.embers.length === 0) {
          if (typeof this.onOpen === 'function') {
            this.onOpen();
            return; // stop envelope loop
          }
        }
      }

      this.render();
      requestAnimationFrame(this.animate);
    }

    render() {
      const ctx = this.ctx;
      const w = this.canvas.width;
      const h = this.canvas.height;

      // Dark background matching letter.py BG = (0.010, 0.007, 0.012)
      ctx.fillStyle = '#030204';
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.scale(this.scaleX, this.scaleY);

      // 1. Ambient background stars
      const nowSec = performance.now() * 0.001;
      ctx.font = 'bold 9px "Cascadia Mono", "Consolas", "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (let i = 0; i < this.ambientStars.length; i++) {
        const s = this.ambientStars[i];
        const alpha = 0.2 + 0.5 * Math.sin(nowSec * s.speed + s.phase);
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
        ctx.fillText(s.ch, s.x, s.y);
      }

      // 2. Exact ASCII Envelope Cells
      const cw = this.baseW / this.cols;
      const ch = this.baseH / this.rows;
      const fontSize = Math.floor(ch * 1.05);
      ctx.font = `bold ${fontSize}px "Cascadia Mono", "Consolas", "Courier New", monospace`;

      const cells = this.data.cells;
      const burn = this.burnProgress;

      for (let i = 0; i < cells.length; i++) {
        const c = cells[i];

        // Burning check: cell burns away once progress surpasses its distance threshold
        if (this.isBurning && c.tb <= burn) {
          continue;
        }

        const px = c.c * cw + cw * 0.5;
        const py = c.r * ch + ch * 0.5;

        // Burning edge glow effect
        if (this.isBurning && Math.abs(c.tb - burn) < 0.07) {
          ctx.fillStyle = '#ff793f';
          ctx.shadowColor = '#ff5252';
          ctx.shadowBlur = 8;
        } else if (this.hover && c.tb < 0.18) {
          // Hover pulse on heart wax seal
          const pulse = 0.8 + 0.2 * Math.sin(this.hoverTime * 5);
          ctx.fillStyle = c.col;
          ctx.shadowColor = 'rgba(235, 77, 75, 0.6)';
          ctx.shadowBlur = Math.round(6 * pulse);
        } else {
          ctx.fillStyle = c.col;
          ctx.shadowColor = 'transparent';
          ctx.shadowBlur = 0;
        }

        ctx.fillText(c.ch, px, py);
      }

      // 3. Render burning embers
      if (this.embers.length > 0) {
        ctx.font = 'bold 11px "Cascadia Mono", "Consolas", monospace';
        for (let i = 0; i < this.embers.length; i++) {
          const p = this.embers[i];
          ctx.fillStyle = p.color;
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 10;
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.fillText(p.ch, p.x, p.y);
        }
        ctx.globalAlpha = 1.0;
        ctx.shadowBlur = 0;
      }

      ctx.restore();
    }
  }

  window.EnvelopeViewer = EnvelopeViewer;
})();
