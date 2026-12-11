import('./main.js?v=true-false-v1').catch(error => {
  console.error('Admin workspace failed to load.', error);
  const content = document.querySelector('#adminDashboard .content');
  if (!content) return;
  const note = document.createElement('p');
  note.className = 'startup-error';
  note.setAttribute('role', 'alert');
  note.textContent = 'Some workspace tools could not load. Reload this page before making changes.';
  content.prepend(note);
});
