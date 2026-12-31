export function demoEnabled(env=process.env){
 const enabled=env.DJ_LOCAL_DEMO==='1';
 if(enabled){
  if(['VERCEL','RENDER','CI'].some(key=>env[key]&&env[key]!=='false'&&env[key]!=='0'))throw new Error('Local demo builds are forbidden in hosted/CI environments.');
  if(env.DJ_DEMO_BUILD_HELPER!=='1')throw new Error('Use DJ_LOCAL_DEMO=1 with npm run build:demo or preview:demo. Normal build cannot enable demo implicitly.');
 }
 return enabled;
}
export function validateDemo(data){
 if(!Array.isArray(data)||data.length!==24)throw new Error('Expected exactly 24 demo references.');
 for(const field of ['id','code','image'])if(new Set(data.map(p=>p[field])).size!==24)throw new Error(`Duplicate demo ${field}`);
 for(const category of ['Gold','Silver','Devotional','Coins & Gifts'])if(data.filter(p=>p.category===category).length!==6)throw new Error('Expected six references per collection.');
 for(const p of data){
  for(const field of ['name','description','type','alt'])if(typeof p[field]!=='string'||!p[field].trim()||p[field].length>4000)throw new Error('Invalid demo text: '+field);
  if(typeof p.featured!=='boolean')throw new Error('Invalid featured flag.');
  if(!/^demo-(gld|slv|dev|gft)-\d{3}$/.test(p.id)||p.image!==p.id||p.code!==p.id.toUpperCase()||p.demo!==true||p.publicationStatus!=='DEMO_ONLY')throw new Error('Invalid isolated demo identity.');
  for(const field of ['price','weight','purity','hallmark','certification','availability','stock','rating'])if(field in p)throw new Error('Unsupported demo specification: '+field);
 }
 return data;
}
