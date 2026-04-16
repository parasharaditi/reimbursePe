const formatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export const formatCurrency = (amount) => {
  if (amount == null || isNaN(amount)) return '—';
  return formatter.format(amount);
};
