export function mountSettingsRecipe({page, fields, collect}) {
  const controls = document.querySelector('#studio .controls');
  if (!controls) return null;
  const fieldset = document.createElement('fieldset');
  fieldset.id = 'settings-recipe';
  fieldset.innerHTML = `<legend>Settings recipe</legend><p class="caption">Save the printer, panel and photo-adjustment settings. Photos and generated files are not included.</p><div class="recipe-actions"><button id="recipe-save" type="button" class="secondary">Save settings</button><button id="recipe-load" type="button" class="secondary">Load settings</button><input id="recipe-file" type="file" accept="application/json,.json" hidden></div><p id="recipe-status" class="caption" role="status"></p>`;
  controls.append(fieldset);
  const status = fieldset.querySelector('#recipe-status');
  fieldset.querySelector('#recipe-save').onclick = () => {
    const recipe = {format: 'design-studio-recipe', version: 1, page, createdAt: new Date().toISOString(), settings: collect()};
    const blob = new Blob([JSON.stringify(recipe, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${page}-settings-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = `Saved ${page} settings. Photos and generated files are not included.`;
  };
  return fieldset;
}
