const pasCities = [...new Set(pasOffices.map(([, address]) => address.slice(0, 3)))];

function pasLookupPage() {
 return '<h1>各縣市職災專服員（PAS）服務窗口</h1>'+
  '<label for="pas-city" style="font-size:2em">選擇縣市</label><select id="pas-city" style="font-size:2em;max-width:100%"><option value="">請選擇縣市</option>'+
  pasCities.map(city => '<option>'+esc(city)+'</option>').join('')+'</select>'+
  '<div id="pas-results"></div>';
}

function startPasLookup() {
 const citySelect = document.querySelector('#pas-city');
 const results = document.querySelector('#pas-results');

 citySelect.addEventListener('change', () => {
  const city = citySelect.value;
  const offices = pasOffices.filter(([, address]) => address.startsWith(city));
  results.innerHTML = city ? offices.map(([name, address, numbers]) => {
   const mapQuery = encodeURIComponent(address.split('號')[0]+'號');
   const phones = numbers.split(';').map(entry => {
    const [number, extension] = entry.split('#');
    return '<a href="tel:'+number.replaceAll('-', '')+'">'+esc(number)+'</a>'+
     (extension ? ' 分機 '+esc(extension) : '');
   }).join('<br>');
   const visitNote = ['苗栗縣', '臺中市'].includes(city)
    ? '<p>到訪前請先電話確認服務地點。</p>' : '';

   return '<article class="card"><h2>'+esc(name)+'</h2><p>'+esc(address)+'</p>'+
    '<p>'+phones+'</p>'+visitNote+
    '<iframe title="'+esc(name)+'地圖" loading="lazy" width="100%" height="280" '+
    'style="border:0" referrerpolicy="no-referrer-when-downgrade" '+
    'src="https://maps.google.com/maps?q='+mapQuery+'&amp;output=embed"></iframe>'+
    '<p><a href="https://www.google.com/maps/search/?api=1&amp;query='+mapQuery+
    '" target="_blank" rel="noopener noreferrer">在 Google 地圖查看地址</a></p></article>';
  }).join('') : '';
 });
}
