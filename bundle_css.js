const fs = require('fs');
const path = require('path');

const baseDir = 'D:/AYAN/HRMS';
const cssFiles = [
  'css/variables.css',
  'css/global.css',
  'css/layout.css',
  'css/components.css',
  'css/tables.css',
  'css/forms.css',
  'css/modals.css',
  'css/dashboard.css',
  'css/responsive.css',
  'css/animations.css'
];

let bundleContent = '/* Diallo HRMS Consolidated Enterprise CSS Bundle */\n';
for (const file of cssFiles) {
  const filePath = path.join(baseDir, file);
  if (fs.existsSync(filePath)) {
    bundleContent += `\n/* --- START: ${file} --- */\n` + fs.readFileSync(filePath, 'utf8') + `\n/* --- END: ${file} --- */\n`;
  } else {
    console.warn('Missing file:', file);
  }
}

const outputPath = path.join(baseDir, 'css/bundle.css');
fs.writeFileSync(outputPath, bundleContent, 'utf8');
console.log('Successfully bundled CSS to', outputPath, 'Total bytes:', bundleContent.length);
