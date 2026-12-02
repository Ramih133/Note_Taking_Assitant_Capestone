const $=id=>document.getElementById(id);const create=$('showCreate');if(create)create.onclick=()=>{$('createClass').hidden=!$('createClass').hidden};const panel=$('catchPanel');if(panel){$('toggleCatch').onclick=()=>{panel.hidden=!panel.hidden};$('closeCatch').onclick=()=>{panel.hidden=true};window.showCatchTab=t=>{panel.hidden=false;document.querySelectorAll('.catch-panel .panel-body').forEach(p=>p.hidden=p.id!==t+'Tab');document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x.dataset.tab===t))};document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>window.showCatchTab(b.dataset.tab))}const form=$('noteForm');if(form){const ed=$('editor'),title=$('noteTitle'),status=$('saveStatus');let dirty=false,timer,version=0;function changed(){dirty=true;version++;status.textContent='Unsaved changes';clearTimeout(timer);timer=setTimeout(save,900)}async function save(){if(!dirty)return;const v=version;dirty=false;$('bodyField').value=ed.innerHTML;status.textContent='Saving…';try{const r=await fetch(form.action,{method:'POST',body:new FormData(form),headers:{Accept:'application/json'}});if(!r.ok)throw Error('Save failed');status.textContent=v===version?'Saved':'Unsaved changes';if(v!==version){dirty=true;clearTimeout(timer);timer=setTimeout(save,450)}}catch(e){dirty=true;status.textContent='Save failed — retrying';clearTimeout(timer);timer=setTimeout(save,3000)}}ed.addEventListener('input',changed);title.addEventListener('input',changed);document.querySelectorAll('[data-command]').forEach(b=>b.onclick=()=>{ed.focus();document.execCommand(b.dataset.command,false,null);changed()});$('heading').onchange=e=>{ed.focus();document.execCommand('formatBlock',false,e.target.value);changed()};$('highlight').onclick=()=>{ed.focus();document.execCommand('hiliteColor',false,'#fff0aa');changed()};window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}})}
let mediaRecorder,recordedChunks=[],micStream;const start=$('startRecording'),stop=$('stopRecording');if(start&&navigator.mediaDevices&&window.MediaRecorder){start.onclick=async()=>{try{micStream=await navigator.mediaDevices.getUserMedia({audio:true});recordedChunks=[];mediaRecorder=new MediaRecorder(micStream);mediaRecorder.ondataavailable=e=>{if(e.data.size)recordedChunks.push(e.data)};mediaRecorder.onstop=()=>{const blob=new Blob(recordedChunks,{type:mediaRecorder.mimeType||'audio/webm'}),url=URL.createObjectURL(blob),player=$('recordingPlayback'),link=$('downloadRecording');player.src=url;player.hidden=false;link.href=url;link.hidden=false;micStream.getTracks().forEach(t=>t.stop())};mediaRecorder.start();start.hidden=true;stop.hidden=false}catch(e){alert('Microphone access failed. Allow microphone access and try again.')}};stop.onclick=()=>{if(mediaRecorder&&mediaRecorder.state==='recording')mediaRecorder.stop();start.hidden=false;stop.hidden=true}}else if(start){start.onclick=()=>alert('Audio recording is not supported in this browser.')}const compare=$('compareNotes');if(compare)compare.onclick=async()=>{const result=$('catchResult'),insert=$('insertCatch');result.hidden=false;result.textContent='Comparing…';insert.hidden=true;const fd=new FormData();fd.append('csrf',window.noteCsrf);fd.append('note_id',window.noteId);fd.append('tool','catchup');fd.append('extra',$('lectureTranscript').value);try{const r=await fetch('/studio/tool-run',{method:'POST',body:fd}),d=await r.json();if(!r.ok)throw Error(d.error||'Comparison failed');result.textContent=d.result;insert.hidden=false;insert.onclick=()=>{const ed=$('editor');ed.appendChild(document.createElement('hr'));const p=document.createElement('p');p.textContent=d.result;ed.appendChild(p);ed.dispatchEvent(new Event('input',{bubbles:true}));insert.hidden=true}}catch(e){result.textContent=e.message}};

// Library search and sorting stay on the client; saved notes remain in SQLite.
(()=>{
 const search=document.getElementById('noteSearch');
 const sort=document.getElementById('noteSort');
 const list=document.getElementById('noteList');
 if(!list)return;
 function update(){
  const items=[...list.querySelectorAll('.note-preview')];
  const q=(search?.value||'').trim().toLowerCase();
  items.forEach(el=>{el.hidden=!el.textContent.toLowerCase().includes(q)});
  items.sort((a,b)=>sort?.value==='title'?a.dataset.title.localeCompare(b.dataset.title):b.dataset.updated.localeCompare(a.dataset.updated));
  items.forEach(el=>list.appendChild(el));
 }
 search?.addEventListener('input',update);sort?.addEventListener('change',update);
})();
// Course page term links open a note with ?find=<snippet>: scroll to that line and flash it
(function () {
  const find = new URLSearchParams(location.search).get('find');
  const editor = document.getElementById('editor');
  if (!find || !editor) return;
  const want = find.trim().toLowerCase().slice(0, 60);
  const blocks = editor.querySelectorAll('p, li, h1, h2, h3, blockquote, div');
  const matches = [...blocks].filter(el => el.textContent.toLowerCase().includes(want));
  const hit = matches.find(el => !matches.some(m => m !== el && el.contains(m)));  // innermost match
  if (!hit) return;
  hit.scrollIntoView({ block: 'center' });
  hit.classList.add('term-flash');
  setTimeout(() => hit.classList.remove('term-flash'), 2500);
})();

// Hide/show the class + notes columns so the page gets the screen. Choice is remembered.
(()=>{
 const shell=document.querySelector('.shell'),btn=document.getElementById('toggleLibrary');
 if(!shell||!btn)return;
 const set=open=>{
  shell.classList.toggle('focus',!open);btn.classList.toggle('on',open);
  btn.title=open?'Hide notes list':'Show notes list';
  try{localStorage.setItem('nbLibrary',open?'open':'closed')}catch(e){}
 };
 let open=false;try{open=localStorage.getItem('nbLibrary')==='open'}catch(e){}
 set(open);
 requestAnimationFrame(()=>shell.classList.add('animate'));
 btn.onclick=()=>set(shell.classList.contains('focus'));
})();

// Catch Up has its own box now; tabs only switch Lecture / Define / Files
(()=>{
 const panel=document.getElementById('catchPanel');if(!panel)return;
 window.showCatchTab=t=>{
  panel.hidden=false;
  if(t==='catch'){document.getElementById('catchCard').scrollIntoView({block:'nearest'});return}
  panel.querySelectorAll('.tool-card .panel-body').forEach(p=>p.hidden=p.id!==t+'Tab');
  panel.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===t));
 };
 panel.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>window.showCatchTab(b.dataset.tab));
})();
