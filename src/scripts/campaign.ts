/** A pending image must never replace a more recent choice, or a link held in focus. */
export function createCampaignRotation(options: {
  count: number;
  show: (index: number, instant: boolean) => Promise<boolean>;
  changed: (index: number, manual: boolean) => void;
  setTimer: (fn: () => void, delay: number) => unknown;
  clearTimer: (id: unknown) => void;
}) {
  let index = 0;
  let pending = 0;
  let timer: unknown;
  let revision = 0;
  const reasons = new Set<string>();

  function stop() {
    if (timer !== undefined) options.clearTimer(timer);
    timer = undefined;
  }

  function schedule() {
    stop();
    if (!reasons.size) {
      timer = options.setTimer(() => void go(index + 1, false, false), 3000);
    }
  }

  async function go(next: number, manual = true, instant = true) {
    stop();
    const request = ++revision;
    const target = (next + options.count) % options.count;
    pending = target;
    const loaded = await options.show(target, instant);
    if (request !== revision) return;
    if (!manual && reasons.size) {
      pending = index;
      return;
    }
    if (loaded) {
      reasons.delete('load-error');
      index = target;
      options.changed(index, manual);
    } else {
      pending = index;
      if (manual) reasons.add('load-error');
    }
    schedule();
  }

  function pause(reason: string, paused: boolean) {
    if (reasons.has(reason) === paused) return;
    if (paused) reasons.add(reason);
    else reasons.delete(reason);
    schedule();
  }

  return {
    go, pause, start: schedule, current: () => index, paused: () => reasons.size > 0,
    next: () => go(pending + 1), previous: () => go(pending - 1)
  };
}

export function initCampaign(root: HTMLElement) {
  const frames = [...root.querySelectorAll<HTMLElement>('.frame')];
  const captions = [...root.querySelectorAll<HTMLElement>('h1 span')];
  const explore = root.querySelector<HTMLAnchorElement>('.explore')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function load(index: number) {
    const img = frames[index].querySelector('img')!;
    if (!img.hasAttribute('src')) img.src = img.dataset.src!;
    return img;
  }

  const rotation = createCampaignRotation({
    count: frames.length,
    setTimer: (fn, ms) => window.setTimeout(fn, ms),
    clearTimer: id => window.clearTimeout(Number(id)),
    async show(index) {
      const image = load(index);
      try { await image.decode(); } catch { return image.naturalWidth > 0; }
      return true;
    },
    changed(index) {
      for (const group of [frames, captions]) {
        group.forEach((element, i) => {
          element.inert = i !== index;
          if (i === index) element.removeAttribute('aria-hidden');
          else element.setAttribute('aria-hidden', 'true');
        });
      }
      explore.href = frames[index].dataset.url!;
      explore.textContent = frames[index].dataset.label!;
      if (!reduced.matches) load((index + 1) % frames.length);
    }
  });

  root.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'ArrowRight') void rotation.next();
    else void rotation.previous();
  });
  let origin: Touch | undefined;
  root.addEventListener('touchstart', event => {
    origin = event.touches.length === 1 ? event.touches[0] : undefined;
    rotation.pause('gesture', true);
  }, {passive:true});
  function release() {
    origin = undefined;
    rotation.pause('gesture', false);
  }
  root.addEventListener('touchcancel', release);
  root.addEventListener('touchend', event => {
    if (origin) {
      const dx = origin.clientX - event.changedTouches[0].clientX;
      const dy = origin.clientY - event.changedTouches[0].clientY;
      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.6) {
        if (dx > 0) void rotation.next();
        else void rotation.previous();
      }
    }
    release();
  }, {passive:true});
  explore.addEventListener('focus', () => rotation.pause('focus', true));
  explore.addEventListener('blur', () => rotation.pause('focus', false));
  explore.addEventListener('pointerenter', event => rotation.pause('hover', event.pointerType === 'mouse'));
  explore.addEventListener('pointerleave', () => rotation.pause('hover', false));
  const sync = () => {
    rotation.pause('reduced', reduced.matches);
    rotation.pause('hidden', document.hidden);
    rotation.pause('modal', Boolean(document.querySelector('dialog[open]')));
    if (!rotation.paused()) load((rotation.current() + 1) % frames.length);
  };
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  const observer = new MutationObserver(sync);
  document.querySelectorAll('dialog').forEach(dialog =>
    observer.observe(dialog, {attributes: true, attributeFilter: ['open']}));
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => rotation.pause('offscreen', !entry.isIntersecting)).observe(root);
  }
  sync();
  rotation.start();
}
