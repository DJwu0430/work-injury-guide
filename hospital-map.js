const hospitalMapTitle = '職業傷病診治及職能復健專責醫院查詢';
const workTrainingGuidance = '如果你因職災遇到復工困難，想了解是否需要工作強化訓練，可先掛號職業醫學科門診，和醫師討論原本的工作內容、目前的困難與復工需求，再依評估結果及院方流程銜接職能復健。';
const hospitalSites = hospitalDirectory.flatMap(([name,address,lat,lng,url,label,note,branch],index)=>{
 const hospital = {name,address,lat,lng,url,label,note,id:String(index+1)};
 return branch ? [hospital,{...hospital,id:hospital.id+'-2',address:branch[0],lat:branch[1],lng:branch[2]}] : [hospital];
});
const hospitalCities = [...new Set(hospitalSites.map(site=>site.address.slice(0,3)))];
let hospitalMap;
let leafletLoad;

function hospitalLookupLink(mode) {
 return '<a href="#'+mode+'" data-hospital-lookup="'+mode+'">'+hospitalMapTitle+'</a>';
}

function hospitalLookupPage(mode) {
 const guidance = mode==='hospital-rehab' ? workTrainingGuidance :
  '可整理工作內容、症狀開始時間及已有的診療資料，向職業醫學科門診詢問。';
 return '<h1>'+hospitalMapTitle+'</h1><p>本地圖收錄 39 家認可職災職能復健機構，提供職業醫學科門診掛號資訊。</p>'+
  '<p>'+guidance+'</p><div class="hospital-controls"><label for="hospital-city">縣市</label>'+
  '<select id="hospital-city"><option value="">全部縣市</option>'+
  hospitalCities.map(city=>'<option>'+esc(city)+'</option>').join('')+
  '</select><button type="button" id="hospital-locate">使用我的位置</button></div>'+
  '<p id="hospital-status" role="status">選擇縣市，或使用定位依約略直線距離排序。</p>'+
  '<div id="hospital-map" aria-label="職能復健機構地圖"></div>'+
  '<p id="hospital-map-message" role="status"></p>'+
  '<p class="card hospital-link-help"><strong>掛號連結無法開啟？</strong> 請搜尋「院所名稱＋職業醫學科＋網路掛號」，從院方官方網站進入掛號系統。若同一醫療體系有多個院區，請先確認要就診的院區與科別。</p>'+
  '<h2>院所清單</h2><div id="hospital-results"></div>';
}

function loadHospitalMapLibrary() {
 if (window.L) return Promise.resolve(window.L);
 if (!leafletLoad) leafletLoad = new Promise((resolve,reject)=>{
  const stylesheet=document.createElement('link');
  stylesheet.rel='stylesheet';
  stylesheet.href='https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css';
  document.head.append(stylesheet);
  const script=document.createElement('script');
  script.src='https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js';
  const timeout=setTimeout(()=>reject(new Error('Map library timeout')),8000);
  script.onload=()=>{clearTimeout(timeout);resolve(window.L);};
  script.onerror=()=>{clearTimeout(timeout);reject(new Error('Map library unavailable'));};
  document.head.append(script);
 }).catch(error=>{leafletLoad=null;throw error;});
 return leafletLoad;
}

function hospitalDistance(site,position) {
 const radians=Math.PI/180;
 const latitude=(site.lat-position.lat)*radians;
 const longitude=(site.lng-position.lng)*radians;
 const value=Math.sin(latitude/2)**2+Math.sin(longitude/2)**2*
  Math.cos(position.lat*radians)*Math.cos(site.lat*radians);
 return 12742*Math.asin(Math.sqrt(Math.min(1,value)));
}

