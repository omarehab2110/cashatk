export const sampleAccount = {
  name: 'Nour Hassan',
  email: 'nour.hassan@example.com',
  password: 'Cairo2026!',
};

export function sample(month) {
  const entries = [
    ['income', 1, 'Salary · Nile Studio', 12500, 'Salary'],
    ['expense', 2, 'Apartment rent', 3500, 'Housing', true],
    ['expense', 3, 'Weekly groceries', 690, 'Food'],
    ['expense', 4, 'Cairo Metro pass', 420, 'Transport', true],
    ['income', 6, 'Bakery logo deposit', 3000, 'Freelance'],
    ['expense', 7, 'Diwan Bookstore', 350, 'Shopping'],
    ['expense', 8, 'Dinner in Zamalek', 520, 'Food'],
    ['expense', 10, 'WE home internet', 380, 'Bills', true],
    ['expense', 11, 'Petrol · Maadi', 680, 'Transport'],
    ['income', 13, 'Portfolio website payment', 2500, 'Freelance'],
    ['expense', 14, 'Running shoes', 790, 'Shopping'],
    ['expense', 15, 'Coffee & brunch', 245, 'Food'],
    ['expense', 16, 'Ride home', 160, 'Transport'],
    ['income', 17, 'Illustration project', 1200, 'Freelance'],
    ['expense', 18, 'Fresh groceries', 465, 'Food'],
    ['budget', 1, 'Food', 2100, 'Food'],
    ['budget', 1, 'Transport', 1600, 'Transport'],
    ['budget', 1, 'Housing', 4000, 'Housing'],
    ['budget', 1, 'Shopping', 1000, 'Shopping'],
    ['goal', 1, 'Summer trip', 20000, ''],
    ['goal', 1, 'New laptop', 35000, ''],
  ];
  return entries.map(([kind, day, name, amount, category, recurring = false]) => ({
    kind,
    day: month + '-' + String(day).padStart(2, '0'),
    name,
    amount: amount * 100,
    category,
    recurring,
  }));
}
