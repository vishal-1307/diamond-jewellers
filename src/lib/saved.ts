export interface SavedItem { id: string; name: string; image: string }
const KEY = 'cart';
export function savedStorageAvailable(): boolean {
  try { return typeof localStorage !== 'undefined' && localStorage.getItem(KEY) !== undefined; } catch { return false; }
}
export function getSaved(): SavedItem[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    return parsed.filter((item): item is SavedItem => {
      if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !/^[a-zA-Z0-9_-]{1,120}$/.test(item.id) || typeof item.name !== 'string' || typeof item.image !== 'string' || seen.has(item.id)) return false;
      seen.add(item.id); return true;
    }).slice(0, 500);
  } catch { return []; }
}
function setSaved(items: SavedItem[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent('cart-changed'));
    return true;
  } catch { return false; }
}
export const isSaved = (id: string) => getSaved().some((item) => item.id === id);
export function toggleSaved(item: SavedItem): boolean {
  const items = getSaved(); const index = items.findIndex((i) => i.id === item.id);
  if (index >= 0) items.splice(index, 1); else {if(items.length>=500)return false;items.push(item);}
  return setSaved(items);
}
export const removeSaved = (id: string) => setSaved(getSaved().filter((item) => item.id !== id));

export function restoreSaved(item:SavedItem,index:number){
  const items=getSaved();
  if(items.some(row=>row.id===item.id))return true;
  if(items.length>=500)return false;
  items.splice(index,0,item);
  return setSaved(items);
}
