const $=s=>document.querySelector(s)
const menu=$('.menu'),nav=$('nav')
menu.onclick=()=>menu.setAttribute('aria-expanded',nav.classList.toggle('open'))
nav.onclick=()=>{nav.classList.remove('open');menu.setAttribute('aria-expanded',false)}
if($('.plan')){
 const boxes=[...document.querySelectorAll('input')]
 function refresh(){
  const n=boxes.filter(x=>x.checked).length
  $('progress').value=n
  $('#count').textContent=n+' of 7 steps complete · Saved in this browser'
  try{localStorage.margoPlan=JSON.stringify(boxes.map(x=>x.checked))}catch{$('#count').textContent=n+' of 7 · Session only'}
 }
 boxes.forEach((b,i)=>{try{b.checked=!!JSON.parse(localStorage.margoPlan||'[]')[i]}catch{} b.onchange=refresh})
 refresh()
}
if($('.grid')) album()
async function album(){
 const samples=['Little Miss Margo','In the garden','Forty winks'].map((title,i)=>({title,url:['sofa','garden','nap'][i]+'.jpg'}))
 let photos=samples,index=0,db
 const grid=$('.grid'),dialog=$('dialog'),drop=$('#drop'),status=$('[role=status]')
 function show(i){
  index=(i+photos.length)%photos.length
  const p=photos[index]
  if(dialog){
   $('dialog img').src=p.url
   $('.remove').hidden=!p.id
   if(!dialog.open)dialog.showModal()
  }else{
   $('.photo').style.backgroundImage='url("'+p.url+'")'
   $('.photo').setAttribute('aria-label',p.title)
   $('.caption span').textContent=p.title
   $('.dots').replaceChildren(...Array.from({length:Math.min(photos.length,5)},(_,j)=>{
    const b=document.createElement('button'),k=Math.max(0,Math.min(index-2,photos.length-5))+j
    b.className=k===index?'on':''
    b.setAttribute('aria-label','Photo '+(k+1))
    b.onclick=()=>show(k)
    return b
   }))
  }
 }
 function render(){
  grid.replaceChildren(...photos.slice(0,dialog?photos.length:3).map((p,i)=>{
   const b=document.createElement('button')
   b.style.backgroundImage='url("'+p.url+'")'
   b.setAttribute('aria-label','Open photo '+(i+1)+' · '+p.title)
   b.onclick=()=>dialog?show(i):location.assign('gallery.html#'+i)
   return b
  }))
  if(!dialog)show(0)
 }
 $('.controls button:first-child').onclick=()=>show(index-1)
 $('.controls button:last-child').onclick=()=>show(index+1)
 document.addEventListener('keydown',e=>{
  if(dialog&&!dialog.open)return
  if(e.key==='ArrowRight')show(index+1)
  if(e.key==='ArrowLeft')show(index-1)
 })
 const surface=$('.photo')||$('dialog img')
 let start
 surface.ontouchstart=e=>start=e.touches[0].clientX
 surface.ontouchend=e=>{let d=start-e.changedTouches[0].clientX;if(Math.abs(d)>45)show(index+Math.sign(d))}
 render()
 function run(action){return new Promise((resolve,reject)=>{
  const tx=db.transaction('photos','readwrite'),req=action(tx.objectStore('photos'))
  tx.oncomplete=()=>resolve(req.result)
  tx.onabort=()=>reject(tx.error)
 })}
 async function sync(){photos=(await run(s=>s.getAll())).reverse().concat(samples);render()}
 if(dialog)$('.close').onclick=()=>dialog.close()
 try{
  db=await new Promise((resolve,reject)=>{
   const req=indexedDB.open('margoAlbum',1)
   req.onupgradeneeded=()=>req.result.createObjectStore('photos',{keyPath:'id',autoIncrement:true})
   req.onsuccess=()=>resolve(req.result)
   req.onerror=reject
  })
  await sync()
 }catch{if(status){status.textContent='Photo storage unavailable. Allow website storage and reload.';drop.hidden=true}}
 if(!dialog)return
 if(/^#\d+$/.test(location.hash))show(Number(location.hash.slice(1)))
 $('.remove').onclick=async()=>{
  if(!confirm('Remove this photo from this browser?'))return
  await run(s=>s.delete(photos[index].id));dialog.close();await sync()
 }
 async function add(files){
  let count=0
  status.textContent='Preparing photos…'
  for(const f of files)try{
   if(!/^image\/(jpeg|png|webp)$/.test(f.type))continue
   const im=await createImageBitmap(f),c=document.createElement('canvas'),scale=Math.min(1,1600/Math.max(im.width,im.height))
   c.width=im.width*scale;c.height=im.height*scale
   c.getContext('2d').drawImage(im,0,0,c.width,c.height);im.close()
   await run(s=>s.add({url:c.toDataURL('image/jpeg',.88),title:'Margo at home'}));count++
  }catch{}
  status.textContent=count+' added.'+(count<files.length?' Some files could not be saved. Check file types and storage.':'')
  await sync()
 }
 drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')}
 drop.ondragleave=()=>drop.classList.remove('over')
 drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');add([...e.dataTransfer.files])}
 $('input').onchange=e=>{add([...e.target.files]);e.target.value=''}
 const save=document.createElement('button')
 save.className='pill';save.textContent='Download my album'
 grid.after(save)
 save.onclick=()=>{
  const mine=photos.filter(p=>p.id)
  if(!mine.length){status.textContent='Add your own photos first.';return}
  const html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Margo Leadbetter Williams</title><style>body{text-align:center;background:#fff5dd;color:#48281e}img{width:min(90%,480px);margin:10px;border:10px solid white}</style><h1>Margo Leadbetter Williams</h1>'+mine.map(p=>'<img alt="Margo" src="'+p.url+'">').join('')
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([html],{type:'text/html'}))
  link.download='Margo-album.html';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 }
}
