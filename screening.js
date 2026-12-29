// Keep retired choices in their original slots so saved answer IDs remain valid.
const screeningQuestions = [
 ['event','發生了什麼事？',['工作時突然受傷','上下班途中發生事故','工作一段時間後慢慢出現症狀',null,'因公外出途中發生事故']],
 ['care','目前就醫了嗎？',['還沒就醫','已就醫或正在治療','目前住院',null,'已出院，仍在治療','已結束治療']],
 ['work','現在做原本的工作有困難嗎？',['目前不能工作','有些原本的任務做不了','已回去工作，但遇到困難','對工作影響不大','我不確定','已回去工作，目前穩定']],
 ['need','眼前最想處理什麼？（可複選）',['釐清症狀是否和工作有關','請假或收入','申請給付或補助','工作調整','目前沒有特定需求']],
 ['pay','不能工作的期間，有領到原本的薪資嗎？',['有','沒有或只領到部分','我不確定'],a=>a.work==='0'&&a.care!=='0'],
 ['claim','有向勞保局申請職災保險給付嗎？',['還沒申請','已送件，等待審查','已收到審查結果','我不確定'],a=>a.work==='0'||a.need?.includes('1')||a.need?.includes('2')]
];
const checklistKey='rtw-navigation:checklist:v1';
const insurancePortalUrl='https://edesk.bli.gov.tw/me/#/home';
const claimStatuses=['未申請','已送件','需補件','已收到結果'];
let answers={}, questionIndex=0;
let checklist=null, checklistRaw=null, checklistMessage='';
try {
 checklistRaw=localStorage.getItem(checklistKey);
 if(checklistRaw!==null){
  const saved=JSON.parse(checklistRaw);
  if(!saved?.answers||!Array.isArray(saved.answers.need)||!Array.isArray(saved.completed)||!saved.claims||typeof saved.updatedOn!=='string')throw new Error('Invalid checklist');
  checklist=saved;
 }
} catch {
 checklistMessage='無法讀取已儲存的行動清單。請確認瀏覽器允許儲存網站資料。';
}
function visibleQuestions(values=answers){
 return screeningQuestions.filter(q=>!q[3]||q[3](values));
}
function saveChecklist(changes){
 const next={answers:{},completed:[],claims:{},...checklist,...changes,updatedOn:todayForReview()};
 try {
  if(localStorage.getItem(checklistKey)!==checklistRaw){
   document.querySelector('#checklist-status').textContent='其他分頁已更新行動清單。請重新整理後再試。';
   return false;
  }
  const encoded=JSON.stringify(next);
  localStorage.setItem(checklistKey,encoded);
  checklistRaw=encoded;
  checklistMessage='已儲存在此瀏覽器。';
 } catch {
  checklistMessage='這次變更尚未儲存。請確認瀏覽器允許網站儲存資料後再試。';
 }
 // Keep the current session usable when browser storage is unavailable.
 checklist=next;
 return true;
}
function checklistStatus(){
 return '<p id="checklist-status" role="status">'+esc(checklistMessage)+'</p>';
}
function checklistEdit(){
 const fields=screeningQuestions.map(([key,title,options,show])=>{
  const hidden=show&&!show(checklist.answers);
  const inputs=key==='need'?options.slice(0,4).map((label,i)=>'<label><input type="checkbox" name="need" value="'+i+'" '+(checklist.answers.need.includes(String(i))?'checked':'')+'> '+label+'</label>').join(''):radios(key,options,checklist.answers[key]);
  return '<fieldset data-question="'+key+'" '+(hidden?'hidden disabled':'')+'><legend>'+title+'</legend>'+inputs+'</fieldset>';
 }).join('');
 return '<h1>更新我的狀況</h1><p>上次的回答已帶入，只要修改有變動的項目。</p><form data-form="checklist-edit">'+fields+checklistStatus()+'<button type="submit" class="primary">儲存並更新行動清單</button>'+button('back','取消')+'</form>';
}
function checklistFormAnswers(form){
 const formData=new FormData(form);
 const values=Object.fromEntries(formData);
 values.need=formData.getAll('need');
 return values;
}
function updateChecklistQuestions(form){
 const visible=new Set(visibleQuestions(checklistFormAnswers(form)).map(([key])=>key));
 for(const field of form.querySelectorAll('[data-question]')){
  field.hidden=!visible.has(field.dataset.question);
  field.disabled=field.hidden;
 }
}
function screeningForm(){
 const [key,title,options]=visibleQuestions()[questionIndex];
 const multi=key==='need';
 const fields=multi?options.map((option,i)=>'<label><input type="checkbox" name="answer" value="'+i+'" '+(answers[key]?.includes(String(i))?'checked':'')+'> '+option+'</label>').join(''):radios('answer',options,answers[key]);
 return '<h1>'+title+'</h1><p>第 '+(questionIndex+1)+' 題</p><form data-form="screening"><fieldset><legend>請選擇</legend>'+fields+'</fieldset><button class="primary" type="submit">'+(questionIndex===visibleQuestions().length-1&&key!=='need'?'查看行動清單':'繼續')+'</button>'+checklistStatus()+'</form>';
}
function screeningActions(a){
 const items=[];
 const add=(id,title,why,next,action)=>items.push({id,title,why,next,action});
 const need=i=>a.need.includes(i);
 if(a.care==='0'||a.care==='3')add('care','先取得醫療協助','你還沒就醫，或不確定目前的就醫狀態。','安排就醫，並記下受傷經過或症狀何時開始。','');
 if(need('0')||a.event==='2'||a.event==='3')add('medical','了解傷病是否和工作有關','你想釐清工作關聯，或症狀是逐漸出現、原因尚不清楚。','整理工作內容、症狀開始時間與已有的診療資料，向職業醫學門診詢問。',hospitalLookupLink('hospital-medical'));
 if(a.claim==='1')add('waiting','查看申請通知','你的職災保險給付已送件。','若收到補件通知，依通知確認需補交哪些資料及期限。復工準備也可同步進行。',link('insurance')+' <a class="action-link" href="'+insurancePortalUrl+'" target="_blank" rel="noopener noreferrer">進度查詢</a><p><small>若申請已核准，可點選「更新我的狀況」，將申請進度改為「已收到審查結果」。</small></p>');
 else if(a.claim==='2')add('decision','確認勞保局的審查結果','你已收到審查結果。','先查看通知內容，若有疑問，保留通知並向承辦窗口確認後續流程。',link('insurance'));
 if(['0','1','2'].includes(a.work)||need('1')||need('2')||need('3')||a.care==='2')add('money','確認請假、給付與補助','你的回答涉及工作、住院、收入或申請給付與補助方面的需求。','依你的答案，先查下列項目及申請條件。',button('screen-benefits','查看相關給付與補助',true));
 if(a.work==='0'||a.work==='1'||a.work==='2'||need('3')){
  if(a.work==='2')add('review','回報復工後遇到的困難','你已回去工作，但有些情況仍需要處理。','記下哪些任務最吃力，以及原先約定的調整有沒有落實。',button('review','新增復工回報',true));
  else add('plan','整理回去工作的安排','你目前有工作限制，或想討論工作調整。','記下原本工作的重量、頻率、工時與目前困難，再和職場窗口討論。',button('record','整理復工安排',true));
  if(a.work!=='4')add('rehab','詢問職能復健與工作強化','你回報了工作困難或想調整任務。','把原工作要求和目前的困難帶給專業團隊，由團隊評估是否需要工作能力評估、工作調整或工作強化訓練。','<p>'+workTrainingGuidance+'</p>'+hospitalLookupLink('hospital-rehab'));
 }
 if(!items.length)add('support','找人一起確認下一步','目前還有資訊需要釐清。','可以先向所在縣市的職災服務窗口說明情況。',link('local'));
 return items;
}
function screeningBenefits(a){
 const names=['公傷病假','雇主職災補償'];
 if(a.care!=='0')names.push('醫療給付');
 if(a.work==='0'&&a.pay!=='0'&&a.care!=='0')names.push('傷病給付');
 if(a.care==='2')names.push('住院治療期間照護補助');
 if(['1','2'].includes(a.work)||a.need.includes('3'))names.push('職能復健津貼','雇主輔助設施補助');
 return new Set(names);
}
function tracksBenefit(title,recommended){
 const preference=checklist.tracking?.[title];
 return preference??(recommended.has(title)||Object.hasOwn(checklist.claims,title));
}
function benefitTrackingCheckbox(title,recommended){
 return '<label><input type="checkbox" data-track-benefit="'+esc(title)+'" '+(tracksBenefit(title,recommended)?'checked':'')+'> 在行動清單追蹤<span class="visually-hidden"> '+esc(title)+'</span></label>';
}
function screeningResult(){
 const items=screeningActions(checklist.answers);
 const completedIds=new Set(checklist.completed.map(item=>item.id));
 const actionIds=new Set(items.map(item=>item.id));
 const checkbox=(id,checked)=>'<label><input type="checkbox" data-done="'+esc(id)+'" '+(checked?'checked':'')+'> 標記為已處理</label>';
 const actions=items.map(item=>{
  const checked=completedIds.has(item.id);
  return card(item.title,'<p><small>'+item.why+'</small></p><p>'+item.next+'</p>'+item.action+checkbox(item.id,checked),checked);
 }).join('');
 const previousActions=checklist.completed.filter(item=>item.id!=='report'&&!actionIds.has(item.id))
  .map(item=>card(esc(item.title),checkbox(item.id,true),true)).join('');
 const recommended=screeningBenefits(checklist.answers);
 const trackable=benefits.filter(([,title])=>tracksBenefit(title,recommended));
 const claims=trackable.map(([,title,,,,office])=>{
  const medical=title==='醫療給付';
  const usesInsurancePortal=medical||office==='勞動部勞工保險局（勞保局）';
  const progressLookup=usesInsurancePortal
   ?'<a href="'+insurancePortalUrl+'" target="_blank" rel="noopener noreferrer">勞保局 e 化服務系統</a>'
   :esc(office);
  const status=checklist.claims[title]??'';
  const statuses=title==='雇主職災補償'?['尚未與雇主確認','已提出，等待回覆','已收到部分補償','已處理完成']:
   title==='公傷病假'?['尚未提出','已提出，等待回覆','需補資料','已收到結果']:claimStatuses;
  return '<label><strong>'+esc(title)+'</strong> <select data-claim="'+esc(title)+'">'+'<option value="">尚未記錄</option>'+statuses.map((name,i)=>'<option value="'+i+'" '+(String(i)===status?'selected':'')+'>'+name+'</option>').join('')+'</select></label>'+
   '<p><small>進度查詢方式：'+progressLookup+
   (medical?'（適用於已送件申請自墊醫療費用核退）':'')+'</small></p>'+
   (status==='2'&&title!=='雇主職災補償'?'<p><small>請查看補件通知，確認要補交的文件和期限。</small></p>':'');
 }).join('');
  return '<h1>我的職災行動清單</h1>'+
  '<p><small>最後更新：<span id="checklist-updated-on">'+esc(checklist.updatedOn)+'</span>。<br>下次請用同一裝置、同一瀏覽器開啟原網址。</small></p>'+
  button('screen-edit','更新我的狀況',true)+checklistStatus()+
  '<p class="pas-help" style="color:#a40000;background:#fff;border-left:4px solid #a40000;padding:12px 14px;margin:20px 0 24px">'+
  '<strong>不確定下一步怎麼做？</strong><br>'+
  '<a href="#pas-offices" data-go="pas-offices" style="display:inline-block;background:#a40000;color:#fff;font-size:1.1em;font-weight:700;line-height:1.4;padding:12px 16px;margin:8px 0;border-radius:8px;text-decoration:none">直接找各縣市職災專服員 →</a><br>'+
  '可諮詢職災權益、就醫與復工問題。</p>'+
  '<h2>接下來可以做什麼</h2>'+
  '<p>你可以先處理目前最需要的事項，不必照清單順序進行。完成後，勾選「標記為已處理」。</p>'+
  actions+
 card('我的給付與補助追蹤','<p>可逐項記錄進度。到「查看相關給付與補助」調整要追蹤的項目。</p>'+(actionIds.has('money')?'':button('screen-benefits','查看相關給付與補助'))+(claims||'<p>目前沒有追蹤項目。</p>'))+
 (previousActions?'<details class="glossary"><summary>先前狀況的已處理事項</summary>'+previousActions+'</details>':'')+
 button('all-benefits','查全部權益')+button('resources','找其他服務');
}
