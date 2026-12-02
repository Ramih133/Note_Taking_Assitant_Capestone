const form=document.getElementById('courseAiForm');
const mode=document.getElementById('courseAiMode');
const log=document.getElementById('courseAiMessages');
const question=form.elements.question;
const course=form.elements.course_id;
const submit=document.getElementById('caSubmit');
const clear=document.getElementById('caClear');
const empty=document.getElementById('caEmpty');
const status=document.getElementById('caStatus');
const tabs=[...document.querySelectorAll('.ca-tool')];
const config={chat:['Ask Your Notes','Find answers grounded in your saved course material.','Try asking: What are the key concepts in my notes?','Your question','Ask about your course…','Send question'],guide:['Study Guide Generator','Turn saved course material into a structured review.','Select a course and generate your study guide.','','','Generate study guide'],coding:['Coding Assistant','Get explanations, debugging help and programming guidance.','Try pasting a Python function and asking how it works.','Code or programming question','Paste code or describe your problem…','Explain code'],math:['Math Assistant','Understand the reasoning behind each step.','Try: Solve 2x + 5 = 17.','Math problem','Enter an equation or math question…','Solve problem']};
config.flashcards=['Flashcards','Review course concepts with flip cards.','Choose a course to begin.','','','Generate flashcards']; config.quiz=['Quiz Generator','Test your knowledge and get feedback.','Choose a course to begin.','','','Generate quiz'];
config.assignment=['Assignment Analysis','Compare assignment requirements and your draft with course material.','Select a course and paste or upload your assignment instructions.','Assignment instructions','Paste instructions or rubric…','Analyze Assignment'];
const lesson=form.elements.note_id; const lessonOptions=[...lesson.options].slice(1); const prompt=form.elements.coding_prompt; const questionLabel=document.getElementById("courseAiQuestion"); const questionHome=document.createComment("question home"); questionLabel.before(questionHome); const logHome=document.createComment("log home"); log.before(logHome);
function filterLessons(){const previous=lesson.value;lesson.replaceChildren(new Option("Select a lesson",""),...(mode.value==="guide"?[new Option("All lessons","all")]:[]),...lessonOptions.filter(o=>o.dataset.course===course.value));lesson.value=previous; if(lesson.selectedIndex<0)lesson.selectedIndex=0;} course.addEventListener("change",filterLessons);
const histories={}; let busy=false;
// Chainlit is optional on the server. Without it, Ask Your Notes uses this page's form.
const useChainlit=document.getElementById('chainlitBox').dataset.on==='1';
config.summary=['AI Summarizer','Summarize sampled course material in your preferred format.','Choose a course and summary format.','','','Summarize notes'];
const noQuestion=['summary','guide','flashcards','quiz'].concat(useChainlit?['chat']:[]);
function updateMode(value){if(!config[value]||busy)return; if(mode.value!==value){histories[mode.value]=[...log.children];log.replaceChildren(...(histories[value]||[]));question.value='';} mode.value=value;form.dataset.tool=value;const c=config[value], standalone=['coding','math'].includes(value);tabs.forEach(t=>t.setAttribute('aria-pressed',String(t.dataset.mode===value)));document.getElementById('caTitle').textContent=c[0];document.getElementById('caDesc').textContent=c[1];document.getElementById('caExample').textContent=c[2];document.getElementById('caInputLabel').textContent=c[3];document.getElementById('courseAiClass').hidden=standalone;course.required=!standalone;course.disabled=standalone;document.getElementById('courseAiQuestion').hidden=noQuestion.includes(value);question.required=!noQuestion.includes(value);question.disabled=noQuestion.includes(value);question.placeholder=c[4];question.classList.toggle('ca-code',value==='coding');submit.textContent=c[5];const chat=value==='chat'&&useChainlit; document.getElementById('chainlitBox').hidden=!chat; form.hidden=chat; clear.hidden=chat; const frame=document.getElementById('chainlitFrame'); if(chat && !frame.getAttribute('src')) frame.src='/chat/';submit.hidden=chat;document.getElementById('courseAiClass').hidden=standalone||chat;course.required=!standalone&&!chat;syncOptions();syncLayout();empty.hidden=log.children.length>0;status.textContent='';}
function syncLayout(){const coding=mode.value==="coding", scoped=["guide","flashcards","quiz","summary"].includes(mode.value); document.getElementById("courseAiLesson").hidden=!scoped;lesson.disabled=!scoped;lesson.required=scoped;if(scoped)filterLessons();const assignment=mode.value==="assignment";document.getElementById("assignmentDraft").hidden=!assignment;form.elements.assignment_draft.disabled=!assignment;document.getElementById("assignmentFiles").hidden=!assignment;form.elements.assignment_file.disabled=!assignment;form.elements.draft_file.disabled=!assignment;if(assignment){question.required=false;document.getElementById('assignmentInstructionsSlot').append(questionLabel);document.getElementById('assignmentDraftSlot').append(document.getElementById('assignmentDraft'));}else{questionHome.after(questionLabel);}document.getElementById("codingPrompt").hidden=!coding;prompt.disabled=!coding;document.getElementById("codingWorkspace").hidden=!coding;if(coding){document.getElementById("codingInputSlot").append(questionLabel);document.getElementById("codingOutputSlot").append(log);document.getElementById("caInputLabel").textContent="Your Code";question.required=false;}else{if(!assignment)questionHome.after(questionLabel);logHome.after(log);}}
function syncOptions(){const v=mode.value; for(const [id,show] of [['chatOptions',v==='chat'],['codingOptions',v==='coding']]){const box=document.getElementById(id);box.hidden=!show;box.querySelectorAll('select,textarea').forEach(e=>e.disabled=!show);}const need=!['coding','math'].includes(v)&&!(v==='chat'&&form.elements.scope.value==='general');course.disabled=!need;course.required=need;document.getElementById('courseAiClass').hidden=!need;}
form.elements.scope.addEventListener('change',syncOptions);
tabs.forEach(t=>t.addEventListener('click',()=>updateMode(t.dataset.mode)));updateMode(new URLSearchParams(location.search).get('tool')||'chat');clear.addEventListener('click',()=>{log.replaceChildren();histories[mode.value]=[];empty.hidden=false;status.textContent='';});
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;}
function cleanAnswer(text){
 return String(text||'No answer returned.').replace(/\r\n?/g,'\n').replace(/&(?:#x([0-9a-f]+)|#([0-9]+)|(amp|lt|gt|quot|apos|nbsp));/gi,(all,hex,dec,name)=>{
  if(name)return ({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '})[name.toLowerCase()];
  const n=parseInt(hex||dec,hex?16:10);return n>0&&n<=0x10ffff?String.fromCodePoint(n):all;
 });
}
function inlineAnswer(target,text){
 const parts=text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*)/g);
 for(const part of parts){
  if(!part)continue;
  if(part.startsWith('`')&&part.endsWith('`'))target.append(el('code','',part.slice(1,-1)));
  else if((part.startsWith('**')&&part.endsWith('**'))||(part.startsWith('__')&&part.endsWith('__')))target.append(el('strong','',part.slice(2,-2)));
  else if(part.startsWith('*')&&part.endsWith('*'))target.append(el('em','',part.slice(1,-1)));
  else target.append(document.createTextNode(part));
 }
}
function renderAnswer(target,text){
 const lines=cleanAnswer(text).split('\n');let code=null,list=null,kind='',paragraph=[];
 function flush(){if(paragraph.length){const p=el('p');inlineAnswer(p,paragraph.join('\n'));target.append(p);paragraph=[];}}
 function endCode(){const pre=el('pre');pre.append(el('code','',code.join('\n')));target.append(pre);code=null;}
 for(const raw of lines){
  if(/^\s*(?:\\?`){3}/.test(raw)){flush();list=null;if(code!==null)endCode();else code=[];continue;}
  if(code!==null){code.push(raw);continue;}
  const line=raw.replace(/\\([*`_#-])/g,'$1');
  if(!line.trim()){flush();list=null;continue;}
  const heading=line.match(/^\s*#{1,6}\s+(.+)/);
  if(heading){flush();list=null;const h=el('h3');inlineAnswer(h,heading[1]);target.append(h);continue;}
  if(/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)){flush();list=null;target.append(el('hr'));continue;}
  const item=line.match(/^\s*(?:(\d+)[.)]|[-*•])\s+(.+)/);
  if(item){flush();const next=item[1]?'ol':'ul';if(!list||kind!==next){list=el(next);kind=next;target.append(list);}const li=el('li');if(item[1])li.value=Number(item[1]);inlineAnswer(li,item[2]);list.append(li);continue;}
  list=null;paragraph.push(line);
 }
 flush();if(code!==null)endCode();
}
function renderAssignment(target,text,hasDraft){
 const names=['Assignment overview','Assignment requirements','Relevant course material','Completion guidance','Draft feedback'];
 let section=null,list=null,kind='',skip=false;
 String(text||'No answer returned.').split('\n').forEach(raw=>{
  let line=raw.trim().replace(/\\([.*_#-])/g,'$1').replace(/\*\*|\*/g,'');
  if(!line||/^[-_]{3,}$/.test(line))return;
  const heading=line.replace(/^#{1,6}\s*/,'').replace(/:$/,'');
  const name=names.find(n=>n.toLowerCase()===heading.toLowerCase());
  if(name||/^#{1,6}\s/.test(line)){
   skip=!hasDraft&&/draft feedback|missing requirements/i.test(heading);
   if(skip)return;
   section=el('section','ca-assignment-section');section.append(el('h3','',name||heading));target.append(section);list=null;return;
  }
  if(skip)return;
  if(!section){section=el('section','ca-assignment-section');target.append(section);}
  const item=line.match(/^(?:(\d+)[.)]|[-•])\s+(?:\[[ xX]\]\s*)?(.*)/);
  if(item){const next=item[1]?'ol':'ul';if(!list||kind!==next){list=el(next);kind=next;section.append(list);}const li=el('li','',item[2]);if(item[1])li.value=Number(item[1]);list.append(li);}
  else{list=null;section.append(el('p','',line));}
 });
}
const practiceHistory=new Map();
form.addEventListener('submit',async e=>{e.preventDefault();if(busy)return;const data=new FormData(form), value=mode.value;const practiceKey=JSON.stringify([value,data.get('course_id'),data.get('note_id')]);if(['quiz','flashcards'].includes(value))data.set('previous_questions',JSON.stringify(practiceHistory.get(practiceKey)||[]));if(value==='coding'){data.set('code',question.value);data.set('question',prompt.value);log.replaceChildren();}busy=true;[submit,clear,...tabs].forEach(b=>b.disabled=true);empty.hidden=true;status.textContent='Working on your request…';submit.textContent='Generating…';const entry=el('article','ca-entry'), answer=el('div','ca-answer');entry.append(el('div','ca-question',['summary','guide','flashcards','quiz'].includes(value)?config[value][5]:(value==='assignment'?'Assignment analysis':String(data.get('question')||''))),answer);answer.append(el('p','','Generating response…'));log.append(entry);try{const res=await fetch('/studio/course-ai',{method:'POST',body:data});const result=await res.json();if(!res.ok)throw Error(typeof result.detail==='string'?result.detail:'Request failed. Check your input.');answer.replaceChildren();if(result.items){practiceHistory.set(practiceKey,[...(practiceHistory.get(practiceKey)||[]),...result.items.map(x=>x.question)].slice(-100));showPractice(answer,result.items,value);status.textContent='Ready';return;}const copy=el('button','ca-secondary','Copy');copy.type='button';copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(cleanAnswer(result.answer||''));copy.textContent='Copied';}catch{copy.textContent='Copy unavailable';}});answer.append(copy,el('strong','','AI response'));if(result.sections){result.sections.forEach(section=>{const block=el('section','ca-source-section');block.append(el('h3','',section.label));renderAnswer(block,section.text);answer.append(block);});}else if(value==='assignment')renderAssignment(answer,result.answer,result.has_draft);else renderAnswer(answer,result.answer);answer.append(el('small','',String(result.mode||'')));(result.sources||[]).forEach((s,i)=>{const d=el('details');d.append(el('summary','',`Source ${i+1} · ${s.title}`),el('p','',s.text));if(typeof s.url==='string'&&s.url.startsWith('/')&&!s.url.startsWith('//')){const a=el('a','','Open source');a.href=s.url;d.append(a);}answer.append(d);});if(value!=='coding'&&value!=='assignment')question.value='';status.textContent='Response ready';}catch(err){answer.replaceChildren(el('p','ca-error',err.message||'Unable to generate a response.'));status.textContent='Request failed';}finally{busy=false;[submit,clear,...tabs].forEach(b=>b.disabled=false);submit.textContent=config[value][5];}});

function showPractice(target, items, tool){
 let index=0, score=0; const total=items.length;
 function show(){
  target.replaceChildren();
  if(index===items.length){target.append(el('h3','ca-finish',tool==='quiz'?`Score: ${score}/${total} (${Math.round(score/total*100)}%)`:'Review complete'));const restart=el('button','ca-secondary','Start again');restart.type='button';restart.onclick=()=>{index=0;score=0;show();};target.append(restart);return;}
  const item=items[index];target.append(el('small','',`${tool==='quiz'?'Question':'Card'} ${index+1} of ${total}`));const progress=el('progress','ca-progress');progress.max=total;progress.value=index+1;progress.setAttribute('aria-label','Practice progress');target.append(progress);
  const card=el('button','ca-flip',item.question);card.type='button';target.append(card);
  if(tool==='flashcards'){
   let flipped=false;const hint=el('p','ca-flip-hint','QUESTION · Click card to reveal answer');target.insertBefore(hint,card);card.onclick=()=>{flipped=!flipped;card.textContent=flipped?item.answer:item.question;card.classList.toggle('ca-flipped',flipped);hint.textContent=flipped?'ANSWER · Click to see question':'QUESTION · Click card to reveal answer';};const prev=el('button','ca-secondary','Previous card');prev.type='button';prev.disabled=index===0;prev.onclick=()=>{index--;show();};target.append(prev);
   const next=el('button','ca-secondary','Next card');next.type='button';next.onclick=()=>{index++;show();};target.append(next);
  }else{
   card.disabled=true;card.classList.add('ca-quiz-question');const options=[];item.options.forEach((text,i)=>{const b=el('button','ca-choice',String.fromCharCode(65+i)+'.  '+text);b.type='button';options.push(b);target.append(b);b.onclick=()=>{options.forEach(x=>x.disabled=true);if(i===item.correct)score++;else b.classList.add('ca-wrong');target.append(el('strong','ca-feedback',i===item.correct?'Correct!':'Not quite — review the explanation.'));options[item.correct].classList.add('ca-correct');target.append(el('p','',item.explanation));const next=el('button','ca-secondary','Next question');next.type='button';next.onclick=()=>{index++;show();};target.append(next);};});
  }
 }
 show();
}
