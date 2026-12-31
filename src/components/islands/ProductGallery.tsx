import { useCallback, useEffect, useRef, useState } from 'react';
import { imgFull, imgSrcset, imgThumb, imgZoom } from '../../lib/img';

import {variants,type PublicImage} from '../../lib/catalogue-contract';
interface Props {
  approvedImages?:PublicImage[];
  primaryAssetId?:string;
  images: string[]; // image slugs, main first
  name: string;
}

const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;

type Point = { x: number; y: number };

export default function ProductGallery({ images, name,approvedImages,primaryAssetId }: Props) {
  const [index, setIndex] = useState(()=>Math.max(0,approvedImages?.findIndex(image=>image.asset_id===primaryAssetId)??0));
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const [failedThumbs,setFailedThumbs]=useState<string[]>([]);
  const [imageFailed,setImageFailed]=useState(false);
  const inlineImage = useRef<HTMLImageElement>(null);
  // An SSR image may finish (or fail) before React attaches its handlers.
  useEffect(() => {
    const image = inlineImage.current;
    setImageFailed(Boolean(image?.complete && image.naturalWidth === 0));
  }, [index]);
  const count = images.length;
  const view=(i:number)=>approvedImages?.[i]?variants(approvedImages[i]):null;
  const alt = (i: number) => view(i)?.alt??(count > 1 ? `${name}, view ${i + 1} of ${count}` : name);
  const go = useCallback((i: number) => setIndex(((i % count) + count) % count), [count]);

  // Swipe on the inline image (only when there are several angles).
  const swipeStart = useRef<number | null>(null);

  return (
    <div>
      <div className="product-gallery relative overflow-hidden bg-[var(--color-sand)]">
        <button
          type="button"
          aria-disabled={imageFailed}
          className="group block w-full cursor-zoom-in"
          onClick={() => { if (!imageFailed) setOpen(true); }}
          onTouchStart={(e) => (swipeStart.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            if (swipeStart.current === null || count < 2) return;
            const dx = e.changedTouches[0].clientX - swipeStart.current;
            swipeStart.current = null;
            if (Math.abs(dx) > 40) {
              e.preventDefault();
              go(index + (dx < 0 ? 1 : -1));
            }
          }}
          aria-label={`View detail: ${name}, opens full screen`}
        >
          <img
            ref={inlineImage}
            src={view(index)?.src??imgFull(images[index])}
            srcSet={view(index)?.srcSet??imgSrcset(images[index])}
            sizes="(min-width: 768px) 50vw, 100vw"
            alt={alt(index)}
            width={view(index)?.width??800}
            height={view(index)?.height??1000}
            onError={()=>setImageFailed(true)}
            onLoad={()=>setImageFailed(false)}
            fetchPriority={index === 0 ? 'high' : 'auto'}
            className={`aspect-[4/5] w-full object-cover ${imageFailed?'invisible':''}`}
          />
          {imageFailed&&<span className="gallery-image-error" role="status">Image unavailable. You can still discuss this reference with the shop.</span>}
          {!imageFailed&&<span className="pointer-events-none absolute bottom-3 right-3 flex items-center gap-1.5 bg-white/90 px-3 py-1.5 text-xs font-medium text-[var(--color-ink)] shadow-sm backdrop-blur">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
              <line x1="11" y1="8" x2="11" y2="14" />
              <line x1="8" y1="11" x2="14" y2="11" />
            </svg>
            View detail
          </span>}
        </button>
        {count > 1 && (
          <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/55 px-2.5 py-1 text-xs font-medium text-white">
            {index + 1} / {count}
          </span>
        )}
      </div>

      {count > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Product views">
          {images.map((slug, i) => (
            <button
              key={slug + i}
              type="button"
              aria-pressed={i === index}
              aria-label={`Show view ${i + 1}`}
              onClick={() => go(i)}
              className={
                'shrink-0 overflow-hidden rounded-xl ring-2 transition ' +
                (i === index ? 'ring-[var(--color-gold-dark)]' : 'ring-transparent opacity-75 hover:opacity-100')
              }
            >
              {failedThumbs.includes(slug)?<span className="missing-view">View {i+1}</span>:<img onError={()=>setFailedThumbs(old=>[...old,slug])} src={view(i)?.thumb??imgThumb(slug)} alt="" width={72} height={72} loading="lazy" className="h-[72px] w-[72px] object-cover" />}
            </button>
          ))}
        </div>
      )}

      {approvedImages&&<p className="product-provenance" aria-live="polite">{approvedImages[index].label}</p>}
      {open && <Lightbox approvedImages={approvedImages} images={images} index={index} onIndex={go} onClose={close} alt={alt} />}
    </div>
  );
}

