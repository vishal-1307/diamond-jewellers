import {waLink} from '../lib/waLink';
import {copyProductLink,exactProductUrl} from '../lib/product-share';

export function openPanel(id: string) {
  document.querySelector<HTMLDialogElement>('dialog[open]')?.close();
  document.getElementById(id)?.closest('dialog')?.showModal();
}

export function reviewEnquiry(text: string) {
  document.querySelector<HTMLElement>('#review .message')!.textContent = text;
  const next = document.querySelector<HTMLAnchorElement>('#continue');
  if (next) next.href = waLink(text);
  const copy = document.querySelector<HTMLButtonElement>('[data-copy-message]')!;
  copy.textContent = 'Copy message';
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(text);
      copy.textContent = 'Copied';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(document.querySelector('#review .message')!);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      copy.textContent = 'Copy selected text';
    }
  };
  openPanel('review');
}

export async function shareDesign(name: string, code: string, path: string) {
  const href = exactProductUrl(path, location.origin);
  const share = document.querySelector<HTMLDialogElement>('#share')!;
  const input = share.querySelector('input')!;
  const target = share.querySelector<HTMLElement>('.code')!;
  const copy = share.querySelector<HTMLButtonElement>('[data-copy]')!;
  input.value = href;
  copy.textContent = 'Copy link';
  copy.onclick = async () => {
    if (await copyProductLink(navigator.clipboard,href)) copy.textContent = 'Copied';
    else {
      input.select();
      copy.textContent = 'Select and copy';
    }
  };
  share.querySelector('a')!.href = 'https://wa.me/?text=' + encodeURIComponent(name+' · '+code+' '+href);
  target.replaceChildren();
  openPanel('share');
  try {
    const {productQr} = await import('../lib/product-qr');
    const {size, path: modules} = productQr(href);
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 '+size+' '+size);
    svg.setAttribute('role','img');
    svg.setAttribute('aria-label','QR code for '+name);
    svg.style.background = 'white';
    const dots = document.createElementNS(svg.namespaceURI,'path');
    dots.setAttribute('d',modules);
    svg.append(dots);
    if (input.value === href) target.replaceChildren(svg);
  } catch {
    target.textContent = 'QR unavailable. Copy the link below.';
  }
}

export function initDialogs() {
  document.querySelectorAll<HTMLDialogElement>('dialog.panel,dialog.drawer').forEach(panel => {
    panel.addEventListener('click', event => {
      const r = panel.getBoundingClientRect();
      const outside = event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom;
      if ((event.target as Element).closest('[data-close]') || (outside && event.detail)) panel.close();
    });
  });
  document.querySelectorAll<HTMLElement>('[data-open]').forEach(trigger =>
    trigger.addEventListener('click', () => openPanel(trigger.dataset.open!)));
  const dropdown = document.querySelector<HTMLElement>('.dropdown');
  if (dropdown) {
    const button = dropdown.querySelector('button')!;
    const choices = document.getElementById('choices')!;
    function toggle(open: boolean) {
      choices.hidden = !open;
      button.setAttribute('aria-expanded',String(open));
    }
    button.onclick = () => toggle(choices.hidden);
    document.addEventListener('click', e => {
      if (!dropdown.contains(e.target as Node)) toggle(false);
    });
    dropdown.addEventListener('focusout', e => {
      if (!dropdown.contains(e.relatedTarget as Node|null)) toggle(false);
    });
    dropdown.onkeydown = e => {
      if (e.key === 'Escape') {
        toggle(false);
        button.focus();
      }
    };
  }
}
