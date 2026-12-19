const appLink = document.querySelector('#app-link');
const copy = document.querySelector('#copy');
const statusLine = document.querySelector('#copy-status');

// With scripting disabled, the read-only link is still available to select.
copy.hidden = false;
appLink.addEventListener('click', () => appLink.select());

copy.addEventListener('click', async () => {
  statusLine.textContent = '';
  let copied = false;
  try {
    await navigator.clipboard.writeText(appLink.value);
    copied = true;
  } catch {
    // Older browsers require a selection before the synchronous copy command.
    appLink.focus({ preventScroll: true });
    appLink.select();
    try {
      copied = document.execCommand('copy') === true;
    } catch {
      // Leave the link selected for manual copying.
    }
    if (copied) copy.focus({ preventScroll: true });
  }
  if (!copied) appLink.select();
  statusLine.textContent = copied ? 'App link copied.' : 'Copy the selected link manually using your device’s Copy command.';
  statusLine.scrollIntoView({ block: 'nearest' });
});
