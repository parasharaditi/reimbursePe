require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const mongoose = require('mongoose');
const User = require('../src/models/User');
const Reimbursement = require('../src/models/Reimbursement');
const AuditLog = require('../src/models/AuditLog');
const { ROLES, CLAIM_TYPES, CLAIM_STATUS } = require('../src/config/constants');
const { getFinancialYear } = require('../src/utils/financialYear');

const FY = getFinancialYear();

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB');

  // Clean existing seed data
  await Promise.all([
    User.deleteMany({}),
    Reimbursement.deleteMany({}),
    AuditLog.deleteMany({}),
  ]);
  console.log('Cleared existing data');

  // ── Users ──────────────────────────────────────────────────────────────────

  const passwordHash = await User.hashPassword('Password@123');

  const finance = await User.create({
    name: 'Priya Sharma',
    email: 'finance@reimburse.pe',
    passwordHash,
    role: ROLES.FINANCE,
    department: 'Finance',
    designation: 'Finance Manager',
  });

  const [manager1, manager2] = await User.create([
    {
      name: 'Arjun Mehta',
      email: 'manager1@reimburse.pe',
      passwordHash,
      role: ROLES.MANAGER,
      department: 'Engineering',
      designation: 'Engineering Manager',
    },
    {
      name: 'Sunita Rao',
      email: 'manager2@reimburse.pe',
      passwordHash,
      role: ROLES.MANAGER,
      department: 'Product',
      designation: 'Product Manager',
    },
  ]);

  const employees = await User.create([
    {
      name: 'Ravi Kumar',
      email: 'emp1@reimburse.pe',
      passwordHash,
      role: ROLES.EMPLOYEE,
      managerId: manager1._id,
      department: 'Engineering',
      designation: 'Software Engineer',
    },
    {
      name: 'Anjali Singh',
      email: 'emp2@reimburse.pe',
      passwordHash,
      role: ROLES.EMPLOYEE,
      managerId: manager1._id,
      department: 'Engineering',
      designation: 'Senior Engineer',
    },
    {
      name: 'Kiran Patel',
      email: 'emp3@reimburse.pe',
      passwordHash,
      role: ROLES.EMPLOYEE,
      managerId: manager2._id,
      department: 'Product',
      designation: 'Product Analyst',
    },
    {
      name: 'Meera Nair',
      email: 'emp4@reimburse.pe',
      passwordHash,
      role: ROLES.EMPLOYEE,
      managerId: manager2._id,
      department: 'Product',
      designation: 'UX Designer',
    },
  ]);

  const [emp1, emp2, emp3, emp4] = employees;

  // ── Claims ─────────────────────────────────────────────────────────────────

  const twoWeeksAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
  const threeWeeksAgo = new Date(Date.now() - 21 * 24 * 60 * 60 * 1000);
  const oneMonthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  // 1. LTA — SUBMITTED (pending manager)
  const claim1 = await Reimbursement.create({
    employeeId: emp1._id,
    type: CLAIM_TYPES.LTA,
    status: CLAIM_STATUS.SUBMITTED,
    amountClaimed: 28000,
    financialYear: FY,
    submittedAt: twoWeeksAgo,
    typeSpecificData: {
      travelFrom: new Date('2025-01-10'),
      travelTo: new Date('2025-01-15'),
      modeOfTravel: 'Air',
      originCity: 'Bengaluru',
      destinationCity: 'Mumbai',
    },
  });

  // 2. SDA — MANAGER_APPROVED (pending finance)
  const claim2 = await Reimbursement.create({
    employeeId: emp2._id,
    type: CLAIM_TYPES.SDA,
    status: CLAIM_STATUS.MANAGER_APPROVED,
    amountClaimed: 15000,
    financialYear: FY,
    submittedAt: threeWeeksAgo,
    typeSpecificData: {
      courseName: 'AWS Solutions Architect',
      trainingProvider: 'A Cloud Guru',
      startDate: new Date('2025-01-01'),
      completionDate: new Date('2025-02-01'),
      category: 'Certification Exam',
    },
    managerAction: {
      actorId: manager1._id,
      decidedAt: twoWeeksAgo,
      reason: '',
    },
  });

  // 3. IA — FINANCE_APPROVED (settled)
  const claim3 = await Reimbursement.create({
    employeeId: emp3._id,
    type: CLAIM_TYPES.IA,
    status: CLAIM_STATUS.FINANCE_APPROVED,
    amountClaimed: 45000,
    amountApproved: 42000,
    financialYear: FY,
    submittedAt: oneMonthAgo,
    typeSpecificData: {
      itemPurchased: 'Dell 27" Monitor',
      category: 'Monitor',
      purchaseDate: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000),
    },
    managerAction: {
      actorId: manager2._id,
      decidedAt: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000),
      reason: '',
    },
    financeAction: {
      actorId: finance._id,
      decidedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
      reason: '',
    },
  });

  // 4. LTA — MANAGER_REJECTED
  const claim4 = await Reimbursement.create({
    employeeId: emp4._id,
    type: CLAIM_TYPES.LTA,
    status: CLAIM_STATUS.MANAGER_REJECTED,
    amountClaimed: 60000,
    financialYear: FY,
    submittedAt: threeWeeksAgo,
    typeSpecificData: {
      travelFrom: new Date('2025-01-05'),
      travelTo: new Date('2025-01-08'),
      modeOfTravel: 'Air',
      originCity: 'Chennai',
      destinationCity: 'Delhi',
    },
    managerAction: {
      actorId: manager2._id,
      decidedAt: twoWeeksAgo,
      reason: 'Travel was not pre-approved and receipts are insufficient for the amount claimed.',
    },
  });

  // 5. SDA — DRAFT
  const claim5 = await Reimbursement.create({
    employeeId: emp1._id,
    type: CLAIM_TYPES.SDA,
    status: CLAIM_STATUS.DRAFT,
    amountClaimed: 8000,
    financialYear: FY,
    typeSpecificData: {
      courseName: 'System Design Fundamentals',
      trainingProvider: 'Educative',
      startDate: new Date('2025-02-01'),
      completionDate: new Date('2025-02-28'),
      category: 'Online Course',
    },
  });

  // 6. IA — FINANCE_REJECTED
  const claim6 = await Reimbursement.create({
    employeeId: emp2._id,
    type: CLAIM_TYPES.IA,
    status: CLAIM_STATUS.FINANCE_REJECTED,
    amountClaimed: 70000,
    financialYear: FY,
    submittedAt: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000),
    typeSpecificData: {
      itemPurchased: 'MacBook Pro 14"',
      category: 'Laptop',
      purchaseDate: new Date(Date.now() - 50 * 24 * 60 * 60 * 1000),
    },
    managerAction: {
      actorId: manager1._id,
      decidedAt: new Date(Date.now() - 35 * 24 * 60 * 60 * 1000),
      reason: '',
    },
    financeAction: {
      actorId: finance._id,
      decidedAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000),
      reason: 'Amount exceeds annual IA limit for this employee after accounting for prior claims.',
    },
  });

  // ── Audit logs ─────────────────────────────────────────────────────────────

  await AuditLog.create([
    { reimbursementId: claim1._id, actorId: emp1._id, actorRole: ROLES.EMPLOYEE, fromStatus: null, toStatus: CLAIM_STATUS.DRAFT },
    { reimbursementId: claim1._id, actorId: emp1._id, actorRole: ROLES.EMPLOYEE, fromStatus: CLAIM_STATUS.DRAFT, toStatus: CLAIM_STATUS.SUBMITTED },

    { reimbursementId: claim2._id, actorId: emp2._id, actorRole: ROLES.EMPLOYEE, fromStatus: null, toStatus: CLAIM_STATUS.DRAFT },
    { reimbursementId: claim2._id, actorId: emp2._id, actorRole: ROLES.EMPLOYEE, fromStatus: CLAIM_STATUS.DRAFT, toStatus: CLAIM_STATUS.SUBMITTED },
    { reimbursementId: claim2._id, actorId: manager1._id, actorRole: ROLES.MANAGER, fromStatus: CLAIM_STATUS.SUBMITTED, toStatus: CLAIM_STATUS.MANAGER_APPROVED },

    { reimbursementId: claim3._id, actorId: emp3._id, actorRole: ROLES.EMPLOYEE, fromStatus: null, toStatus: CLAIM_STATUS.DRAFT },
    { reimbursementId: claim3._id, actorId: emp3._id, actorRole: ROLES.EMPLOYEE, fromStatus: CLAIM_STATUS.DRAFT, toStatus: CLAIM_STATUS.SUBMITTED },
    { reimbursementId: claim3._id, actorId: manager2._id, actorRole: ROLES.MANAGER, fromStatus: CLAIM_STATUS.SUBMITTED, toStatus: CLAIM_STATUS.MANAGER_APPROVED },
    { reimbursementId: claim3._id, actorId: finance._id, actorRole: ROLES.FINANCE, fromStatus: CLAIM_STATUS.MANAGER_APPROVED, toStatus: CLAIM_STATUS.FINANCE_APPROVED },

    { reimbursementId: claim4._id, actorId: emp4._id, actorRole: ROLES.EMPLOYEE, fromStatus: null, toStatus: CLAIM_STATUS.DRAFT },
    { reimbursementId: claim4._id, actorId: emp4._id, actorRole: ROLES.EMPLOYEE, fromStatus: CLAIM_STATUS.DRAFT, toStatus: CLAIM_STATUS.SUBMITTED },
    { reimbursementId: claim4._id, actorId: manager2._id, actorRole: ROLES.MANAGER, fromStatus: CLAIM_STATUS.SUBMITTED, toStatus: CLAIM_STATUS.MANAGER_REJECTED, reason: claim4.managerAction.reason },

    { reimbursementId: claim5._id, actorId: emp1._id, actorRole: ROLES.EMPLOYEE, fromStatus: null, toStatus: CLAIM_STATUS.DRAFT },

    { reimbursementId: claim6._id, actorId: emp2._id, actorRole: ROLES.EMPLOYEE, fromStatus: null, toStatus: CLAIM_STATUS.DRAFT },
    { reimbursementId: claim6._id, actorId: emp2._id, actorRole: ROLES.EMPLOYEE, fromStatus: CLAIM_STATUS.DRAFT, toStatus: CLAIM_STATUS.SUBMITTED },
    { reimbursementId: claim6._id, actorId: manager1._id, actorRole: ROLES.MANAGER, fromStatus: CLAIM_STATUS.SUBMITTED, toStatus: CLAIM_STATUS.MANAGER_APPROVED },
    { reimbursementId: claim6._id, actorId: finance._id, actorRole: ROLES.FINANCE, fromStatus: CLAIM_STATUS.MANAGER_APPROVED, toStatus: CLAIM_STATUS.FINANCE_REJECTED, reason: claim6.financeAction.reason },
  ]);

  console.log('\n✅ Seed complete!\n');
  console.log('Credentials (all passwords: Password@123)');
  console.log('─────────────────────────────────────────');
  console.log(`Finance : finance@reimburse.pe`);
  console.log(`Manager1: manager1@reimburse.pe`);
  console.log(`Manager2: manager2@reimburse.pe`);
  console.log(`Emp1    : emp1@reimburse.pe`);
  console.log(`Emp2    : emp2@reimburse.pe`);
  console.log(`Emp3    : emp3@reimburse.pe`);
  console.log(`Emp4    : emp4@reimburse.pe`);

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
