import {defineMiddleware} from 'astro:middleware';
// Clerk's provider session lifecycle is enabled only after explicit operator setup.
// Catalogue role membership and every mutation are independently checked by FastAPI.
export const onRequest=defineMiddleware(async(context,next)=>{
  const configured=process.env.PUBLIC_CLERK_PUBLISHABLE_KEY&&process.env.CLERK_SECRET_KEY&&process.env.CLERK_INVITE_ONLY_CONFIRMED==='1';
  if(configured&&context.url.pathname.startsWith('/admin')){
    const {clerkMiddleware}=await import('@clerk/astro/server');
    return (await clerkMiddleware()(context,next))??new Response('Owner authentication unavailable.',{status:503,headers:{'Cache-Control':'private, no-store'}});
  }
  return next();
});
