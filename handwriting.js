/**
 * ✨ Cursive Calligraphy Handwriting Engine (inspired by thankU3.py)
 * Features:
 *  - Faithful port of thankU3.py stroke rendering:
 *    * Soft luminous glow stroke (width ~7, additive blend)
 *    * Crisp stardust core stroke (width ~2)
 *    * Glowing pen tip: outer halo radius 9 + inner core radius 5
 *    * Falling sparkler dust with gravity and lifespan
 *  - Sequentially writes:
 *    1. "Happy Birthday Sundrii"
 *    2. "Stay Happy" (clean and simple, only the wish)
 *  - From the end of the wish, an elegant sparkler line descends smoothly downward
 *  - When the line reaches the target, a celebratory burst detonates and her Living ASCII portrait appears!
 */

(() => {
  'use strict';

  class HandwritingEngine {
    constructor(canvasId, onTextFinished, onLineComplete) {
      this.canvas = document.getElementById(canvasId);
      if (!this.canvas) return;

      this.ctx = this.canvas.getContext('2d');
      this.data = window.HANDWRITING_DATA;
      this.onTextFinished = onTextFinished;
      this.onLineComplete = onLineComplete;

      // Offscreen layer surfaces matching thankU3.py glow & trail surfaces
      this.glowCanvas = document.createElement('canvas');
      this.glowCtx = this.glowCanvas.getContext('2d');

      this.trailCanvas = document.createElement('canvas');
      this.trailCtx = this.trailCanvas.getContext('2d');

      this.sparks = [];
      this.idx = 0;
      this.prev = null;
      this.speed = 26; // Smooth, elegant writing cadence (~6.5s)
      this.active = false;
      this.isCompleted = false;
      this.textFinishedFired = false;

      this.resize();
      window.addEventListener('resize', () => this.resize());

      this.animate = this.animate.bind(this);
      requestAnimationFrame(this.animate);
    }

    resize() {
      if (!this.canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = dpr;

      this.canvas.width = Math.round(this.width * dpr);
      this.canvas.height = Math.round(this.height * dpr);

      // Preserve existing drawings on offscreen layers when resizing
      const oldGlow = document.createElement('canvas');
      oldGlow.width = this.glowCanvas.width || 1;
      oldGlow.height = this.glowCanvas.height || 1;
      const oldGCtx = oldGlow.getContext('2d');
      oldGCtx.drawImage(this.glowCanvas, 0, 0);

      const oldTrail = document.createElement('canvas');
      oldTrail.width = this.trailCanvas.width || 1;
      oldTrail.height = this.trailCanvas.height || 1;
      const oldTCtx = oldTrail.getContext('2d');
      oldTCtx.drawImage(this.trailCanvas, 0, 0);

      this.glowCanvas.width = this.canvas.width;
      this.glowCanvas.height = this.canvas.height;
      this.trailCanvas.width = this.canvas.width;
      this.trailCanvas.height = this.canvas.height;

      this.glowCtx.drawImage(oldGlow, 0, 0);
      this.trailCtx.drawImage(oldTrail, 0, 0);

      // Calculate scale to fit 1000x750 virtual coordinate space
      const baseW = (this.data && this.data.width) || 1000;
      const baseH = (this.data && this.data.height) || 750;

      // Ensure text is comfortably placed in the upper portion
      const maxW = this.width * 0.94;
      const maxH = this.height * 0.72;
      this.scale = Math.min(maxW / baseW, maxH / baseH);

      this.offsetX = (this.width - baseW * this.scale) * 0.5;
      this.offsetY = Math.max(20, (this.height - baseH * this.scale) * 0.12);
    }

    start() {
      this.active = true;
      this.idx = 0;
      this.prev = null;
      this.sparks = [];
      this.textFinishedFired = false;
      this.isCompleted = false;

      // Clear layers
      this.glowCtx.clearRect(0, 0, this.glowCanvas.width, this.glowCanvas.height);
      this.trailCtx.clearRect(0, 0, this.trailCanvas.width, this.trailCanvas.height);
    }

    mapPoint(pt) {
      const sx = (this.offsetX + pt[0] * this.scale) * this.dpr;
      const sy = (this.offsetY + pt[1] * this.scale) * this.dpr;
      return [sx, sy];
    }

    update() {
      if (!this.active || !this.data || !this.data.points) return;

      const pts = this.data.points;
      const textEnd = this.data.textEndIndex || (pts.length - 80);

      // Advance by SPEED points per frame (just like thankU3.py)
      for (let s = 0; s < this.speed; s++) {
        if (this.idx >= pts.length) {
          if (!this.isCompleted) {
            this.isCompleted = true;
            if (typeof this.onLineComplete === 'function') {
              const lastMapped = this.mapPoint(pts[pts.length - 1]);
              this.onLineComplete(lastMapped[0] / this.dpr, lastMapped[1] / this.dpr);
            }
          }
          break;
        }

        const raw = pts[this.idx];
        const isNew = raw[2] === 1;
        const cur = this.mapPoint(raw);

        // Check if text portion just completed and descending line is starting
        if (this.idx >= textEnd && !this.textFinishedFired) {
          this.textFinishedFired = true;
          if (typeof this.onTextFinished === 'function') {
            this.onTextFinished(cur[0] / this.dpr, cur[1] / this.dpr);
          }
        }

        if (this.prev !== null && !isNew) {
          // Glow layer (outer luminous glow, clean and readable)
          this.glowCtx.save();
          this.glowCtx.lineWidth = 4.8 * this.dpr * this.scale;
          this.glowCtx.lineCap = 'round';
          this.glowCtx.lineJoin = 'round';
          // Luminous glow matching thankU3.py glow layer (45, 70, 130)
          this.glowCtx.strokeStyle = 'rgba(75, 120, 235, 0.55)';
          this.glowCtx.shadowColor = '#4b7bec';
          this.glowCtx.shadowBlur = 5 * this.dpr;
          this.glowCtx.beginPath();
          this.glowCtx.moveTo(this.prev[0], this.prev[1]);
          this.glowCtx.lineTo(cur[0], cur[1]);
          this.glowCtx.stroke();
          this.glowCtx.restore();

          // Trail layer (inner crisp, clear, readable calligraphy stroke)
          this.trailCtx.save();
          this.trailCtx.lineWidth = 1.85 * this.dpr * this.scale;
          this.trailCtx.lineCap = 'round';
          this.trailCtx.lineJoin = 'round';
          this.trailCtx.strokeStyle = 'rgb(245, 248, 255)';
          this.trailCtx.shadowColor = '#ffffff';
          this.trailCtx.shadowBlur = 2.0 * this.dpr;
          this.trailCtx.beginPath();
          this.trailCtx.moveTo(this.prev[0], this.prev[1]);
          this.trailCtx.lineTo(cur[0], cur[1]);
          this.trailCtx.stroke();
          this.trailCtx.restore();
        }

        this.prev = cur;
        this.idx++;

        // Spawn falling sparkler dust from pen tip (random < 0.70 from thankU3.py)
        if (Math.random() < 0.75) {
          const vx = (Math.random() - 0.5) * 1.8 * this.dpr;
          const vy = (Math.random() * -1.6 + 0.5) * this.dpr;
          const maxLife = 25 + Math.floor(Math.random() * 30);
          this.sparks.push({
            x: cur[0],
            y: cur[1],
            vx: vx,
            vy: vy,
            life: maxLife,
            maxLife: maxLife
          });
        }
      }

      // Update falling sparks with gravity (s[3] += 0.035 in thankU3.py)
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const sp = this.sparks[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.vy += 0.045 * this.dpr;
        sp.life--;
        if (sp.life <= 0) {
          this.sparks.splice(i, 1);
        }
      }
    }

    animate() {
      if (!this.ctx) return;

      this.update();

      const ctx = this.ctx;
      const w = this.canvas.width;
      const h = this.canvas.height;

      // Clear main canvas for this frame
      ctx.clearRect(0, 0, w, h);

      if (this.active) {
        ctx.save();

        // 1. Blit glow layer with additive blending (pygame.BLEND_RGB_ADD)
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.glowCanvas, 0, 0);

        // 2. Blit trail layer with additive blending
        ctx.drawImage(this.trailCanvas, 0, 0);

        // 3. Render falling sparkler sparks from pen tip
        for (let i = 0; i < this.sparks.length; i++) {
          const sp = this.sparks[i];
          const v = Math.round(255 * (sp.life / sp.maxLife));
          ctx.fillStyle = `rgb(${v}, ${Math.round(v * 0.88)}, ${Math.round(v * 0.75)})`;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 1.4 * this.dpr, 0, Math.PI * 2);
          ctx.fill();
        }

        // 4. Render glowing pen tip at current position (while writing AND when stopped at landing point)
        if (this.prev) {
          const isAtEnd = this.idx >= (this.data ? this.data.points.length : 0);
          const pulse = isAtEnd ? (1.0 + 0.28 * Math.sin(performance.now() * 0.008)) : 1.0;

          // Outer halo (delicate glowing pen tip)
          ctx.fillStyle = isAtEnd ? 'rgba(255, 220, 140, 0.50)' : 'rgba(160, 180, 220, 0.40)';
          ctx.shadowColor = isAtEnd ? '#ffb703' : '#ffd700';
          ctx.shadowBlur = (isAtEnd ? 10 : 8) * this.dpr;
          ctx.beginPath();
          ctx.arc(this.prev[0], this.prev[1], 5.5 * this.dpr * pulse, 0, Math.PI * 2);
          ctx.fill();

          // Inner core
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(this.prev[0], this.prev[1], 2.6 * this.dpr * pulse, 0, Math.PI * 2);
          ctx.fill();

          // While resting at the stopping point, emit subtle stardust embers
          if (isAtEnd && Math.random() < 0.25) {
            const ang = Math.random() * Math.PI * 2;
            const spd = (0.4 + Math.random() * 1.2) * this.dpr;
            this.sparks.push({
              x: this.prev[0],
              y: this.prev[1],
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 0.3 * this.dpr,
              life: 25 + Math.floor(Math.random() * 25),
              maxLife: 50
            });
          }
        }

        ctx.restore();
      }

      requestAnimationFrame(this.animate);
    }
  }

  window.HandwritingEngine = HandwritingEngine;
})();
