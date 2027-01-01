// Graceful Per-Digit Odometer / Slot-Roll Numeral Engine
// Uses percentage-exact GPU translate3d (-digit * 10%) + soft vertical feather mask + gentle wave stagger
// so numbers glide smoothly up and down at any font size without jitter or clipping.

const DIGITS_HTML =
  '<span>0</span><span>1</span><span>2</span><span>3</span><span>4</span>' +
  '<span>5</span><span>6</span><span>7</span><span>8</span><span>9</span>';

const EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';
const DURATION_MS = 640;
const STAGGER_MS = 34;

export class RollingNumber {
  constructor(hostEl, initialText = '') {
    this.hostEl = hostEl;
    this.hostEl.classList.add('rolling-num');
    this.lastText = '';
    this.slots = [];
    if (initialText) {
      this.set(initialText, false);
    }
  }

  set(nextText, animate = true) {
    const str = String(nextText ?? '');
    if (str === this.lastText && this.slots.length > 0) return;

    const chars = Array.from(str);
    const prevChars = Array.from(this.lastText);
    const isNumeric = /^[\d.,\-]+$/.test(str);
    const wasNumeric = /^[\d.,\-]+$/.test(this.lastText);

    if (!animate || !isNumeric || !wasNumeric || chars.length !== prevChars.length) {
      this.rebuild(chars, animate && wasNumeric && isNumeric, prevChars);
    } else {
      this.updateInPlace(chars);
    }

    this.lastText = str;
  }

  rebuild(chars, animateEnter, prevChars) {
    const prevRightOffset = prevChars.length - chars.length;
    this.hostEl.innerHTML = '';
    this.slots = [];

    const totalDigits = chars.filter((c) => c >= '0' && c <= '9').length;
    let digitIdx = 0;

    chars.forEach((ch, idx) => {
      if (ch >= '0' && ch <= '9') {
        const targetDigit = Number(ch);
        const prevCh = prevChars[idx + prevRightOffset];
        const startDigit =
          animateEnter && prevCh >= '0' && prevCh <= '9'
            ? Number(prevCh)
            : animateEnter
              ? (targetDigit + 9) % 10
              : targetDigit;

        const slotEl = document.createElement('span');
        slotEl.className = 'roll-slot';

        const trackEl = document.createElement('span');
        trackEl.className = 'roll-track';
        trackEl.innerHTML = DIGITS_HTML;
        trackEl.style.transition = 'none';
        trackEl.style.transform = `translate3d(0, ${-startDigit * 10}%, 0)`;

        slotEl.appendChild(trackEl);
        this.hostEl.appendChild(slotEl);

        const stagger = Math.max(0, totalDigits - 1 - digitIdx) * STAGGER_MS;
        this.slots.push({ type: 'digit', el: slotEl, trackEl, val: targetDigit });

        if (animateEnter && startDigit !== targetDigit) {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              trackEl.style.transition = `transform ${DURATION_MS}ms ${EASING} ${stagger}ms`;
              trackEl.style.transform = `translate3d(0, ${-targetDigit * 10}%, 0)`;
            });
          });
        } else {
          requestAnimationFrame(() => {
            trackEl.style.transition = `transform ${DURATION_MS}ms ${EASING} ${stagger}ms`;
          });
        }
        digitIdx += 1;
      } else {
        const charEl = document.createElement('span');
        charEl.className = 'roll-char';
        charEl.textContent = ch;
        this.hostEl.appendChild(charEl);
        this.slots.push({ type: 'char', el: charEl, val: ch });
      }
    });
  }

  updateInPlace(chars) {
    for (let i = 0; i < chars.length; i++) {
      const wantDigit = chars[i] >= '0' && chars[i] <= '9';
      const slot = this.slots[i];
      if (!slot || (wantDigit ? slot.type !== 'digit' : slot.type !== 'char')) {
        this.rebuild(chars, true, Array.from(this.lastText));
        return;
      }
    }

    const totalDigits = this.slots.filter((s) => s.type === 'digit').length;
    let digitIdx = 0;

    for (let i = 0; i < chars.length; i++) {
      const slot = this.slots[i];
      if (slot.type === 'digit') {
        const nextDigit = Number(chars[i]);
        const stagger = Math.max(0, totalDigits - 1 - digitIdx) * STAGGER_MS;
        if (slot.val !== nextDigit) {
          slot.val = nextDigit;
          slot.trackEl.style.transition = `transform ${DURATION_MS}ms ${EASING} ${stagger}ms`;
          slot.trackEl.style.transform = `translate3d(0, ${-nextDigit * 10}%, 0)`;
        }
        digitIdx += 1;
      } else if (slot.val !== chars[i]) {
        slot.val = chars[i];
        slot.el.textContent = chars[i];
      }
    }
  }
}
