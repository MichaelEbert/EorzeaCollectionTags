async function saveOptions(e) {
  e.preventDefault();
  await browser.storage.sync.set({
    apiKey: document.querySelector("#apikey").value
  });
}

async function restoreOptions() {

  res = await browser.storage.sync.get('apiKey');
  document.querySelector("#apikey").value = res.apiKey || '';
}

document.addEventListener('DOMContentLoaded', restoreOptions);
document.querySelector("form").addEventListener("submit", saveOptions);