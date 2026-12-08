const fs = require('node:fs');
const path = require('node:path');

const sources = [
  'nexusforum-base.css',
  'tailwind.css',
  'nexus-home.css',
  'nexus-home-experience.css',
  'nexus-header.css',
  'nexus-footer.css',
  'nexusforum-bridge.css',
];

function renderCss() {
  return sources.map(name => fs.readFileSync(path.join(__dirname, name), 'utf8')
    .replace(/\r\n/g, '\n').replace(/[ \t]+$/gm, '').trimEnd()).join('\n\n') + '\n';
}

if (require.main === module) fs.writeFileSync(path.join(__dirname, 'nexusforum.css'), renderCss());
module.exports = { renderCss };
