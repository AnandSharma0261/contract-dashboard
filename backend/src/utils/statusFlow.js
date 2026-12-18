const STATUS = Object.freeze({
  DRAFT: 'Draft',
  ACTIVE: 'Active',
  EXECUTED: 'Executed',
  EXPIRED: 'Expired',
});

const STATUSES = Object.values(STATUS);

// which status can go to which
const TRANSITIONS = {
  [STATUS.DRAFT]: [STATUS.ACTIVE],
  [STATUS.ACTIVE]: [STATUS.EXECUTED, STATUS.EXPIRED, STATUS.DRAFT],
  [STATUS.EXECUTED]: [STATUS.EXPIRED],
  [STATUS.EXPIRED]: [],
};

// content can only be changed while the contract is not signed yet
const EDITABLE_STATUSES = [STATUS.DRAFT, STATUS.ACTIVE];

const canTransition = (from, to) => from === to || (TRANSITIONS[from] || []).includes(to);
const isEditable = (status) => EDITABLE_STATUSES.includes(status);

// statuses allowed when a contract is first created
const CREATE_STATUSES = [STATUS.DRAFT, STATUS.ACTIVE];

module.exports = { STATUS, STATUSES, TRANSITIONS, EDITABLE_STATUSES, CREATE_STATUSES, canTransition, isEditable };
