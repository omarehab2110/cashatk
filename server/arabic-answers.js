import { arabic } from '../src/core/i18n/arabic.ts';
import { money, sum } from '../src/core/finance.ts';

const egp = (value) => '\u2066' + money(value) + '\u2069 ج.م';
const label = (name) => (Object.hasOwn(arabic, name) ? arabic[name] : name);

export function arabicAnswer(question, report, previous) {
  const { income, spent, net, goals, limits, transactions, breakdown } = report;
  if (/هدف|أهداف|اهداف|مساهم|goal|target/i.test(question)) {
    if (!goals.length) return 'أنشئ هدفًا في صفحة الأهداف لمتابعة مدخراتك.';
    return goals
      .map(({ goal, saved, added }) => {
        const rest =
          saved >= goal.amount ? 'تم تحقيق الهدف.' : 'المتبقي ' + egp(goal.amount - saved) + '.';
        return `${goal.name} · ادخرت ${egp(saved)} من ${egp(goal.amount)}، منها ${egp(added)} هذا الشهر. ${rest}`;
      })
      .join('\n');
  }
  if (/ميزان|حدود|تجاوز|budget|limit/i.test(question)) {
    if (!limits.length)
      return 'لم تحدّد ميزانية لهذا الشهر. اختر فئة من صفحة الميزانيات لتحديد سقف الإنفاق.';
    return limits
      .map(
        (c) =>
          label(c.name) + ' · ' + (c.left < 0 ? 'تجاوز بمقدار ' : 'المتبقي ') + egp(Math.abs(c.left)),
      )
      .join('\n');
  }
  if (/قارن|مقارنة|السابق|الماضي|اللي فات|compare|last month/i.test(question)) {
    if (!previous.transactions.length) return 'لا توجد معاملات للشهر السابق للمقارنة.';
    const delta = spent - previous.spent;
    const change = delta
      ? (delta > 0 ? 'زيادة' : 'انخفاض') + ' بمقدار ' + egp(Math.abs(delta))
      : 'لم يتغير الإنفاق';
    return `أنفقت ${egp(spent)} هذا الشهر مقابل ${egp(previous.spent)} الشهر السابق. ${change}.`;
  }
  if (!transactions.length) return 'لا توجد معاملات لهذا الشهر. أضف معاملة أو اختر شهرًا آخر.';
  const expenses = transactions.filter((row) => row.kind === 'expense');
  if (/متكرر|recurring/i.test(question))
    return 'إجمالي المصروفات المتكررة ' + egp(sum(expenses.filter((e) => e.recurring))) + '.';
  if (/أكبر|اكبر|أعلى|اعلى|largest/i.test(question)) {
    const top = expenses.sort((a, b) => b.amount - a.amount)[0];
    return top
      ? `${top.name || label(top.category)} · ${egp(top.amount)} بتاريخ ${top.day}${top.name ? ' (' + label(top.category) + ')' : ''}.`
      : 'لا توجد مصروفات.';
  }
  const category = breakdown.find(
    (c) => question.includes(label(c.name)) || question.toLowerCase().includes(c.name.toLowerCase()),
  );
  if (category)
    return (
      label(category.name) +
      ' · ' +
      egp(category.amount) +
      (category.limit ? ' من ميزانية ' + egp(category.limit) : '')
    );
  if (/أقلل|اقلل|توفير|أوفر|اوفر|أدخر|ادخر|خفض|less|save/i.test(question) && spent) {
    const top = breakdown[0],
      cut = Math.round(top.amount * 0.1);
    return `أعلى إنفاق كان على ${label(top.name)} بمبلغ ${egp(top.amount)}. إذا أمكن خفضه بنسبة 10٪ فستوفّر ${egp(cut)} ويصبح صافي الشهر ${egp(net + cut)}.`;
  }
  if (/أنفق|انفق|صرف|صروف|فلوس|إنفاق|spend|expense/i.test(question)) {
    return [
      'إجمالي المصروفات ' + egp(spent),
      ...breakdown.map((c) => label(c.name) + ' · ' + egp(c.amount)),
    ].join('\n');
  }
  const summary = `الدخل ${egp(income)} · المصروفات ${egp(spent)}\nصافي التدفق النقدي ${egp(net)}.`;
  return /ملخص|دخل|رصيد|تبقى|باقي|صافي|summary|income/i.test(question)
    ? summary
    : 'جرّب أحد الأسئلة المقترحة للحصول على إجابة محلية.\n' + summary;
}
