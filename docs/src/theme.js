'use strict';

// Writes the deck's theme name and colours into ppt/theme/theme1.xml.
//
// pptxgenjs sets the theme fonts but always writes Office's default colour scheme, so scheme
// colours (pres.SchemeColor) would show as Office blue and orange. This rewrites the twelve
// scheme colours after pres.writeFile(). The deck has no charts, so nothing else needs fixing.

const fs = require('node:fs');
const JSZip = require('jszip');

const SCHEME_KEYS = ['dk1', 'lt1', 'dk2', 'lt2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink'];
const THEME_PART = 'ppt/theme/theme1.xml';

/**
 * @param {string} file   The .pptx to rewrite in place.
 * @param {{name: string, colors: Record<string, string>}} theme  Colours as six hex digits, no "#".
 */
async function applyTheme(file, theme) {
  for (const key of SCHEME_KEYS) {
    if (!/^[0-9A-Fa-f]{6}$/.test(theme.colors?.[key] ?? '')) throw new Error(`Theme colour ${key} must be six hex digits`);
  }
  const zip = await JSZip.loadAsync(fs.readFileSync(file));
  let xml = await zip.file(THEME_PART)?.async('string');
  if (!xml) throw new Error(`${THEME_PART} not found in ${file}`);

  const name = escapeXml(theme.name);
  xml = xml.replace(/(<a:theme\b[^>]*\bname=")[^"]*"/, `$1${name}"`);
  xml = xml.replace(/(<a:clrScheme\b[^>]*\bname=")[^"]*"/, `$1${name}"`);
  for (const key of SCHEME_KEYS) {
    const element = new RegExp(`<a:${key}>[\\s\\S]*?</a:${key}>`);
    if (!element.test(xml)) throw new Error(`Scheme colour ${key} not found in ${THEME_PART}`);
    xml = xml.replace(element, `<a:${key}><a:srgbClr val="${theme.colors[key].toUpperCase()}"/></a:${key}>`);
  }

  zip.file(THEME_PART, xml);

  // Copy files only. Folder entries in a .pptx can stop it opening through cloud services.
  const out = new JSZip();
  for (const entry of Object.values(zip.files)) {
    if (!entry.dir) out.file(entry.name, await entry.async('uint8array'), { createFolders: false });
  }
  fs.writeFileSync(file, await out.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
}

function escapeXml(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

module.exports = { applyTheme };
