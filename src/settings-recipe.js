export function mountSettingsRecipe({page, fields, collect, apply, validate}) {
  const controls = document.querySelector('#studio .controls');
  if (!controls) return null;
  const fieldset = document.createElement('fieldset');
  fieldset.id = 'settings-recipe';
  fieldset.innerHTML = `<legend>Settings recipe</legend><p class="caption">Save the printer, panel and photo-adjustment settings. Photos and generated files are not included.</p><div class="recipe-actions"><button id="recipe-save" type="button" class="secondary">Save settings</button><button id="recipe-load" type="button" class="secondary">Load settings</button><input id="recipe-file" type="file" accept="application/json,.json" hidden></div><p id="recipe-status" class="caption" role="status"></p>`;
  controls.append(fieldset);
  const status = fieldset.querySelector('#recipe-status');
  const fileInput = fieldset.querySelector('#recipe-file');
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
  fieldset.querySelector('#recipe-load').onclick = () => fileInput.click();
  fileInput.onchange = async () => {
    const file = fileInput.files[0];
    if (!file) return;
    try {
      if (file.size > 64 * 1024) throw Error('Recipe files must be 64 KiB or smaller.');
      let data;
      try {
        data = JSON.parse(await file.text());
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
          if (typeof value !== 'string' || !/^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value)) throw Error(`The ${id} setting must be a number.`);
        } else if (typeof value !== 'string') {
          throw Error(`The ${id} setting is invalid.`);
        }
        settings[id] = value;
        known += 1;
      }
      if (!known) throw Error(`This recipe has no ${page} settings.`);
      if (validate) validate(settings);
      status.textContent = apply(settings);
    } catch (error) {
      status.textContent = `Could not load recipe: ${error.message}`;
    } finally {
      fileInput.value = '';
    }
  };
  return fieldset;
}
