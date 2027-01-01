// Virtual Desktop Window Manager
// Freely draggable & resizable on ALL screen sizes (including small windows & mobile),
// windows float above the Dock, and the green traffic-light toggles Fullscreen <-> Desktop.

export class WindowManager {
  constructor(stageEl, options = {}) {
    this.stageEl = stageEl;
    this.onStateChange = options.onStateChange || (() => {});
    this.getContext = options.getContext;
    this.windows = new Map();
    this.zCounter = 100;
    this.focusedId = null;
    this.standaloneId = null;
  }

  open(app, { standalone = false } = {}) {
    if (!app) return;

    if (standalone) {
      this.standaloneId = app.id;
      document.body.classList.add('standalone-mode');
      this.updateUrl(app.route);
    } else if (this.standaloneId && this.standaloneId !== app.id) {
      this.exitStandalone();
    }

    const existing = this.windows.get(app.id);
    if (existing) {
      existing.minimized = false;
      existing.el.classList.remove('minimized');
      if (standalone) {
        existing.el.classList.add('standalone-active');
      }
      this.focus(app.id);
      this.onStateChange();
      return;
    }

    const winEl = document.createElement('section');
    winEl.className = `glass-window liquid-glass-window opening${app.fullBleed ? ' app-fullbleed' : ''}`;
    winEl.dataset.appId = app.id;
    winEl.setAttribute('role', 'dialog');
    winEl.setAttribute('aria-label', app.name);

    const stageRect = this.stageEl.getBoundingClientRect();
    const isSmall = window.innerWidth <= 768;

    // On mobile/small screens, size slightly smaller than full viewport so users can immediately drag it freely!
    const width = isSmall
      ? Math.min(app.defaultSize.width, Math.max(268, stageRect.width - 28))
      : Math.min(app.defaultSize.width, Math.max(300, stageRect.width - 36));
    const height = isSmall
      ? Math.min(app.defaultSize.height, Math.max(280, stageRect.height - 108))
      : Math.min(app.defaultSize.height, Math.max(280, stageRect.height - 96));

    const offsetCascade = (this.windows.size % 5) * (isSmall ? 16 : 24);
    const defaultLeft = isSmall
      ? Math.round((stageRect.width - width) / 2) + offsetCascade
      : app.defaultPos.x + offsetCascade;
    const defaultTop = isSmall
      ? 12 + offsetCascade
      : app.defaultPos.y + offsetCascade;

    const clampedX = Math.max(10, Math.min(defaultLeft, Math.max(10, stageRect.width - width - 10)));
    const clampedY = Math.max(8, Math.min(defaultTop, Math.max(8, stageRect.height - height - 16)));

    winEl.style.width = `${width}px`;
    winEl.style.height = `${height}px`;
    winEl.style.left = `${clampedX}px`;
    winEl.style.top = `${clampedY}px`;

    winEl.innerHTML = `
      <header class="window-titlebar">
        <div class="window-controls">
          <button type="button" class="win-dot close" data-win-act="close" title="닫기" aria-label="창 닫기"></button>
          <button type="button" class="win-dot minimize" data-win-act="minimize" title="최소화" aria-label="창 최소화"></button>
          <button type="button" class="win-dot maximize" data-win-act="fullscreen" title="전체 화면 / 데스크톱 전환" aria-label="전체 화면 전환"></button>
        </div>
        <div class="window-title-group">
          <span data-el="window-title"></span>
        </div>
        <span class="window-title-spacer" aria-hidden="true"></span>
      </header>
      <div class="window-body"></div>
      <div class="resize-handle n" data-resize="n"></div>
      <div class="resize-handle s" data-resize="s"></div>
      <div class="resize-handle e" data-resize="e"></div>
      <div class="resize-handle w" data-resize="w"></div>
      <div class="resize-handle nw" data-resize="nw"></div>
      <div class="resize-handle ne" data-resize="ne"></div>
      <div class="resize-handle sw" data-resize="sw"></div>
      <div class="resize-handle se" data-resize="se"></div>
    `;
    winEl.querySelector('[data-el="window-title"]').textContent = String(app.name ?? '');

    if (standalone) {
      winEl.classList.add('standalone-active');
    }

    this.stageEl.appendChild(winEl);

    const bodyEl = winEl.querySelector('.window-body');
    let cleanup = null;
    if (typeof app.mount === 'function') {
      cleanup = app.mount(bodyEl, this.getContext(), winEl) || null;
    } else if (app.iframeUrl) {
      try {
        const parsed = new URL(app.iframeUrl, window.location.origin);
        if (parsed.protocol === 'https:' || parsed.origin === window.location.origin) {
          bodyEl.style.padding = '0';
          const frame = document.createElement('iframe');
          frame.src = parsed.href;
          frame.title = String(app.name || '');
          frame.sandbox = 'allow-scripts allow-forms';
          frame.referrerPolicy = 'no-referrer';
          frame.className = 'window-iframe';
          bodyEl.appendChild(frame);
        }
      } catch {
        // Ignore invalid iframe URL
      }
    }

    const record = {
      app,
      el: winEl,
      minimized: false,
      cleanup
    };
    this.windows.set(app.id, record);

    this.wireWindowInteractions(record);

    requestAnimationFrame(() => {
      winEl.classList.remove('opening');
    });

    this.focus(app.id);
    this.onStateChange();
  }

