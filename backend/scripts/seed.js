// fills the db with demo users and contracts
// usage: npm run seed  (add --fresh to wipe old data first)
const mongoose = require('mongoose');
const { connectDB } = require('../src/config/db');
const { User } = require('../src/models/user.model');
const Contract = require('../src/models/contract.model');
const ContractVersion = require('../src/models/contractVersion.model');
const { AuditLog } = require('../src/models/auditLog.model');
const contractService = require('../src/services/contract.service');

const fresh = process.argv.includes('--fresh');

const USERS = [
  { name: 'Admin', email: 'admin@example.com', password: 'Admin@123', role: 'admin' },
  { name: 'Riya Sharma', email: 'riya@example.com', password: 'User@1234', role: 'user' },
  { name: 'Karan Mehta', email: 'karan@example.com', password: 'User@1234', role: 'user' },
];

const COMPANIES = ['Acme Corp', 'Globex Ltd', 'Initech', 'Umbrella Pvt Ltd', 'Stark Industries', 'Wayne Enterprises', 'Hooli', 'Tata Consultancy', 'Infosys', 'Zomato'];
const TYPES = ['Master Services Agreement', 'Non-Disclosure Agreement', 'Software License', 'Vendor Agreement', 'Employment Contract', 'Lease Agreement', 'Consulting Agreement', 'Data Processing Agreement'];

const day = 24 * 60 * 60 * 1000;
const pick = (arr, i) => arr[i % arr.length];

async function main() {
  await connectDB();

  if (fresh) {
    await Promise.all([User.deleteMany({}), Contract.deleteMany({}), ContractVersion.deleteMany({}), AuditLog.deleteMany({})]);
    console.log('Old data removed');
  }

  const users = [];
  for (const u of USERS) {
    let user = await User.findOne({ email: u.email });
    if (!user) user = await User.create(u);
    users.push(user);
  }

  if ((await Contract.countDocuments()) > 0) {
    console.log('Contracts already exist, skipping (use --fresh to reset)');
    return;
  }

  for (let i = 0; i < 36; i += 1) {
    const owner = users[i % users.length];
    const a = pick(COMPANIES, i);
    const b = pick(COMPANIES, i + 3);
    const start = new Date(Date.now() + ((i % 9) - 6) * 30 * day);
    const end = new Date(start.getTime() + (90 + (i % 5) * 90) * day);

    const parties = [
      { name: a, email: `legal@${a.split(' ')[0].toLowerCase()}.com`, role: 'Client' },
      { name: b, email: `contracts@${b.split(' ')[0].toLowerCase()}.com`, role: 'Vendor' },
    ];
    // put a seeded user in some contracts as a party so they can see them
    if (i % 4 === 0) parties.push({ name: users[1].name, email: users[1].email, role: 'Witness' });

    const c = await contractService.create(owner, {
      title: `${pick(TYPES, i)} - ${a}`,
      description: `This ${pick(TYPES, i).toLowerCase()} is between ${a} and ${b}.\n\nIt covers scope of work, payment terms, confidentiality and termination.`,
      parties,
      startDate: start,
      endDate: end,
      status: i % 3 === 0 ? 'Draft' : 'Active',
    });

    // add a little history to some of them
    if (i % 2 === 0) {
      const updated = await contractService.update(owner, c.id, {
        version: c.version,
        description: `${c.description}\n\nPayment within 30 days of invoice.`,
        note: 'Added payment terms',
      });
      if (updated.status === 'Active' && i % 4 === 0) {
        await contractService.changeStatus(owner, c.id, { status: 'Executed', version: updated.version, note: 'Signed by both parties' });
      }
    }
  }

  const expired = await contractService.expireOverdue();
  console.log(`Seeded ${USERS.length} users and 36 contracts (${expired} auto expired)`);
  console.log('Logins:');
  USERS.forEach((u) => console.log(`  ${u.role.padEnd(5)}  ${u.email} / ${u.password}`));
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());

