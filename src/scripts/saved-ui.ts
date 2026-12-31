// DOM wiring for "Saved Designs". Imported ONCE from BaseLayout. Handles the
// save-heart toggles, header badge, and initial heart paint. Pure data helpers
// live in src/lib/saved.ts (safe to import elsewhere).

import {findIdea} from '../lib/designs';
import {isDemo} from '../lib/products';
import {publicGet} from '../lib/public-catalogue';
import { getSaved, toggleSaved, isSaved } from '../lib/saved';

function updateBadge() {
  const badge = document.getElementById('cart-count');
  if (!badge) return;
  const n = getSaved().length;
  if (n > 0) {
    badge.textContent = String(n);
    badge.hidden = false;
  } else {
    badge.textContent = '';
    badge.hidden = true;
  }
}

function paintHearts() {
  const ids = new Set(getSaved().map(item => item.id));
  document.querySelectorAll<HTMLElement>('[data-save]').forEach((btn) => {
    const saved = ids.has(btn.dataset.id!);
    btn.setAttribute('aria-pressed', String(saved));
    if (btn.matches('.product-save, .save')) {
      btn.setAttribute('aria-label', saved ? 'Remove ' + btn.dataset.name + ' from saved designs' : 'Save ' + btn.dataset.name);
    } else {
      btn.textContent = saved ? 'Remove from saved designs' : 'Save design reference';
    }
  });
}

let noticeTimer: number;
function announce(message: string) {
  const status = document.getElementById('save-status');
  if (!status) return;
  clearTimeout(noticeTimer);
  status.textContent = message;
  noticeTimer = window.setTimeout(() => { status.textContent = ''; }, 4200);
}

// The same design can have more than one save control.
const pending = new Set<string>();
document.body.addEventListener('click', async (event) => {
  const btn = (event.target as Element)?.closest<HTMLElement>('[data-save]');
  const id = btn?.dataset.id;
  if (!btn || !id) return;
  event.preventDefault();
  if (pending.has(id)) return;
  const removing = isSaved(id);
  if (!isDemo && !removing && !findIdea(id)) {
    pending.add(id);
    btn.setAttribute('aria-busy', 'true');
    try {
      const {data} = await publicGet('products/' + encodeURIComponent(id));
      if (data?.public_id !== id) throw new Error('Design unavailable');
    } catch {
      announce('We could not verify this design. Please try again.');
      return;
    } finally {
      pending.delete(id);
      btn.removeAttribute('aria-busy');
    }
    // A second tab may have saved this design during verification.
    if (isSaved(id)) { updateBadge(); paintHearts(); return; }
  }
  const ok = toggleSaved({ id, name: btn.dataset.name ?? '', image: btn.dataset.image ?? '' });
  announce(!ok ? 'Could not update this list. Check browser storage or free up space.'
    : removing ? 'Removed from saved designs.' : 'Saved to your designs on this device.');
});

window.addEventListener('catalogue-rendered', paintHearts);
window.addEventListener('cart-changed', () => {
  updateBadge();
  paintHearts();
});
// Keep other open tabs in sync.
window.addEventListener('storage', (e) => {
  if (e.key === 'cart' || e.key === null) {
    updateBadge();
    paintHearts();
  }
});
window.addEventListener('pageshow', () => { updateBadge(); paintHearts(); });
updateBadge();
paintHearts();