function startHospitalLookup() {
 const mapElement=document.querySelector('#hospital-map');
 const list=document.querySelector('#hospital-results');
 const city=document.querySelector('#hospital-city');
 const locate=document.querySelector('#hospital-locate');
 const status=document.querySelector('#hospital-status');
 const message=document.querySelector('#hospital-map-message');
 let position;
 let visible=[];
 let markerLayer;
 let markers=new Map();
 let selected;
 let L;

 function showOnMap(site) {
  if (!hospitalMap || !markerLayer) return;
  hospitalMap.setView([site.lat,site.lng],15);
  markers.get(site.id)?.openPopup();
  mapElement.scrollIntoView({block:'nearest'});
 }

 function update() {
  visible=hospitalSites.filter(site=>!city.value||site.address.startsWith(city.value));
  if (position) visible.sort((a,b)=>hospitalDistance(a,position)-hospitalDistance(b,position));
  if (!visible.includes(selected)) selected=undefined;
  list.innerHTML=visible.map((site,index)=>{
   const web=site.url.startsWith('https:');
   const distance=position?' · 約 '+hospitalDistance(site,position).toFixed(1)+' 公里':'';
   return '<section class="card hospital-entry" id="hospital-site-'+site.id+'">'+
    '<h3>'+esc(site.name)+(position&&index===0?' <small>此範圍最近</small>':'')+'</h3>'+
    '<p>'+esc(site.address+distance)+'</p>'+
    (site.note?'<p>'+esc(site.note)+'</p>':'')+
    '<a href="'+esc(site.url)+'"'+(web?' target="_blank" rel="noopener noreferrer"':'')+'>'+esc(site.label)+'</a>'+
    ' <button type="button" data-hospital-pin="'+site.id+'" '+(!markerLayer?'hidden':'')+'>在地圖顯示</button></section>';
  }).join('');
  if (!markerLayer) return;
  markerLayer.clearLayers();
  markers=new Map();
  const points=[];
  visible.forEach((site,index)=>{
   const point=[site.lat,site.lng];
   points.push(point);
   const pin=L.circleMarker(point,{
    radius:position&&index===0?10:7,color:'#103f35',fillColor:position&&index===0?'#fbbf24':'#168166',fillOpacity:1,weight:2
   }).addTo(markerLayer);
   const popup=document.createElement('div');
   const name=document.createElement('strong');
   name.textContent=site.name;
   const address=document.createElement('p');
   address.textContent=site.address;
   const details=document.createElement('button');
   details.type='button';
   details.textContent='查看掛號方式';
   details.addEventListener('click',()=>document.getElementById('hospital-site-'+site.id)?.scrollIntoView({block:'nearest'}));
   popup.append(name,address,details);
   pin.bindPopup(popup);
   markers.set(site.id,pin);
  });
  if (position && !city.value) L.circleMarker([position.lat,position.lng],{
   radius:7,color:'#fff',fillColor:'#245abc',fillOpacity:1,weight:2
  }).bindTooltip('我的位置').addTo(markerLayer);
  const focus=selected||(position?visible[0]:null);
  if (focus && position && !city.value) hospitalMap.fitBounds([[position.lat,position.lng],[focus.lat,focus.lng]],{padding:[32,32],maxZoom:15});
  else if(points.length) hospitalMap.fitBounds(points,{padding:[22,22],maxZoom:14});
 }

 list.addEventListener('click',event=>{
  const id=event.target.closest('[data-hospital-pin]')?.dataset.hospitalPin;
  if (!id) return;
  selected=visible.find(site=>site.id===id);
  if (selected) showOnMap(selected);
 });
 city.addEventListener('change',()=>{
  selected=undefined;
  update();
  status.textContent=(city.value||'全部縣市')+' · '+visible.length+' 個據點'+(position?' · 依約略直線距離排序':'');
 });
 locate.addEventListener('click',()=>{
  if (!navigator.geolocation) {
   status.textContent='此瀏覽器無法定位，請手動選擇縣市。';
   return;
  }
  locate.disabled=true;
  status.textContent='正在取得位置…';
  navigator.geolocation.getCurrentPosition(({coords})=>{
   if (!mapElement.isConnected) return;
   position={lat:coords.latitude,lng:coords.longitude};
   city.value='';
   selected=undefined;
   update();
   locate.disabled=false;
   status.textContent='已依約略直線距離排序。實際交通時間請以導航為準。';
  },()=>{
   if (!mapElement.isConnected) return;
   locate.disabled=false;
   status.textContent='無法取得位置，請手動選擇縣市。';
  },{timeout:10000,maximumAge:60000});
 });
 update();
 message.textContent='正在載入地圖…';
 loadHospitalMapLibrary().then(library=>{
  if (!mapElement.isConnected) return;
  L=library;
  hospitalMap=L.map(mapElement,{scrollWheelZoom:false}).setView([23.75,120.95],7);
  const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
   attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',maxZoom:19
  }).addTo(hospitalMap);
  markerLayer=L.layerGroup().addTo(hospitalMap);
  tiles.on('tileerror',()=>{message.textContent='底圖載入不完整，仍可使用院所清單。';});
  tiles.on('tileload',()=>{message.textContent='地圖標記為名冊地址附近的約略位置。';});
  message.textContent='地圖標記為名冊地址附近的約略位置。';
  update();
 }).catch(()=>{
  if (!mapElement.isConnected) return;
  mapElement.hidden=true;
  message.textContent='地圖暫時無法載入，仍可用下方院所清單查詢與掛號。';
 });
}
