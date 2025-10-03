/* script.js
   Small, dependency-free interactions:
   - Manage tributes (localStorage)
   - Export CSV
   - Theme toggle (prefers saved to localStorage)
   - Share page via navigator.share if available
*/

const STORAGE_KEY = 'breast_tribute_entries_v1';
const themeKey = 'breast_tribute_theme';

document.addEventListener('DOMContentLoaded', () => {
  // Elements
  const form = document.getElementById('dedication-form');
  const nameInput = document.getElementById('name');
  const honoreeInput = document.getElementById('honoree');
  const messageInput = document.getElementById('message');
  const feedback = document.getElementById('form-feedback');
  const listEl = document.getElementById('tribute-list');
  const emptyState = document.getElementById('empty-state');
  const template = document.getElementById('tribute-template');
  const exportBtn = document.getElementById('export');
  const clearLocalBtn = document.getElementById('clear-local');
  const sortSelect = document.getElementById('sort');
  const shareBtn = document.getElementById('share-page');
  const themeToggle = document.getElementById('theme-toggle');
  const yearEl = document.getElementById('year');

  yearEl.textContent = new Date().getFullYear();

  // Theme
  const savedTheme = localStorage.getItem(themeKey) || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  applyTheme(savedTheme);
  themeToggle.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
  });

  function applyTheme(mode){
    if(mode === 'dark') {
      document.documentElement.setAttribute('data-theme','dark');
      themeToggle.setAttribute('aria-pressed','true');
    } else {
      document.documentElement.removeAttribute('data-theme');
      themeToggle.setAttribute('aria-pressed','false');
    }
    localStorage.setItem(themeKey, mode);
  }

  // Storage helpers
  function loadEntries(){
    try{
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch(e){
      console.error('Could not load entries', e);
      return [];
    }
  }

  function saveEntries(entries){
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  }

  function addEntry(entry){
    const entries = loadEntries();
    entries.push(entry);
    saveEntries(entries);
  }

  function deleteEntry(id){
    let entries = loadEntries();
    entries = entries.filter(e => e.id !== id);
    saveEntries(entries);
    renderList();
  }

  function clearEntries(){
    localStorage.removeItem(STORAGE_KEY);
    renderList();
  }

  // Rendering
  function renderList(){
    const entries = loadEntries();
    // sorting
    const sort = sortSelect.value || 'newest';
    let sorted = [...entries];
    if(sort === 'newest') sorted.sort((a,b) => b.created - a.created);
    else if(sort === 'oldest') sorted.sort((a,b) => a.created - b.created);
    else if(sort === 'honoree') sorted.sort((a,b) => (a.honoree||'').localeCompare(b.honoree||''));

    listEl.innerHTML = '';
    if(sorted.length === 0){
      emptyState.style.display = 'block';
    } else {
      emptyState.style.display = 'none';
      for(const e of sorted){
        const clone = template.content.cloneNode(true);
        const li = clone.querySelector('li');
        li.dataset.id = e.id;
        clone.querySelector('.name').textContent = e.name || 'Anonymous';
        clone.querySelector('.honoree').textContent = e.honoree ? `— ${e.honoree}` : '';
        clone.querySelector('.message').textContent = e.message;
        const t = new Date(e.created);
        clone.querySelector('.stamp').textContent = t.toLocaleString();
        const delBtn = clone.querySelector('.delete');
        delBtn.addEventListener('click', () => {
          if(confirm('Delete this tribute?')) deleteEntry(e.id);
        });
        listEl.appendChild(clone);
      }
    }
  }

  // Form submit
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const name = nameInput.value.trim();
    const honoree = honoreeInput.value.trim();
    const message = messageInput.value.trim();
    if(!name || !message){
      feedback.textContent = 'Please add your name and a short message.';
      feedback.style.color = '#b42';
      return;
    }
    const entry = {
      id: crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36),
      name,
      honoree,
      message,
      created: Date.now()
    };
    addEntry(entry);
    renderList();
    form.reset();
    feedback.textContent = 'Thank you — your tribute was added.';
    feedback.style.color = '';
    // subtle focus for accessibility
    nameInput.focus();
    setTimeout(()=>feedback.textContent='', 4000);
  });

  // Clear local
  clearLocalBtn.addEventListener('click', () => {
    if(confirm('Remove all local tributes? This affects only your browser storage.')) clearEntries();
  });

  // Export CSV
  exportBtn.addEventListener('click', () => {
    const entries = loadEntries();
    if(entries.length === 0){
      alert('No tributes to export.');
      return;
    }
    const csv = toCSV(entries);
    const blob = new Blob([csv], {type:'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tributes-${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  });

  function toCSV(items){
    const header = ['id','name','honoree','message','created'];
    const rows = items.map(it => [it.id, escapeCSV(it.name), escapeCSV(it.honoree||''), escapeCSV(it.message), new Date(it.created).toISOString()]);
    return [header.join(','), ...rows.map(r => r.join(','))].join('\n');
  }
  function escapeCSV(val){
    // wrap in quotes if needed
    if(val.includes(',') || val.includes('"') || val.includes('\n')){
      return `"${val.replace(/"/g,'""')}"`;
    }
    return val;
  }

  // Sorting change
  sortSelect.addEventListener('change', renderList);

  // Share
  shareBtn.addEventListener('click', (ev) => {
    ev.preventDefault();
    const shareData = {
      title: document.title,
      text: 'Tribute — Breast Cancer Awareness (add a dedication and honor someone special).',
      url: location.href
    };
    if(navigator.share){
      navigator.share(shareData).catch(()=>{/* ignore */});
    } else {
      // fallback: copy URL
      navigator.clipboard?.writeText(location.href).then(()=> alert('Link copied to clipboard.'));
    }
  });

  // Initialize
  renderList();
});
