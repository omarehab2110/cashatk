export type Kind = 'expense' | 'income' | 'budget' | 'goal' | 'contribution';
export interface Entry {
  id: number;
  kind: Kind;
  name: string;
  category: string;
  amount: number;
  day: string;
  recurring: boolean;
  goal: number | null;
}
export const today = () => {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
};
export const currentMonth = () => today().slice(0, 7);
export function shift(m: string, step: number) {
  const d = new Date(m + '-01T00:00:00Z');
  d.setUTCMonth(d.getUTCMonth() + step);
  return d.toISOString().slice(0, 7);
}
export function cents(raw: string) {
  raw = raw
    .trim()
    .replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 15))
    .replace('٫', '.');
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(raw)) return 0;
  const [whole, fraction = ''] = raw.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}
const moneyFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const fractionFormat = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
export const money = (amount: number) =>
  (amount % 100 === 0 ? moneyFormat : fractionFormat).format(amount / 100);
export const sum = (rows: Entry[]) => rows.reduce((s, e) => s + e.amount, 0);
export const colors = [
  '#233932',
  '#de663f',
  '#9baa83',
  '#d8b073',
  '#76929c',
  '#6aa6ea',
  '#d8bc57',
  '#9caeb2',
];
export function monthly(all: Entry[], m: string) {
  const rows = all.filter((e) => e.day.startsWith(m));
  const transactions = rows.filter((e) => e.kind === 'income' || e.kind === 'expense');
  const income = sum(rows.filter((e) => e.kind === 'income'));
  const expenses = rows.filter((e) => e.kind === 'expense');
  const spent = sum(expenses);
  const budgets = rows.filter((e) => e.kind === 'budget');
  const names = new Set([...budgets, ...expenses].map((e) => e.category.toLowerCase()));
  const categories = [...names]
    .map((key) => {
      const match = (e: Entry) => e.category.toLowerCase() === key;
      const budget = budgets.find(match);
      const amount = sum(expenses.filter(match));
      const limit = budget?.amount ?? 0;
      return {
        name: (budget ?? expenses.find(match)!).category,
        budget,
        amount,
        limit,
        left: limit - amount,
        percent: limit ? (amount / limit) * 100 : 0,
      };
    })
    .sort((a, b) => b.amount - a.amount)
    .map((c, i) => ({ ...c, color: colors[i % colors.length] }));
  const goals = all
    .filter((e) => e.kind === 'goal' && e.day.slice(0, 7) <= m)
    .map((goal) => {
      const history = all.filter((e) => e.goal === goal.id && e.day.slice(0, 7) <= m);
      const saved = sum(history);
      return {
        goal,
        history,
        saved,
        added: sum(history.filter((e) => e.day.startsWith(m))),
        percent: Math.floor((saved * 100) / goal.amount),
      };
    });
  const last = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate();
  const days =
    m === currentMonth()
      ? Math.max(+today().slice(-2), ...transactions.map((e) => +e.day.slice(-2)))
      : last;
  let balance = 0;
  const series = Array.from({ length: days }, (_, i) => {
    for (const e of transactions)
      if (+e.day.slice(-2) === i + 1) balance += e.kind === 'income' ? e.amount : -e.amount;
    return balance;
  });
  return {
    transactions,
    income,
    spent,
    net: income - spent,
    goals,
    series,
    categories,
    breakdown: categories.filter((c) => c.amount),
    limits: categories.filter((c) => c.limit).sort((a, b) => b.percent - a.percent),
    budgeted: sum(budgets),
  };
}

// These are display ranges for the monthly overview, independent of category limits.
export function cashStatus(income: number, spent: number) {
  const net = income - spent;
  if (net < 0)
    return {
      mood: 'negative',
      label: 'Over income',
      detail: 'EGP ' + money(-net) + ' short',
      icon: 'circle-alert',
    };
  if (income === 0) return { mood: 'empty', label: 'No entries yet', detail: '', icon: 'coins' };
  const percent = (net * 100) / income;
  const display = percent > 0 && percent < 1 ? '<1' : String(Math.floor(percent));
  const detail = display + '% left';
  if (percent < 20) return { mood: 'low', label: 'Running low', detail, icon: 'circle-alert' };
  if (percent < 50) return { mood: 'steady', label: 'On track', detail, icon: 'circle-check' };
  return { mood: 'high', label: 'Strong month', detail, icon: 'sparkles' };
}
