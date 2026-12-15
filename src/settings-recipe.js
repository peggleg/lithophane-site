const encodeRecipe = text => {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const decodeRecipe = value => {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(normalized + '='.repeat((4 - normalized.length % 4) % 4));
  return new TextDecoder().decode(Uint8Array.from(binary, character => character.charCodeAt(0)));
};

export function mountSettingsRecipe({page, fields, collect, apply, validate}) {
  const controls = document.querySelector('#studio .controls');
  if (!controls) return null;
  const fieldset = document.createElement('fieldset');
  fieldset.id = 'settings-recipe';
  fieldset.innerHTML = `<legend>Settings recipe</legend><p class="caption">Save the printer, panel and photo-adjustment settings. Photos and generated files are not included.</p><div class="recipe-actions"><button id="recipe-save" type="button" class="secondary">Save settings</button><button id="recipe-share" type="button" class="secondary">Copy link</button><button id="recipe-load" type="button" class="secondary">Load settings</button><input id="recipe-file" type="file" accept="application/json,.json" hidden></div><p id="recipe-status" class="caption" role="status"></p>`;
  controls.append(fieldset);
  const status = fieldset.querySelector('#recipe-status');
  const fileInput = fieldset.querySelector('#recipe-file');
  const applyText = (text, fromLink = false) => {
    const prefix = fromLink ? 'Could not load shared recipe' : 'Could not load recipe';
    try {
      if (new TextEncoder().encode(text).length > 64 * 1024) throw Error('Recipe data must be 64 KiB or smaller.');
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        throw Error('Invalid JSON.');
      }
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('Recipe must be a JSON object.');
      if (data.format !== 'design-studio-recipe') throw Error('This is not a Design Studio recipe.');
      if (data.version !== 1) throw Error(`Unsupported recipe version: ${data.version}.`);
      if (data.page !== page) throw Error(`This recipe is for ${data.page || 'another page'}, not ${page}.`);
      if (!data.settings || typeof data.settings !== 'object' || Array.isArray(data.settings)) throw Error('Recipe settings are missing.');
      const settings = {};
      let known = 0;
      for (const [id, value] of Object.entries(data.settings)) {
        if (!fields.includes(id)) continue;
        const element = document.getElementById(id);
        if (!element) continue;
        if (element.tagName === 'SELECT') {
          if (typeof value !== 'string' || ![...element.options].some(option => !option.disabled && option.value === value)) throw Error(`The ${id} setting is invalid.`);
        } else if (element.type === 'checkbox') {
          if (typeof value !== 'boolean') throw Error(`The ${id} setting must be true or false.`);
        } else if (element.type === 'number' || element.type === 'range') {
          if (typeof value !== 'string' || !/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value)) throw Error(`The ${id} setting must be a number.`);
        } else if (typeof value !== 'string') {
          throw Error(`The ${id} setting is invalid.`);
        }
        settings[id] = value;
        known += 1;
      }
      if (!known) throw Error(`This recipe has no ${page} settings.`);
      if (validate) validate(settings);
      const message = apply(settings);
      status.textContent = fromLink ? message.replace(/^Settings loaded\./, 'Settings loaded from link.') : message;
    } catch (error) {
      status.textContent = `${prefix}: ${error.message}`;
    }
  };
  fieldset.querySelector('#recipe-save').onclick = () => {
    try {
      const settings = collect();
      if (validate) validate(settings);
      const recipe = {format: 'design-studio-recipe', version: 1, page, createdAt: new Date().toISOString(), settings};
      const blob = new Blob([JSON.stringify(recipe, null, 2)], {type: 'application/json'});
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${page}-settings-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      status.textContent = `Saved ${page} settings. Photos and generated files are not included.`;
    } catch (error) {
      status.textContent = `Cannot save recipe: ${error.message}`;
    }
  };
  fieldset.querySelector('#recipe-share').onclick = async () => {
    try {
      const settings = collect();
      if (validate) validate(settings);
      const recipe = {format: 'design-studio-recipe', version: 1, page, createdAt: new Date().toISOString(), settings};
      const url = `${location.origin}${location.pathname}${location.search}#recipe=${encodeRecipe(JSON.stringify(recipe))}`;
      history.replaceState(null, '', url);
      try {
        await navigator.clipboard.writeText(url);
        status.textContent = 'Link copied. Photos and generated files are not included.';
      } catch {
        status.textContent = 'Link is in the address bar. Copy it to share.';
      }
    } catch (error) {
      status.textContent = `Cannot create link: ${error.message}`;
    }
  };
  fieldset.querySelector('#recipe-load').onclick = () => fileInput.click();
  fileInput.onchange = async () => {
    const file = fileInput.files[0];
    if (!file) return;
    if (file.size > 64 * 1024) {
      status.textContent = 'Could not load recipe: Recipe data must be 64 KiB or smaller.';
      fileInput.value = '';
      return;
    }
    try {
      await applyText(await file.text());
    } catch (error) {
      status.textContent = `Could not load recipe: ${error.message}`;
    } finally {
      fileInput.value = '';
    }
  };
  const applyHash = () => {
    if (location.hash === '#recipe') {
      status.textContent = 'Could not load shared recipe: invalid link.';
      return;
    }
    const match = location.hash.match(/^#recipe=(.*)$/);
    if (!match) return;
    if (!match[1]) {
      status.textContent = 'Could not load shared recipe: invalid link.';
      return;
    }
    try {
      applyText(decodeRecipe(match[1]), true);
    } catch {
      status.textContent = 'Could not load shared recipe: invalid link.';
    }
  };
  if (location.hash.startsWith('#recipe')) applyHash();
  window.addEventListener('hashchange', () => {
    if (location.hash.startsWith('#recipe')) applyHash();
  });
  document.getElementById('reset')?.addEventListener('click', event => {
    if (event.isTrusted && location.hash.startsWith('#recipe')) {
      history.replaceState(null, '', location.pathname + location.search);
      status.textContent = '';
    }
  });
  return fieldset;
}
