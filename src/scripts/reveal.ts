// Content starts visible. Motion enhances one editorial transition, never access to content.
const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
const running=new Set<Animation>();
preference.addEventListener('change',event=>{if(event.matches){running.forEach(animation=>animation.cancel());running.clear();}});
if(!preference.matches&&'IntersectionObserver' in window){
 const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
  if(!entry.isIntersecting)return;
  observer.unobserve(entry.target);
  if(preference.matches)return;
  const animation=entry.target.animate([{opacity:.7,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:260,easing:'cubic-bezier(.23,1,.32,1)'});
  running.add(animation);animation.finished.then(()=>running.delete(animation)).catch(()=>running.delete(animation));
 }),{threshold:.1});
 document.querySelectorAll('[data-reveal]').forEach(element=>observer.observe(element));
}
function imageFailure(image:HTMLImageElement){
 const figure=image.closest<HTMLElement>('[data-editorial],[data-product-image]');if(!figure)return;
 figure.dataset.imageError='true';figure.querySelector<HTMLElement>('.image-fallback')?.removeAttribute('hidden');
}
document.addEventListener('error',event=>{if(event.target instanceof HTMLImageElement)imageFailure(event.target);},true);
document.querySelectorAll<HTMLImageElement>('[data-editorial] img,[data-product-image] img').forEach(image=>{if(image.complete&&image.naturalWidth===0)imageFailure(image);});
