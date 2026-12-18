export const state = {
  user: undefined,
  overview: null,
  books: [],
  loans: [],
  stats: null,
  ddc: null,
  activeRoute: '',
  authMode: 'login',
  catalog: { q: '', ddc: '', division: '', special: '', available: false, sort: 'ddc' },
  loanTab: 'active',
  adminLoanTab: 'all',
  adminLoanQ: '',
  adminBookQ: '',
};

export function resetData() {
  state.books = [];
  state.loans = [];
  state.stats = null;
  state.activeRoute = '';
  state.authMode = 'login';
  state.catalog = { q: '', ddc: '', division: '', special: '', available: false, sort: 'ddc' };
  state.loanTab = 'active';
  state.adminLoanTab = 'all';
  state.adminLoanQ = '';
  state.adminBookQ = '';
}
