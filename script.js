import {initializeApp} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {getAuth,signInWithEmailAndPassword,signOut,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {getFirestore,doc,collection,setDoc,deleteDoc,onSnapshot} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {firebaseConfig,OWNER_UID} from './config.js';
const T={hi:{tag:'सड़क किनारे दुकान, स्टाइल पूरे दिल से',visit:'दुकान आएँ',cart:'थैली',add:'+ सामान डालें',set:'दुकान की जानकारी',close:'बंद करें',search:'कपड़ा खोजें',all:'सब',buy:'थैली में डालें',orders:'ऑर्डर',noOrd:'अभी कोई ऑर्डर नहीं है।',saved:'ऑर्डर दुकान में फोटो के साथ पहुँच गया।',notSaved:'ऑर्डर दुकान की सूची में सेव नहीं हुआ, WhatsApp पर ज़रूर भेजें।',need:'पहले नाम, पता और फोन लिखें।',now:'अभी खरीदें',out:'स्टॉक खत्म',none:'अभी कोई सामान नहीं है।',noDb:'सामान लोड नहीं हो पाया। इंटरनेट देख कर पेज दोबारा खोलें।',name:'सामान का नाम',price:'दाम (₹)',size:'साइज़ (जैसे S, M, L)',photo:'फोटो',stock:'स्टॉक में है',save:'सेव करें',edit:'बदलें',del:'हटाएँ',sure:'पक्का हटाएँ?',empty:'थैली खाली है।',total:'कुल',you:'आपका नाम, पता और फोन',send:'WhatsApp पर ऑर्डर भेजें',phone:'WhatsApp नंबर (91 के साथ)',addr:'पता और समय',saving:'सेव हो रहा है…',fail:'सेव नहीं हुआ, फिर कोशिश करें।',noNum:'दुकान का WhatsApp नंबर अभी नहीं डाला गया है।',rm:'निकालें'},
en:{tag:'A roadside shop with style from the heart',visit:'Visit the shop',cart:'Cart',add:'+ Add product',set:'Shop details',close:'Close',search:'Search clothes',all:'All',buy:'Add to cart',orders:'Orders',noOrd:'No orders yet.',saved:'Your order reached the shop with photos.',notSaved:'The order was not saved in the shop list, please send it on WhatsApp.',need:'Write your name, address and phone first.',now:'Buy now',out:'Out of stock',none:'No products yet.',noDb:'Products could not load. Check your internet and reload.',name:'Product name',price:'Price (₹)',size:'Sizes (e.g. S, M, L)',photo:'Photo',stock:'In stock',save:'Save',edit:'Edit',del:'Delete',sure:'Confirm delete?',empty:'Your cart is empty.',total:'Total',you:'Your name, address and phone',send:'Send order on WhatsApp',phone:'WhatsApp number (with 91)',addr:'Address and hours',saving:'Saving…',fail:'Could not save, please try again.',noNum:'The shop has not added its WhatsApp number yet.',rm:'Remove'}};
const CATS=['T-shirt','Shirt','Jeans','Lower','Other'];
const $=id=>document.getElementById(id);
let lang='hi',cart=[],items=[],me,shop={},orders=[],cat='',db,assets,admin=false,loaded=false,failed=false;
try{lang=localStorage.getItem('lang')==='en'?'en':'hi';cart=JSON.parse(localStorage.getItem('cart'))||[]}catch(e){}
const t=k=>T[lang][k];
function el(tag,text,props){const e=document.createElement(tag);if(text!=null)e.textContent=text;return Object.assign(e,props)}
function keep(){try{localStorage.setItem('cart',JSON.stringify(cart));localStorage.setItem('lang',lang)}catch(e){}}
function render(){
document.documentElement.lang=lang;document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
$('lang').textContent=lang==='hi'?'English':'हिंदी';$('cartBtn').textContent=t('cart')+' ('+cart.reduce((n,c)=>n+c.n,0)+')';
$('addBtn').textContent=t('add');$('setBtn').textContent=t('set');$('close').textContent=t('close');$('q').placeholder=t('search');
$('addBtn').hidden=$('setBtn').hidden=$('ordBtn').hidden=!admin;$('ordBtn').textContent=t('orders')+' ('+orders.length+')';$('info').textContent=shop.addr||'';
$('cats').replaceChildren(...['',...CATS].map(c=>el('button',c||t('all'),{className:c===cat?'on':'',onclick:()=>{cat=c;render()}})));
const list=items.filter(p=>(!cat||p.cat===cat)&&String(p.name).toLowerCase().includes($('q').value.toLowerCase()));
$('grid').replaceChildren(...list.map(p=>{const d=el('div');
d.append(p.img?el('img',null,{src:p.img,alt:p.name,loading:'lazy'}):el('div',null,{className:'ph'}),el('p',p.name),el('p','₹'+p.price+(p.size?' | '+p.size:''),{className:'mut'}),
el('button',t(p.stock?'buy':'out'),{disabled:!p.stock,onclick:()=>{const c=cart.find(x=>x.id===p.id);c?c.n++:cart.push({id:p.id,n:1});keep();render()}}));
if(p.stock)d.append(el('button',t('now'),{className:'on',style:'display:block;width:100%;margin-top:8px',onclick:()=>{if(!cart.some(x=>x.id===p.id))cart.push({id:p.id,n:1});keep();render();showCart()}}));
if(admin)d.append(el('button',t('edit'),{onclick:()=>form(p)}));return d}));
$('msg').textContent=failed?t('noDb'):loaded&&!list.length?t('none'):''}
function open(...n){$('body').replaceChildren(...n);if(!$('dlg').open)$('dlg').showModal()}
function field(label,value,tag='input',type){const e=el(tag);if(type)e.type=type;e.value=value??'';e.placeholder=label;e.ariaLabel=label;return e}
function form(p={stock:true}){
const name=field(t('name'),p.name),price=field(t('price'),p.price,'input','number'),size=field(t('size'),p.size),c=el('select'),file=el('input',null,{type:'file',accept:'image/*',ariaLabel:t('photo')}),stock=el('input',null,{type:'checkbox',checked:p.stock,style:'width:auto'}),label=el('label'),status=el('p'),ok=el('button',t('save'));
CATS.forEach(x=>c.append(el('option',x)));c.value=p.cat||CATS[0];label.append(stock,' '+t('stock'));
ok.onclick=async()=>{if(!name.value.trim()||!(price.value>0)){(name.value.trim()?price:name).focus();return}
ok.disabled=true;status.textContent=t('saving');
try{let img=p.img||'';if(file.files[0]){if(!assets)throw 1;img=(await assets.upload(await shrink(file.files[0]))).id}
await db.doc('products/'+(p.id||'p'+Date.now())).set({name:name.value.trim(),price:+price.value,size:size.value,cat:c.value,stock:stock.checked,img});$('dlg').close()}
catch(e){status.textContent=t('fail');ok.disabled=false}};
const del=el('button',t('del'),{hidden:!p.id,onclick:async()=>{if(del.textContent!==t('sure')){del.textContent=t('sure');return}try{await db.doc('products/'+p.id).delete();$('dlg').close()}catch(e){status.textContent=t('fail')}}});
open(name,price,size,c,file,label,status,ok,del)}
async function shrink(f){const b=await createImageBitmap(f),s=Math.min(1,600/Math.max(b.width,b.height)),v=el('canvas',null,{width:b.width*s,height:b.height*s});v.getContext('2d').drawImage(b,0,0,v.width,v.height);return new Promise(r=>v.toBlob(r,'image/jpeg',.7))}
function showCart(){
let total=0;const rows=[],lines=[];cart.forEach(c=>{const p=items.find(x=>x.id===c.id);if(!p||!p.stock)return;total+=p.price*c.n;lines.push({name:p.name,price:p.price,n:c.n,img:p.img||''});const r=el('div',null,{className:'line'});
r.append(el('span',p.name+' × '+c.n+' = ₹'+p.price*c.n),el('button',t('rm'),{onclick:()=>{cart=cart.filter(x=>x!==c);keep();render();showCart()}}));rows.push(r)});
if(!rows.length)return open(el('p',t('empty')));
const who=field(t('you'),'','textarea'),num=String(shop.phone||'').replace(/\D/g,'');
const st=el('p',null,{role:'status'}),id='o'+Date.now()+Math.random().toString(36).slice(2,6);
const ok=()=>{if(who.value.trim())return true;st.textContent=t('need');who.focus();return false};
const place=el('button',t('send'),{onclick:async()=>{if(!ok())return;
const text='Sujesh order\n'+rows.map(r=>r.firstChild.textContent).join('\n')+'\n'+t('total')+': ₹'+total+'\n'+who.value;
place.disabled=true;st.textContent=t('saving');
try{await db.doc('orders/'+id).set({who:who.value.trim(),total,lines:lines.map((l,i)=>i<10?l:{...l,img:''}),at:Date.now()});st.textContent=t('saved')}catch(e){st.textContent=t('notSaved')}
if(num)place.replaceWith(el('a','WhatsApp',{className:'btn',target:'_blank',rel:'noopener',href:'https://wa.me/'+num+'?text='+encodeURIComponent(text)}))}});
open(...rows,el('h2',t('total')+': ₹'+total),who,place,st)}
function showOrders(){const n=[el('h2',t('orders'))];
[...orders].sort((a,b)=>b.at-a.at).forEach(o=>{const d=el('div',null,{className:'line',style:'display:block'});
d.append(el('p',new Date(o.at).toLocaleString('en-IN')),el('p',o.who,{style:'white-space:pre-line'}));
(o.lines||[]).forEach(l=>{const r=el('div',null,{className:'row'});if(l.img)r.append(el('img',null,{src:l.img,alt:l.name,width:80}));r.append(el('span',l.name+' × '+l.n+' = ₹'+l.price*l.n));d.append(r)});
const del=el('button',t('del'),{onclick:async()=>{if(del.textContent!==t('sure')){del.textContent=t('sure');return}try{await db.doc('orders/'+o.id).delete();orders=orders.filter(x=>x.id!==o.id);render();showOrders()}catch(e){del.textContent=t('fail')}}});
d.append(el('p',t('total')+': ₹'+o.total),del);n.push(d)});
if(!orders.length)n.push(el('p',t('noOrd')));open(...n)}
$('ordBtn').onclick=showOrders;
$('lang').onclick=()=>{lang=lang==='hi'?'en':'hi';keep();render()};$('q').oninput=render;$('close').onclick=()=>$('dlg').close();$('cartBtn').onclick=showCart;$('addBtn').onclick=()=>form();
$('setBtn').onclick=()=>{const ph=field(t('phone'),shop.phone),ad=field(t('addr'),shop.addr,'textarea'),st=el('p');open(ph,ad,st,el('button',t('save'),{onclick:async()=>{try{await db.doc('shop/info').set({phone:ph.value,addr:ad.value});$('dlg').close()}catch(e){st.textContent=t('fail')}}}))};
render();

const app=initializeApp(firebaseConfig),fs=getFirestore(app),auth=getAuth(app);
db={doc:p=>({set:d=>setDoc(doc(fs,p),d),delete:()=>deleteDoc(doc(fs,p))})};
assets={upload:async b=>({id:await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)})})};
const map=s=>s.docs.map(d=>({...d.data(),id:d.id}));
onSnapshot(collection(fs,'products'),s=>{items=map(s);loaded=true;failed=false;render()},()=>{failed=true;render()});
onSnapshot(doc(fs,'shop/info'),s=>{shop=s.data()||{};render()},()=>{});
let stop;
onAuthStateChanged(auth,u=>{admin=u?.uid===OWNER_UID;stop?.();stop=null;orders=[];$('login').textContent=u?'Logout':'Owner login';
if(admin)stop=onSnapshot(collection(fs,'orders'),s=>{orders=map(s);render()});render()});
$('login').onclick=()=>{if(auth.currentUser)return signOut(auth);
const em=field('Email','','input','email'),pw=field('Password','','input','password'),st=el('p');
open(em,pw,st,el('button','Login',{onclick:async()=>{try{await signInWithEmailAndPassword(auth,em.value,pw.value);$('dlg').close()}catch(e){st.textContent='Login nahi hua, email aur password check karein.'}}}))};