  wireWindowInteractions(record) {
    const { el, app } = record;
    const titlebar = el.querySelector('.window-titlebar');

    el.addEventListener('pointerdown', () => {
      this.focus(app.id);
    });

    el.addEventListener('pointermove', (e) => {
      const rect = el.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
      const py = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
      el.style.setProperty('--mx', `${px.toFixed(1)}%`);
      el.style.setProperty('--my', `${py.toFixed(1)}%`);
    }, { passive: true });

    el.querySelector('[data-win-act="close"]').addEventListener('click', (e) => {
      e.stopPropagation();
      this.close(app.id);
    });

    el.querySelector('[data-win-act="minimize"]').addEventListener('click', (e) => {
      e.stopPropagation();
      this.minimize(app.id);
    });

    // Green button toggles Fullscreen <-> Desktop mode!
    el.querySelector('[data-win-act="fullscreen"]').addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleFullscreen(app.id);
    });

    titlebar.addEventListener('dblclick', (e) => {
      if (e.target.closest('button')) return;
      this.toggleFullscreen(app.id);
    });

    // Free dragging on Desktop, Small Windows, AND Mobile touch!
    titlebar.addEventListener('pointerdown', (e) => {
      if (this.standaloneId === app.id) return;
      if (e.target.closest('button')) return;

      e.preventDefault();
      this.focus(app.id);
      el.classList.add('dragging');
      titlebar.setPointerCapture?.(e.pointerId);

      const startX = e.clientX;
      const startY = e.clientY;
      const origLeft = el.offsetLeft;
      const origTop = el.offsetTop;
      const stageRect = this.stageEl.getBoundingClientRect();

      const onMove = (ev) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        const keepVisibleX = Math.min(110, el.offsetWidth * 0.45);
        const nextLeft = Math.max(-el.offsetWidth + keepVisibleX, Math.min(stageRect.width - keepVisibleX, origLeft + dx));
        // Allow dragging all the way down over the Dock while keeping the titlebar grabbable
        const nextTop = Math.max(0, Math.min(stageRect.height - 46, origTop + dy));
        el.style.left = `${nextLeft}px`;
        el.style.top = `${nextTop}px`;
      };

      const onUp = (ev) => {
        el.classList.remove('dragging');
        titlebar.releasePointerCapture?.(ev.pointerId);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    });

    // 8-Direction Resizing (Top, Bottom, Left, Right + all 4 corners) on Desktop & Small Screens
    el.querySelectorAll('.resize-handle').forEach((handle) => {
      handle.addEventListener('pointerdown', (e) => {
        if (this.standaloneId === app.id) return;
        e.preventDefault();
        e.stopPropagation();
        this.focus(app.id);
        el.classList.add('resizing');
        handle.setPointerCapture?.(e.pointerId);

        const dir = handle.dataset.resize;
        const startX = e.clientX;
        const startY = e.clientY;
        const origLeft = el.offsetLeft;
        const origTop = el.offsetTop;
        const origW = el.offsetWidth;
        const origH = el.offsetHeight;
        const origRight = origLeft + origW;
        const origBottom = origTop + origH;
        const stageRect = this.stageEl.getBoundingClientRect();
        const isSmall = window.innerWidth <= 768;
        const minW = isSmall ? 260 : 280;
        const minH = isSmall ? 240 : 260;

        const onMove = (ev) => {
          const dx = ev.clientX - startX;
          const dy = ev.clientY - startY;

          if (dir.includes('e')) {
            const maxW = Math.max(minW, stageRect.width - origLeft - 4);
            const w = Math.max(minW, Math.min(maxW, origW + dx));
            el.style.width = `${w}px`;
          }
          if (dir.includes('w')) {
            const maxW = Math.max(minW, origRight);
            const w = Math.max(minW, Math.min(maxW, origW - dx));
            el.style.width = `${w}px`;
            el.style.left = `${origRight - w}px`;
          }
          if (dir.includes('s')) {
            const maxH = Math.max(minH, stageRect.height - origTop - 4);
            const h = Math.max(minH, Math.min(maxH, origH + dy));
            el.style.height = `${h}px`;
          }
          if (dir.includes('n')) {
            const maxH = Math.max(minH, origBottom);
            const h = Math.max(minH, Math.min(maxH, origH - dy));
            el.style.height = `${h}px`;
            el.style.top = `${origBottom - h}px`;
          }
        };

        const onUp = (ev) => {
          el.classList.remove('resizing');
          handle.releasePointerCapture?.(ev.pointerId);
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onUp);
        };

        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
      });
    });
  }

  focus(appId) {
    const target = this.windows.get(appId);
    if (!target) return;

    this.focusedId = appId;
    this.zCounter += 1;
    target.el.style.zIndex = String(this.zCounter);

    for (const [id, rec] of this.windows.entries()) {
      rec.el.classList.toggle('focused', id === appId);
    }
    this.onStateChange();
  }

  minimize(appId) {
    const rec = this.windows.get(appId);
    if (!rec) return;
    if (this.standaloneId === appId) {
      this.exitStandalone();
    }
    rec.minimized = true;
    rec.el.classList.add('minimized');
    rec.el.classList.remove('focused');
    if (this.focusedId === appId) {
      this.focusedId = null;
      this.focusTopVisible();
    }
    this.onStateChange();
  }

  toggleFullscreen(appId) {
    if (this.standaloneId === appId) {
      this.exitStandalone();
    } else {
      this.enterStandalone(appId);
    }
  }

  enterStandalone(appId) {
    const rec = this.windows.get(appId);
    if (!rec) return;
    this.standaloneId = appId;
    document.body.classList.add('standalone-mode');
    for (const [id, r] of this.windows.entries()) {
      r.el.classList.toggle('standalone-active', id === appId);
      if (id === appId) {
        r.minimized = false;
        r.el.classList.remove('minimized');
      }
      // Leave other open windows untouched (never minimize them!)
    }
    this.updateUrl(rec.app.route);
    this.focus(appId);
    this.onStateChange();
  }

  exitStandalone() {
    this.standaloneId = null;
    document.body.classList.remove('standalone-mode');
    for (const rec of this.windows.values()) {
      rec.el.classList.remove('standalone-active');
    }
    this.updateUrl('/');
    this.onStateChange();
  }

  close(appId) {
    const rec = this.windows.get(appId);
    if (!rec) return;
    if (this.standaloneId === appId) {
      this.exitStandalone();
    }
    if (typeof rec.cleanup === 'function') {
      rec.cleanup();
    }
    rec.el.remove();
    this.windows.delete(appId);
    if (this.focusedId === appId) {
      this.focusedId = null;
      this.focusTopVisible();
    }
    this.onStateChange();
  }

  focusTopVisible() {
    let topRec = null;
    let topZ = -1;
    for (const rec of this.windows.values()) {
      if (rec.minimized) continue;
      const z = Number.parseInt(rec.el.style.zIndex || '0', 10);
      if (z > topZ) {
        topZ = z;
        topRec = rec;
      }
    }
    if (topRec) this.focus(topRec.app.id);
  }

  toggleFromDock(app) {
    const rec = this.windows.get(app.id);
    if (!rec) {
      this.open(app);
      return;
    }
    if (rec.minimized) {
      rec.minimized = false;
      rec.el.classList.remove('minimized');
      this.focus(app.id);
      return;
    }
    if (this.focusedId === app.id) {
      this.minimize(app.id);
    } else {
      this.focus(app.id);
    }
  }

  isRunning(appId) {
    return this.windows.has(appId);
  }

  updateUrl(path) {
    try {
      if (window.location.pathname !== path) {
        window.history.pushState({}, '', path);
      }
    } catch {
      // Ignore
    }
  }
}
