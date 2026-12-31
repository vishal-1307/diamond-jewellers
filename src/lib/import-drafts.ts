import {Unzip, UnzipInflate, strFromU8} from 'fflate';

export const header='design_code,name,collection,category,type,description';
const batch=12;
const photoName=/^([a-z0-9]+(?:-[a-z0-9]+)+)\.(jpe?g|png|webp)$/i;
const error=(message:string):never=>{throw new Error(message)};
type Taxon={id:string;slug:string;state?:string;collection_id?:string};
export type Taxonomy={collections:Taxon[];categories:Taxon[];types:Taxon[]};

export function csv(text:string){
  const rows:string[][]=[];
  let row:string[]=[], field='', quoted=false, closed=false;
  const input=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')+'\n';
  for(let i=0;i<input.length;i++){
    const ch=input[i];
    if(quoted){
      if(ch!=='"')field+=ch;
      else if(input[i+1]==='"'){field+='"';i++;}
      else {quoted=false; closed=true;}
    }else if(ch===','||ch==='\n'){
      row.push(field.trim()); field=''; closed=false;
      if(row.length>6)error('Use exactly six columns.');
      if(ch==='\n'){
        if(row.some(Boolean))rows.push(row);
        if(rows.length>batch+1)error('Import up to 12 rows at a time.');
        row=[];
      }
    }else if(ch==='"'&&!field&&!closed)quoted=true;
    else if(closed||ch==='"')error('Check the quotation marks in the CSV.');
    else field+=ch;
  }
  if(quoted)error('Unclosed quotation mark in CSV.');
  return rows;
}

// Only inflate the selected entries in bounded chunks. Never extract a folder to disk.
export function entries(data:Uint8Array,workbook:boolean){
  const result=new Map<string,Uint8Array<ArrayBuffer>>(), names=new Set<string>();
  const limit=workbook?512_000:4_000_000;
  let total=0;
  const archive=new Unzip(file=>{
    const name=file.name;
    if(names.has(name.toLowerCase())||names.size>=(workbook?64:batch))error('Duplicate or excessive ZIP entries.');
    names.add(name.toLowerCase());
    if(workbook){
      if(/^xl\/worksheets\/sheet.+\.xml$/i.test(name)&&name!=='xl/worksheets/sheet1.xml')error('Use one worksheet.');
      if(!['xl/sharedStrings.xml','xl/worksheets/sheet1.xml'].includes(name))return;
    }else if(!photoName.test(name))error('Use only photos named CODE.jpg, CODE.png or CODE.webp at the top level of the ZIP.');
    if((file.originalSize??0)>limit)error('A file in this archive is too large.');
    const pieces:Uint8Array[]=[];
    let size=0;
    file.ondata=(err,bytes,final)=>{
      if(err)error('Cannot read a compressed entry.');
      size+=bytes.length; total+=bytes.length;
      if(size>limit||total>(workbook?1_024_000:40_000_000))error('Archive exceeds the import limits.');
      pieces.push(bytes);
      if(final){
        const combined=new Uint8Array(size);
        let offset=0;
        for(const piece of pieces){combined.set(piece,offset);offset+=piece.length;}
        result.set(name,combined);
      }
    };
    file.start();
  });
  archive.register(UnzipInflate);
  for(let i=0;i<data.length;i+=2048)archive.push(data.subarray(i,i+2048),i+2048>=data.length);
  if(!result.size||(!workbook&&names.size!==result.size))error('Empty or incomplete archive.');
  return result;
}

