export interface Enquiry {name:string;phone:string;jewelleryType:string;message:string}
export function prepareEnquiry(input:Enquiry,variant:'custom'|'contact'='custom') {
 const value=Object.fromEntries(Object.entries(input).map(([key,v])=>[key,v.trim()])) as unknown as Enquiry;
 if(!value.message)return {error:'Please describe what you would like to discuss.',field:'message' as const};
 if(value.phone && (!/^[+\p{Nd}() .-]+$/u.test(value.phone) || (value.phone.match(/\p{Nd}/gu)?.length??0)<6 || (value.phone.match(/\p{Nd}/gu)?.length??0)>15))return {error:'Enter a phone number with 6–15 digits, or leave this optional field empty.',field:'phone' as const};
 if(value.message.length>2000||value.name.length>80||value.phone.length>30)return {error:'Please shorten your enquiry to fit the field limits.'};
 const text=`Hi Diamond Jewellers,\n${variant==='custom'?'I would like to discuss a jewellery idea.':'I have an enquiry.'}${value.name?`\nName: ${value.name}`:''}${value.phone?`\nContact: ${value.phone}`:''}${value.jewelleryType?`\nJewellery type: ${value.jewelleryType}`:''}\n\n${value.message}\n\nPlease confirm what may be possible and the final details.`;
 if (import.meta.env?.PUBLIC_DESIGN_REVIEW==='1') return {text};
 return {text,href:`https://wa.me/918544328394?text=${encodeURIComponent(text)}`};
}
