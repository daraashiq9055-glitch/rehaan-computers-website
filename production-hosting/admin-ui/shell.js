function setupShell(){
  const find = document.createElement('dialog');
  find.className = 'workspace-finder';
  find.setAttribute('aria-labelledby', 'finderTitle');
  find.innerHTML = `<form method="dialog"><div class="finder-heading"><div><span>YOUR WORKSPACE, WITHIN REACH</span><h2 id="finderTitle">What would you like to open?</h2></div><button aria-label="Close quick search">×</button></div></form><label class="finder-label" for="finderQuery">Find a student or dashboard section</label><input id="finderQuery" type="search" autocomplete="off" placeholder="Try a student name, Fees or Mark Cards…"><div class="finder-results" id="finderResults"></div><p>Search your register by name, phone or admission number. <kbd>Esc</kbd> to close.</p>`;
  document.body.append(find);
  const search = find.querySelector('#finderQuery');
  const results = find.querySelector('#finderResults');
  const sections = [...document.querySelectorAll('.nav [data-section]')];
  function studentSearch() {
    const value = search.value.trim();
    find.close();
    document.querySelector('[data-section=students]').click();
    // All records includes pending applications as well as enrolled students.
    document.querySelector('[data-tab=all]').click();
    const input = document.querySelector('#adminSearch');
    input.value = value;
    input.dispatchEvent(new Event('input', {bubbles: true}));
    input.scrollIntoView({block: 'center'});input.focus();
  }
  function renderResults() {
    results.replaceChildren();
    const query = search.value.trim().toLowerCase();
    if (query) {
      const student = document.createElement('button');student.type = 'button';
      const strong = document.createElement('strong');strong.textContent = 'Search student register';
      const hint = document.createElement('small');hint.textContent = 'Find “' + search.value.trim() + '” across all records →';
      student.append(strong, hint);student.onclick = studentSearch;results.append(student);
    }
    sections.filter(button => !query || button.textContent.toLowerCase().includes(query)).forEach(section => {
      const button = document.createElement('button');button.type = 'button';
      button.textContent = section.textContent.trim();
      button.addEventListener('click', () => {find.close();section.click();});results.append(button);
    });
  }
  function openFind() {
    if (document.querySelector('#adminDashboard').style.display === 'none' || document.querySelector('dialog[open], .admin-modal:not([hidden]), .admin-lightbox:not([hidden])')) return;
    search.value = '';renderResults();find.showModal();search.focus();
  }
  document.querySelector('#workspaceFind').addEventListener('click', openFind);
  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {event.preventDefault();openFind();}
  });
  search.addEventListener('input', renderResults);
  search.addEventListener('keydown', event => {
    if (event.key === 'Enter' && search.value.trim()) {event.preventDefault();studentSearch();}
    if (event.key === 'ArrowDown') {event.preventDefault();results.querySelector('button')?.focus();}
  });
  find.addEventListener('click', event => {
    if (event.target === find) {
      const rect = find.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) find.close();
    }
  });
  const controls = document.createElement('div');controls.className = 'register-layout';controls.setAttribute('role', 'group');controls.setAttribute('aria-label', 'Student register layout');
  const label = document.createElement('span');label.textContent = 'REGISTER VIEW';controls.append(label);
  for (const [id, text] of [['list', 'List'], ['cards', 'Cards']]) {
    const button = document.createElement('button');button.type = 'button';button.textContent = text;button.dataset.registerLayout = id;button.setAttribute('aria-pressed', String(id === 'list'));
    button.onclick = () => {
      document.querySelector('#applicationsList').classList.toggle('register-cards', id === 'cards');
      controls.querySelectorAll('button').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    };controls.append(button);
  }
  document.querySelector('.applications-title').append(controls);
  // Keep existing navigation controls and handlers; organise their DOM order.
  const nav=document.querySelector('.nav');
  const navGroups=[['DAILY WORK',['[data-section=overview]','[data-operations=today]','[data-section=students]','[data-section=admissions]','[data-section=attendance]','[data-section=fees]','[data-section=statements]','[data-section=marks]']],['INSTITUTE & RECORDS',['[data-records-centre]','[data-operations=accounts]','[data-section=courses]','[data-section=batches]','[data-workbench=journeys]','[data-section=reports]','[data-workbench=history]']],['WORKSPACE',['[data-workbench=preferences]','[data-growth=prospects]','[data-growth=league]','[data-section=settings]']]];
  const captions=navGroups.map(([title])=>{const el=document.createElement('span');el.className='nav-caption studio-nav-caption';el.textContent=title;return el;});
  const navObserver=new MutationObserver(arrangeNav);
  function arrangeNav(){
    navObserver.disconnect();nav.querySelectorAll('.nav-caption').forEach(el=>el.remove());
    navGroups.forEach(([,selectors],index)=>{nav.append(captions[index]);selectors.forEach(selector=>{const button=nav.querySelector(selector);if(button)nav.append(button);});});
    navObserver.observe(nav,{childList:true});
  }
  arrangeNav();
  const preferenceKey='rehaan-admin-display-v1';
  let display={clock24:false,reduceMotion:false};
  try{const saved=JSON.parse(localStorage.getItem(preferenceKey)||'{}');display={clock24:saved.clock24===true,reduceMotion:saved.reduceMotion===true};}catch{}
  const clock=document.createElement('span');clock.className='workspace-clock';clock.innerHTML='<time id="workspaceTime"></time><small>INDIA · IST</small>';
  document.querySelector('.workspace-profile').prepend(clock);
  function updateClock(){const now=new Date();const time=clock.querySelector('time');time.dateTime=now.toISOString();time.textContent=new Intl.DateTimeFormat('en-IN',{hour:'2-digit',minute:'2-digit',hour12:!display.clock24,timeZone:'Asia/Kolkata'}).format(now);const date=document.querySelector('#workspaceDate');if(date)date.textContent=new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'}).format(now);}
  function applyDisplay(){document.querySelector('#adminDashboard').classList.toggle('studio-reduced-motion',display.reduceMotion);updateClock();}
  const startClock=()=>setInterval(()=>{if(!document.hidden)updateClock();},15000);
  window.addEventListener('admin-display-changed',event=>{if(typeof event.detail?.clock24==='boolean'&&typeof event.detail?.reduceMotion==='boolean'){display={clock24:event.detail.clock24,reduceMotion:event.detail.reduceMotion};applyDisplay();}});
  applyDisplay();let clockTimer=startClock();
  window.addEventListener('pagehide',()=>clearInterval(clockTimer));
  window.addEventListener('pageshow',event=>{if(event.persisted){clearInterval(clockTimer);updateClock();clockTimer=startClock();}});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateClock();});
  const settingsHost=document.querySelector('#workspaceView');
  function addSettings(){
    if(!settingsHost.querySelector('#settingsRefresh')||settingsHost.querySelector('.settings-live')||settingsHost.querySelector('#studioSettings'))return;
    const panel=document.createElement('section');panel.id='studioSettings';panel.className='workspace-card studio-settings';
    panel.innerHTML='<div class="workspace-card-heading"><div><span class="workspace-eyebrow">MAKE IT YOURS</span><h2>Display & useful tools</h2></div></div><p>Display choices apply to this browser. Student and fee records are not affected.</p><div class="studio-settings-grid"><label><span><strong>24-hour clock</strong><small>Show India time as 14:30 instead of 02:30 pm.</small></span><input id="studioClock24" type="checkbox"></label><label><span><strong>Reduced motion</strong><small>Keep navigation and cards still for a calmer workspace.</small></span><input id="studioMotion" type="checkbox"></label></div><div class="studio-settings-actions"><button type="button" id="studioBackup">Backups & exports →</button><button type="button" id="studioPersonalise">Shortcuts & workspace preferences →</button><button type="button" id="studioResetDisplay">Reset display choices</button></div><p id="studioSettingsStatus" role="status"></p>';
    settingsHost.append(panel);const clockToggle=panel.querySelector('#studioClock24'),motionToggle=panel.querySelector('#studioMotion');clockToggle.checked=display.clock24;motionToggle.checked=display.reduceMotion;
    function persist(){applyDisplay();try{localStorage.setItem(preferenceKey,JSON.stringify(display));panel.querySelector('#studioSettingsStatus').textContent='Display choices saved in this browser.';}catch{panel.querySelector('#studioSettingsStatus').textContent='Applied for this page. Browser storage is unavailable.';}}
    clockToggle.onchange=()=>{display.clock24=clockToggle.checked;persist();};motionToggle.onchange=()=>{display.reduceMotion=motionToggle.checked;persist();};
    panel.querySelector('#studioBackup').onclick=()=>document.querySelector('.nav [data-section=reports]')?.click();
    panel.querySelector('#studioPersonalise').onclick=()=>document.querySelector('.nav [data-workbench=preferences]')?.click();
    panel.querySelector('#studioResetDisplay').onclick=()=>{display={clock24:false,reduceMotion:false};clockToggle.checked=false;motionToggle.checked=false;persist();};
  }
  new MutationObserver(addSettings).observe(settingsHost,{childList:true});addSettings();
}
setupShell();
document.querySelector('#workspaceDate').textContent=new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Kolkata'}).format(new Date());