function spreadsheet(data:Uint8Array){
  const files=entries(data,true);
  function xml(name:string){
    const bytes=files.get(name)??error('The workbook must contain sheet1.');
    const source=strFromU8(bytes);
    if(/<!DOCTYPE|<!ENTITY/i.test(source))error('Unsupported XML declarations.');
    const doc=new DOMParser().parseFromString(source,'application/xml');
    if(doc.querySelector('parsererror, f'))error('Use plain values without formulas in the spreadsheet.');
    return doc;
  }
  const shared='xl/sharedStrings.xml';
  const strings=files.has(shared)?Array.from(xml(shared).querySelectorAll('si'),s=>s.textContent??''):[];
  return Array.from(xml('xl/worksheets/sheet1.xml').querySelectorAll('sheetData > row'),row=>{
    const values=Array<string>(6).fill('');
    const seen=new Set<number>();
    for(const c of row.querySelectorAll('c')){
      const ref=c.getAttribute('r')??'';
      const kind=c.getAttribute('t');
      const value=c.querySelector('v')?.textContent??'';
      if(!value&&!c.querySelector('is'))continue;
      const i=ref.charCodeAt(0)-65;
      if(!/^[A-F]\d+$/.test(ref)||seen.has(i)||kind==='e')error('Check columns A to F for invalid cells.');
      seen.add(i);
      values[i]=(kind==='s'?(strings[Number(value)]??error('Invalid string reference.')):kind==='inlineStr'?c.querySelector('is')?.textContent??'':value).trim();
    }
    return values;
  }).filter(row=>row.some(Boolean));
}

export async function readBatch(sheet:File,images:File[],taxonomy:Taxonomy,reserved:string[]){
  if(!sheet.size||sheet.size>512_000||!/\.(xlsx|csv)$/i.test(sheet.name))error('Choose a CSV or XLSX under 512 KB.');
  const rows=/\.xlsx$/i.test(sheet.name)?spreadsheet(new Uint8Array(await sheet.arrayBuffer())):csv(await sheet.text());
  const columns=rows.shift();
  if(columns?.length!==6||columns.join(',').toLowerCase()!==header||!rows.length||rows.length>batch)error('Keep the template header and include 1 to 12 designs.');
  if(images.length>batch||images.reduce((sum,f)=>sum+f.size,0)>40_000_000)error('Choose up to 12 photos, 40 MB total.');
  if(images.length===1&&/\.zip$/i.test(images[0].name)){
    const files=entries(new Uint8Array(await images[0].arrayBuffer()),false);
    images=Array.from(files,([name,bytes])=>new File([bytes],name));
  }
  const photos=new Map<string,File>();
  for(const file of images){
    const code=photoName.exec(file.name)?.[1].toUpperCase();
    if(!code||photos.has(code)||!file.size||file.size>4_000_000)throw new Error('Check '+file.name+' for matching code, format, size or duplicates.');
    photos.set(code,file);
  }
  const codes=rows.map(r=>r[0]?.toUpperCase());
  if([...photos.keys()].some(code=>!codes.includes(code)))error('Every photo must match a design code in the sheet.');
  return rows.map((row,i)=>{
    const code=codes[i], [,name,col,cat,type,description]=row;
    const find=(list:Taxon[],slug:string)=>list.find(x=>x.slug===slug&&(!x.state||x.state==='ACTIVE'));
    const collection=find(taxonomy.collections,col), category=find(taxonomy.categories,cat), kind=find(taxonomy.types,type);
    const file=photos.get(code);
    const problems=[];
    if(!/^[A-Z0-9]+(?:-[A-Z0-9]+)+$/.test(code)||code.length<5||code.length>40||code.startsWith('DEMO-')||reserved.includes(code))problems.push('Invalid or reserved code');
    if(codes.lastIndexOf(code)!==codes.indexOf(code))problems.push('Duplicate code');
    if(row.length!==6||!name||name.length>160||description?.length>3000||row.some(v=>/^[=+@]/.test(v)))problems.push('Check the six text fields');
    if(!collection||!category||category.collection_id!==collection.id||!kind)problems.push('Check collection, category and type');
    if(photos.size&&!file)problems.push('Missing photo');
    return {input:{design_code:code,name,description,primary_collection_id:collection?.id,primary_category_id:category?.id,product_type_id:kind?.id},
      classification:[col,cat,type].join(' / '),file,problems};
  });
}
