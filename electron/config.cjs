const fs = require('fs');
const path = require('path');
const { app } = require('electron');

let settingsFile = null;

function init() {
  settingsFile = path.join(app.getPath('userData'), 'settings.json');
}

function load() {
  if (!settingsFile) init();
  try {
    const raw = fs.readFileSync(settingsFile, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function save(settings) {
  if (!settingsFile) init();
  try {
    fs.mkdirSync(path.dirname(settingsFile), { recursive: true });
    const tmp = `${settingsFile}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(settings, null, 2), 'utf8');
    fs.renameSync(tmp, settingsFile);
    return true;
  } catch {
    return false;
  }
}

module.exports = { init, load, save, get file() { return settingsFile; } };
