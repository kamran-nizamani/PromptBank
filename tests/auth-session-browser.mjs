import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const modules = {
  'firebase/auth': `
const listeners = new Set();
export const auth = {currentUser:null};
const controls = globalThis.fixture ||= {writes:[], pendingProfiles:{}, heldUids:new Set()};
controls.emit = (uid) => {
  auth.currentUser = uid ? {uid,displayName:uid,email:uid+'@example.invalid',photoURL:'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg"/%3E',getIdToken:async()=> 'fixture-'+uid} : null;
  for (const listener of listeners) listener(auth.currentUser);
};
export const getAuth=()=>auth;
export function onAuthStateChanged(_auth,callback) {
  listeners.add(callback);
  queueMicrotask(()=>{if(listeners.has(callback))callback(auth.currentUser)});
  return ()=>listeners.delete(callback);
}
export const signOut=async()=>controls.emit(null);
export class GoogleAuthProvider {}
export const signInWithPopup=async()=>{};
export const createUserWithEmailAndPassword=async()=>({user:auth.currentUser});
export const signInWithEmailAndPassword=async()=>{};
export const updateProfile=async()=>{};
controls.emit('Alice');
`,
  'firebase/firestore': `
export const getFirestore=()=>({});
export const doc=(_db,collection,id)=>({collection,id});
export const getDocFromServer=async()=>({});
export const getDoc=async ref=>{
  if(globalThis.fixture.heldUids.has(ref.id)){
    return new Promise((resolve,reject)=>{globalThis.fixture.pendingProfiles[ref.id]={resolve:()=>resolve({exists:()=>false}),reject:()=>reject(Error('synthetic profile failure'))}});
  }
  return {exists:()=>true};
};
export const setDoc=async ref=>{globalThis.fixture.writes.push(ref.id)};
export const collection=()=>({});
export const query=()=>({});
export const where=()=>({});
export const orderBy=()=>({});
export const limit=()=>({});
export const getDocs=async()=>({docs:[]});
`,
  'firebase/app': `
export const initializeApp=()=>({});
`,
};
// Resolve only test-only in-memory stubs. No Firebase project or SDK
// network calls, credentials, real account, or production build changes.
const fixturePlugin = {
  name: 'isolated-firebase-session',
  enforce: 'pre',
  resolveId(id) { if (Object.hasOwn(modules, id)) return '\0session-fixture:' + id; },
  load(id) { if (id.startsWith('\0session-fixture:')) return modules[id.slice('\0session-fixture:'.length)]; },
};
const server=await createServer({
  configFile:false,root:fileURLToPath(new URL('../',import.meta.url)),
  plugins:[fixturePlugin,react()],
  optimizeDeps:{exclude:Object.keys(modules)},
  server:{host:'127.0.0.1',port:0,hmr:false},
});
await server.listen();
const url='http://127.0.0.1:'+server.httpServer.address().port;
const browser=await chromium.launch({executablePath:process.env.PROMPTBANK_CHROME||undefined,headless:true});
const page=await browser.newPage();
const log=[];
let releaseBob, bobGate;
const holdBob=()=>{bobGate=new Promise(r=>releaseBob=r)};
holdBob();
const stamp='2026-12-31T00:00:00.000Z';
const card=uid=>({_id:uid+'-id',title:uid+' private fixture',content:uid+' private text',tags:[],category:'Coding',userId:uid,userName:uid,isPublic:false,likesCount:0,createdAt:stamp,updatedAt:stamp});
await page.route('**/*',async route=>{
  const req=route.request(),path=new URL(req.url());
  if(path.origin!==url)return route.abort();
  if(!path.pathname.startsWith('/api/'))return route.continue();
  const uid=req.headers().authorization?.split('fixture-')[1];
  if(uid==='Bob')await bobGate;
  return route.fulfill({json:path.pathname==='/api/prompts'&&uid?[card(uid)]:[]});
});
try{
  page.on('pageerror',e=>log.push(e.message));
  await page.goto(url+'/dashboard');
  await page.getByText('Alice private fixture',{exact:true}).waitFor({timeout:15000});
  await page.evaluate(()=>fixture.emit('Bob'));
  await page.getByText('Bob',{exact:true}).first().waitFor();
  await page.waitForTimeout(300);
  const oldCardDuringBob=await page.getByText('Alice private fixture',{exact:true}).count();
  releaseBob();
  await page.getByText('Bob private fixture',{exact:true}).waitFor();
  // Same UID with a replacement Firebase user object gets a fresh view too.
  holdBob();
  const replacementRequest=page.waitForRequest(r=>r.url().includes('/api/prompts')&&r.headers().authorization==='Bearer fixture-Bob');
  await page.evaluate(()=>fixture.emit('Bob'));
  await replacementRequest;
  await page.waitForTimeout(300);
  const oldCardDuringReplacement=await page.getByText('Bob private fixture',{exact:true}).count();
  releaseBob();
  await page.getByText('Bob private fixture',{exact:true}).waitFor();
  await page.evaluate(()=>{fixture.heldUids.add('Carol');fixture.emit('Carol')});
  await page.waitForFunction(()=>!!fixture.pendingProfiles.Carol);
  await page.evaluate(()=>fixture.emit(null));
  await page.getByText('Access Your Vault',{exact:true}).waitFor();
  await page.evaluate(()=>fixture.pendingProfiles.Carol.resolve());
  await page.waitForTimeout(300);
  const oldSignInAfterLogout=await page.getByText('Carol',{exact:true}).count();
  const staleWrites=await page.evaluate(()=>fixture.writes.filter(x=>x==='Carol').length);
  await page.evaluate(()=>{fixture.heldUids.add('Dana');fixture.emit('Dana')});
  await page.waitForFunction(()=>!!fixture.pendingProfiles.Dana);
  await page.evaluate(()=>fixture.pendingProfiles.Dana.reject());
  await page.waitForTimeout(300);
  const danaPublished=await page.getByText('Dana',{exact:true}).count()>0;
  const observed={oldCardDuringBob,oldCardDuringReplacement,oldSignInAfterLogout,staleWrites,danaPublished,log};
  assert.deepEqual(observed,{oldCardDuringBob:0,oldCardDuringReplacement:0,oldSignInAfterLogout:0,staleWrites:0,danaPublished:true,log:[]});
  console.log('Isolated auth-session browser regression passed:',JSON.stringify(observed));
}finally{await browser.close();await server.close();}