function Lightbox({
  approvedImages,
  images,
  index,
  onIndex,
  onClose,
  alt,
}: {
  approvedImages?:PublicImage[];
  images: string[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
  alt: (i: number) => string;
}) {
  const count = images.length;
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState<Point>({ x: 0, y: 0 });
  const [loaded, setLoaded] = useState(false);const [failed,setFailed]=useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef=useRef<HTMLDialogElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<{ dist: number; scale: number; start: Point; offset: Point; moved: boolean } | null>(null);
  const lastTap = useRef(0);

  const reset = () => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  };

  const clampOffset = useCallback((o: Point, s: number): Point => {
    const el = stageRef.current;
    if (!el || s <= 1) return { x: 0, y: 0 };
    const size = Math.min(el.clientWidth, el.clientHeight);
    const maxX = ((size * s - el.clientWidth) / 2) + el.clientWidth * 0.1;
    const maxY = ((size * s - el.clientHeight) / 2) + el.clientHeight * 0.1;
    return { x: Math.max(-Math.max(maxX, 0), Math.min(Math.max(maxX, 0), o.x)), y: Math.max(-Math.max(maxY, 0), Math.min(Math.max(maxY, 0), o.y)) };
  }, []);

  // Zoom towards a point (client coords) so the tapped detail stays under the finger.
  const zoomAt = useCallback(
    (next: number, client?: Point) => {
      const el = stageRef.current;
      const s = Math.max(1, Math.min(MAX_SCALE, next));
      if (!el || !client || s === 1) {
        setScale(s);
        if (s === 1) setOffset({ x: 0, y: 0 });
        return;
      }
      const rect = el.getBoundingClientRect();
      const cx = client.x - rect.left - rect.width / 2;
      const cy = client.y - rect.top - rect.height / 2;
      setOffset((o) => clampOffset({ x: cx - ((cx - o.x) * s) / scale, y: cy - ((cy - o.y) * s) / scale }, s));
      setScale(s);
    },
    [scale, clampOffset]
  );

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    const opener = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    if(dialogRef.current&&!dialogRef.current.open)dialogRef.current.showModal();
    closeRef.current?.focus();
    const dialog = dialogRef.current;
    return () => {
      document.body.style.overflow = prevOverflow;
      dialog?.close();
      opener?.focus();
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Tab') {
        const controls = [...(dialogRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
        const first = controls[0], last = controls[controls.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
        if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' && count > 1) onIndex(index + 1);
      else if (e.key === 'ArrowLeft' && count > 1) onIndex(index - 1);
      else if (e.key === '+' || e.key === '=') setScale((s) => Math.min(MAX_SCALE, s + 0.5));
      else if (e.key === '-') setScale((s) => (s - 0.5 <= 1 ? (setOffset({ x: 0, y: 0 }), 1) : s - 0.5));
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [index, count, onClose, onIndex]);

  useEffect(() => {
    reset();
    setLoaded(false);setFailed(false);
  }, [index]);

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    gesture.current = {
      dist: pts.length === 2 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0,
      scale,
      start: { x: e.clientX, y: e.clientY },
      offset,
      moved: false,
    };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    const g = gesture.current;
    if (pts.length === 2 && g.dist) {
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const s = Math.max(1, Math.min(MAX_SCALE, (g.scale * dist) / g.dist));
      setScale(s);
      setOffset((o) => clampOffset(o, s));
      g.moved = true;
      return;
    }
    const dx = e.clientX - g.start.x;
    const dy = e.clientY - g.start.y;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) g.moved = true;
    if (scale > 1) setOffset(clampOffset({ x: g.offset.x + dx, y: g.offset.y + dy }, scale));
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const g = gesture.current;
    const wasPinch = pointers.current.size > 1;
    pointers.current.delete(e.pointerId);
    if (!g || wasPinch) return;
    const dx = e.clientX - g.start.x;

    // Swipe between angles when not zoomed.
    if (scale === 1 && count > 1 && Math.abs(dx) > 50 && g.moved) {
      onIndex(index + (dx < 0 ? 1 : -1));
      return;
    }
    if (g.moved) return;

    // Double tap / double click toggles zoom at that point.
    const now = Date.now();
    if (now - lastTap.current < 300) {
      lastTap.current = 0;
      zoomAt(scale > 1 ? 1 : DOUBLE_TAP_SCALE, { x: e.clientX, y: e.clientY });
    } else {
      lastTap.current = now;
    }
  };

  const onWheel = (e: React.WheelEvent) => {
    zoomAt(scale * (e.deltaY < 0 ? 1.2 : 1 / 1.2), { x: e.clientX, y: e.clientY });
  };

  const btn = 'grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white backdrop-blur transition hover:bg-white/20';

  return (
    <dialog ref={dialogRef} onCancel={event=>{event.preventDefault();onClose();}} className="gallery-lightbox fixed inset-0 z-[80] flex flex-col bg-[#0d0b08]" aria-label={`${alt(index)}, zoom view`}>
      <div className="flex items-center justify-between px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <span className="px-2 text-sm text-white/70" aria-live="polite">
          {count > 1 ? `${index + 1} / ${count}` : ''}
        </span>
        <div className="flex gap-2">
          <button type="button" className={btn} onClick={() => zoomAt(scale > 1 ? 1 : DOUBLE_TAP_SCALE)} aria-label={scale > 1 ? 'Zoom out' : 'Zoom in'}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
              <line x1="8" y1="11" x2="14" y2="11" />
              {scale === 1 && <line x1="11" y1="8" x2="11" y2="14" />}
            </svg>
          </button>
          <button ref={closeRef} type="button" className={btn} onClick={onClose} aria-label="Close zoom view">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      </div>

      <div
        ref={stageRef}
        className="relative flex-1 touch-none select-none overflow-hidden"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
        style={{ cursor: scale > 1 ? 'grab' : 'zoom-in' }}
      >
        {failed&&<p role="status" className="text-white p-6">Image unavailable. Close this view to continue your enquiry.</p>}
        {!loaded && <div className="absolute inset-0 m-auto h-10 w-10 motion-safe:animate-spin rounded-full border-2 border-white/20 border-t-[var(--color-gold-light)]" aria-hidden="true" />}
        <img
          src={approvedImages?.[index]?variants(approvedImages[index]).zoom:imgZoom(images[index])}
          alt={alt(index)}
          draggable={false}
          onLoad={() => setLoaded(true)}
          onError={(e) => {
            // Fall back to the 800px tier if the zoom tier is missing.
            const img = e.currentTarget;
            if (!approvedImages && !img.src.endsWith('-800.webp')) img.src = imgFull(images[index]);
            else {setLoaded(true);setFailed(true);}
          }}
          className="absolute inset-0 m-auto max-h-full max-w-full object-contain transition-opacity duration-300"
          style={{
            transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
            transition: 'none',
            opacity: loaded&&!failed ? 1 : 0,
          }}
        />
      </div>

      <div className="flex items-center justify-between gap-3 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        {count > 1 ? (
          <button type="button" className={btn} onClick={() => onIndex(index - 1)} aria-label="Previous view">
            ‹
          </button>
        ) : (
          <span className="w-11" />
        )}
        <p className="text-center text-xs text-white/60">{approvedImages?.[index]?.label??'Pinch or double-tap to zoom · drag to look closer'}</p>
        {count > 1 ? (
          <button type="button" className={btn} onClick={() => onIndex(index + 1)} aria-label="Next view">
            ›
          </button>
        ) : (
          <span className="w-11" />
        )}
      </div>
    </dialog>
  );
}
