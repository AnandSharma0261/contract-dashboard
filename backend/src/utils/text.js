// escape user text before putting it in a regex
const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// strip html tags and trim, we only store plain text
const cleanText = (str) =>
  typeof str === 'string' ? str.replace(/<[^>]*>/g, '').replaceAll('\u0000', '').trim() : str;

module.exports = { escapeRegex, cleanText };
