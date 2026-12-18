const contractRepo = require('../repositories/contract.repository');
const contractService = require('./contract.service');

const fmtDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

// wrap in quotes and stop excel formula injection
function csvCell(val) {
  let s = val === undefined || val === null ? '' : String(val);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

const CSV_HEADERS = ['Title', 'Status', 'Parties', 'Start Date', 'End Date', 'Owner', 'Version', 'Created At', 'Updated At'];

async function streamCsv(user, query, res) {
  const filter = contractService.buildListFilter(user, query);
  const sort = contractService.buildSort(query);

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="contracts-${fmtDate(new Date())}.csv"`);
  res.write('\uFEFF' + CSV_HEADERS.map(csvCell).join(',') + '\n');

  for await (const c of contractRepo.cursor(filter, sort)) {
    const row = [
      c.title,
      c.status,
      (c.parties || []).map((p) => p.name).join('; '),
      fmtDate(c.startDate),
      fmtDate(c.endDate),
      c.owner?.name || '',
      c.version,
      c.createdAt?.toISOString(),
      c.updatedAt?.toISOString(),
    ];
    res.write(row.map(csvCell).join(',') + '\n');
  }
  res.end();
}

async function streamPdf(user, id, res) {
  const c = await contractService.loadForUser(id, user, { includeDeleted: true });

  const safeName = c.title.replace(/[^a-z0-9]+/gi, '-').slice(0, 50) || 'contract';
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${safeName}.pdf"`);

  // loaded here so the rest of the app doesn't pay for it
  const PDFDocument = require('pdfkit');
  const doc = new PDFDocument({ margin: 50, size: 'A4' });
  doc.pipe(res);

  doc.fontSize(20).text(c.title, { underline: false });
  doc.moveDown(0.3).fontSize(10).fillColor('#666').text(`Status: ${c.status}   |   Version ${c.version}`);
  doc.fillColor('#000').moveDown();

  const row = (label, value) => {
    doc.fontSize(11).font('Helvetica-Bold').text(`${label}: `, { continued: true }).font('Helvetica').text(value || '-');
  };
  row('Start date', fmtDate(c.startDate));
  row('End date', fmtDate(c.endDate));
  row('Owner', c.owner?.name);
  row('Last updated', c.updatedAt?.toUTCString());

  doc.moveDown().fontSize(14).font('Helvetica-Bold').text('Parties');
  doc.font('Helvetica').fontSize(11);
  for (const p of c.parties) {
    doc.text(`• ${p.name}${p.role ? ` (${p.role})` : ''}${p.email ? ` - ${p.email}` : ''}`);
  }

  doc.moveDown().fontSize(14).font('Helvetica-Bold').text('Description');
  doc.font('Helvetica').fontSize(11).text(c.description || 'No description');

  doc.end();
}

module.exports = { streamCsv, streamPdf, csvCell };
