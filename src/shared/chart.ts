import {
  Component,
  ElementRef,
  ViewChild,
  effect,
  input,
  output,
  inject,
  OnDestroy,
  NgZone,
} from '@angular/core';
import {
  Chart,
  LineController,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Filler,
  Tooltip,
  DoughnutController,
  ArcElement,
  BarController,
  BarElement,
  type Plugin,
} from 'chart.js';
import { lang, t } from '../core/i18n/language';
import { cashStatus, money, monthly } from '../core/finance';
import { Appearance } from '../features/appearance/appearance';

Chart.register(
  LineController,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Filler,
  Tooltip,
  DoughnutController,
  ArcElement,
  BarController,
  BarElement,
);

// Keep the sight line behind the selected point and its tooltip.
const cursor: Plugin<'line'> = {
  id: 'daily-guide',
  beforeDatasetsDraw(chart) {
    const point = chart.getActiveElements()[0]?.element;
    if (!point) return;
    const { ctx, chartArea } = chart;
    ctx.save();
    ctx.strokeStyle = '#35372a90';
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(point.x, chartArea.top);
    ctx.lineTo(point.x, chartArea.bottom);
    ctx.stroke();
    ctx.restore();
  },
};
@Component({ selector: 'finance-chart', template: '<canvas #canvas aria-hidden="true"></canvas>' })
export class FinanceChart implements OnDestroy {
  data = input.required<ReturnType<typeof monthly>>();
  type = input.required<'line' | 'ring' | 'bar'>();
  @ViewChild('canvas', { static: true }) canvas!: ElementRef<HTMLCanvasElement>;
  category = output<string>();
  highlight = output<number>();
  chart?: Chart;
  private appearance = inject(Appearance);
  private zone = inject(NgZone);
  private slice = -1;
  private first = true;
  constructor() {
    effect(() => {
      const report = this.data(),
        mode = this.type(),
        canvas = this.canvas.nativeElement;
      const reduced = this.appearance.reduced();
      const mood = cashStatus(report.income, report.spent).mood;
      const color =
        mode === 'line' && (mood === 'negative' || mood === 'low')
          ? '#b51531'
          : this.appearance.scene().accent;
      const duration = reduced ? 0 : this.first ? 500 : 250;
      this.first = false;
      this.chart?.destroy();
      this.slice = -1;
      const font = {
        family: lang() === 'ar' ? 'IBM Plex Sans Arabic, sans-serif' : 'Manrope Variable, sans-serif',
        size: 12,
      };
      const common = {
        responsive: true,
        maintainAspectRatio: false,
        animation: reduced ? (false as const) : { duration, easing: 'easeOutQuart' as const },
        transitions: { active: { animation: { duration: reduced ? 0 : 150 } } },
      };
      this.zone.runOutsideAngular(() => {
        if (mode === 'ring') {
          this.chart = new Chart(canvas, {
            type: 'doughnut',
            data: {
              labels: report.breakdown.map((c) => c.name),
              datasets: [
                {
                  data: report.breakdown.map((c) => c.amount / 100),
                  backgroundColor: report.breakdown.map((c) => c.color),
                  borderWidth: 3,
                  borderRadius: 6,
                  hoverOffset: 10,
                  hoverBackgroundColor: report.breakdown.map((c) => c.color),
                },
              ],
            },
            options: {
              ...common,
              cutout: '73%',
              layout: { padding: 6 },
              onClick: (_, hits) => {
                if (hits.length)
                  this.zone.run(() => this.category.emit(report.breakdown[hits[0].index].name));
              },
              onHover: (_, hits) => {
                canvas.style.cursor = hits.length ? 'pointer' : 'default';
                this.setSlice(hits[0]?.index ?? -1);
              },
              plugins: { tooltip: { enabled: false } },
            },
          });
          canvas.onmouseleave = () => this.focusSlice(-1);
          return;
        }
        const daily = mode === 'bar';
        const points = daily
          ? report.series.map((v, i) => v - (report.series[i - 1] ?? 0))
          : [0, ...report.series];
        const labels = points.map((_, i) =>
          daily ? t('Day') + ' ' + (i + 1) : i ? t('Day') + ' ' + i : t('Start'),
        );
        const format = new Intl.NumberFormat(lang() === 'ar' ? 'ar-EG-u-nu-latn' : 'en', {
          notation: 'compact',
        });
        const options = {
          ...common,
          interaction: { intersect: false, mode: 'index' as const },
          layout: { padding: { right: 9, top: 7 } },
          plugins: {
            tooltip: {
              callbacks: {
                label: (c: { raw: unknown }) =>
                  t(daily ? 'Net change' : 'Net cash flow') +
                  ' · ' +
                  t('EGP') +
                  ' ' +
                  money(Number(c.raw)),
              },
              backgroundColor: '#102422',
              padding: 12,
              cornerRadius: 9,
              displayColors: false,
              titleFont: font,
              bodyFont: font,
            },
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { font, color: '#514f49', maxRotation: 0, maxTicksLimit: 6 },
            },
            y: {
              border: { display: false, dash: [4, 5] },
              grid: { color: '#30251924' },
              ticks: {
                font,
                color: '#514f49',
                maxTicksLimit: 4,
                callback: (v: string | number) => format.format(Number(v) / 100),
              },
            },
          },
        };
        if (daily) {
          this.chart = new Chart(canvas, {
            type: 'bar',
            data: {
              labels,
              datasets: [
                {
                  data: points,
                  backgroundColor: points.map((p) => (p < 0 ? '#ffa995' : color)),
                  borderRadius: 5,
                  maxBarThickness: 22,
                },
              ],
            },
            options,
          });
        } else {
          this.chart = new Chart(canvas, {
            type: 'line',
            plugins: [cursor],
            data: {
              labels,
              datasets: [
                {
                  data: points,
                  borderColor: color,
                  borderWidth: 2.8,
                  pointBackgroundColor: color,
                  pointHoverBorderColor: '#fff',
                  pointRadius: points.map((_, i) => (i === points.length - 1 ? 4 : 0)),
                  pointHoverRadius: 5,
                  cubicInterpolationMode: 'monotone',
                  fill: 'origin',
                  backgroundColor: ({ chart }) => {
                    const area = chart.chartArea;
                    if (!area) return 'transparent';
                    const grad = chart.ctx.createLinearGradient(0, area.top, 0, area.bottom);
                    grad.addColorStop(0, color + '43');
                    grad.addColorStop(1, color + '04');
                    return grad;
                  },
                },
              ],
            },
            options: {
              ...options,
              animation: false,
              transitions: { active: { animation: { duration: reduced ? 0 : 125 } } },
            },
          });
          // Reveal only the real series. Interpolating from zero suggests false balances.
          if (!reduced)
            canvas.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], {
              duration,
              easing: 'cubic-bezier(0.23,1,0.32,1)',
            });
        }
      });
    });
  }
  private setSlice(index: number) {
    if (this.slice === index) return;
    this.slice = index;
    this.zone.run(() => this.highlight.emit(index));
  }
  focusSlice(index: number) {
    this.chart?.setActiveElements(index === -1 ? [] : [{ datasetIndex: 0, index }]);
    this.chart?.update('active');
    this.setSlice(index);
  }
  ngOnDestroy() {
    this.chart?.destroy();
  }
}
