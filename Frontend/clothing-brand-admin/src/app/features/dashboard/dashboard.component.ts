import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration, ChartData, ScriptableContext } from 'chart.js';
import { AdminSkinService } from '../../core/services/admin-skin.service';
import { AuthService } from '../../core/services/auth.service';
import { OrderService } from '../../core/services/order.service';
import { ProductService } from '../../core/services/product.service';
import { ReportService } from '../../core/services/report.service';
import { NutBowlComponent } from '../../shared/components/nut-bowl/nut-bowl.component';
import { CountUpDirective } from '../../shared/directives/count-up.directive';
import {
  DashboardStats,
  LowStockProduct,
  MonthlyRevenueReport,
  OrderStatusDistribution,
  ProductSalesReport,
  RecentOrder,
  TopSellingProduct
} from '../../core/models';

type Load = 'loading' | 'ready' | 'failed';

/** Stages an order passes through before it is finished, with the colour of its jar. */
const OPEN_STAGES = [
  { status: 'Pending', color: 'var(--nut-raisin)', tones: ['#e8a52a', '#c97f0a', '#f2bd55'], shape: 'M-6 0C-6-4-3-5 0-4.6S6-4 6 0 3 4.8 0 4.4-6 4-6 0Z' },
  { status: 'Confirmed', color: 'var(--nut-cashew)', tones: ['#edcb92', '#dcae68', '#f5dcae'], shape: 'M-8 3C-9-5 0-8 6-4 10-1 8 4 5 3 3 2 3-1 0-1-3-1-3 2-4 4-5 6-8 6-8 3Z' },
  { status: 'Processing', color: 'var(--nut-almond)', tones: ['#b06c38', '#93502a', '#c58350'], shape: 'M-9 0C-6-6 3-6 8-2 9-1 9 1 8 2 3 6-6 6-9 0Z' },
  { status: 'Shipped', color: 'var(--nut-pistachio)', tones: ['#93b14a', '#e2cb98', '#7d9b36'], shape: 'M-8 0C-6-5 3-6 8-1 8 0 8 1 8 1 3 6-6 5-8 0Z' }
].map((stage, s) => ({
  ...stage,
  // A fixed, jumbled pile of nuts, drawn back to front from the bottom up.
  nuts: Array.from({ length: 84 }, (_, i) => {
    const jitter = (n: number) => (Math.sin((i + 1) * n + s * 7.3) * 43758.5453) % 1;
    const x = (i % 6) * 11 + 3 + (Math.floor(i / 6) % 2) * 5 + jitter(12.9) * 4;
    const y = 124 - Math.floor(i / 6) * 8.6 + jitter(78.2) * 3;
    return { at: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(jitter(37.7) * 180).toFixed(0)})`, tone: stage.tones[i % 3] };
  })
}));

const inr = (value: number, compact = false) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency', currency: 'INR', maximumFractionDigits: compact ? 1 : 0, notation: compact ? 'compact' : 'standard'
  }).format(value);

@Component({
  selector: 'app-dashboard',
  imports: [DatePipe, RouterLink, BaseChartDirective, NutBowlComponent, CountUpDirective],
  template: `
    <section class="hero">
      <adm-nut-bowl class="bowl" [accent]="skin.palette().accent" />
      <div class="hero-text">
        <p class="date">{{ today | date: 'EEEE, d MMMM' }}</p>
        <h1>{{ greeting }}, {{ firstName() }}</h1>
        @if (stats(); as s) {
          @if (s.pendingOrders > 0) {
            <p class="lead">{{ s.pendingOrders === 1 ? '1 order is' : s.pendingOrders + ' orders are' }} waiting for you to confirm.</p>
          } @else if (s.totalProducts === 0) {
            <p class="lead">Your shelves are empty. Add your first product to open the shop.</p>
          } @else {
            <p class="lead">No orders waiting. You're all caught up.</p>
          }
        } @else { <p class="lead">&nbsp;</p> }
        <div class="hero-actions">
          <a class="key-light" routerLink="/orders"><i class="bi bi-cart3" aria-hidden="true"></i>View orders</a>
          <a class="key-ghost" routerLink="/products/create"><i class="bi bi-plus-lg" aria-hidden="true"></i>Add product</a>
        </div>
      </div>
      <button class="refresh" type="button" (click)="load()" [disabled]="state() === 'loading'" title="Refresh" aria-label="Refresh dashboard">
        <i class="bi bi-arrow-clockwise" [class.spin]="state() === 'loading'"></i>
      </button>
    </section>

    @if (state() === 'failed') {
      <div class="failed" role="alert">
        <i class="bi bi-plug" aria-hidden="true"></i>
        <p><strong>The dashboard couldn't load.</strong> Check that the API is running, then try again.</p>
        <button class="btn btn-primary" type="button" (click)="load()">Try again</button>
      </div>
    }

    <section class="tiles" aria-label="Store totals">
      @if (stats(); as s) {
        <a class="adm-tile tile adm-rise" routerLink="/reports">
          <span class="block" style="--c: var(--adm-accent); --e: var(--adm-accent-edge)"><i class="bi bi-currency-rupee"></i></span>
          <span class="tile-label">Total revenue</span>
          <strong class="tile-value" [admCountUp]="s.totalRevenue" [currency]="true"></strong>
          <span class="tile-note">{{ inr(s.todayRevenue) }} today</span>
        </a>
        <a class="adm-tile tile adm-rise" routerLink="/orders">
          <span class="block" style="--c: var(--nut-raisin); --e: #955f00"><i class="bi bi-cart3"></i></span>
          <span class="tile-label">Orders</span>
          <strong class="tile-value" [admCountUp]="s.totalOrders"></strong>
          <span class="tile-note" [class.warn]="s.pendingOrders > 0">{{ s.pendingOrders > 0 ? s.pendingOrders + ' pending' : 'None pending' }}</span>
        </a>
        <a class="adm-tile tile adm-rise" routerLink="/products">
          <span class="block" style="--c: var(--nut-pistachio); --e: #52671f"><i class="bi bi-box-seam"></i></span>
          <span class="tile-label">Products</span>
          <strong class="tile-value" [admCountUp]="s.totalProducts"></strong>
          <span class="tile-note" [class.bad]="s.lowStockProducts > 0">{{ s.lowStockProducts > 0 ? s.lowStockProducts + ' low on stock' : 'All well stocked' }}</span>
        </a>
        <a class="adm-tile tile adm-rise" routerLink="/users">
          <span class="block" style="--c: var(--nut-almond); --e: #6a3a18"><i class="bi bi-people"></i></span>
          <span class="tile-label">Customers</span>
          <strong class="tile-value" [admCountUp]="s.totalCustomers"></strong>
          <span class="tile-note">{{ s.newCustomersToday > 0 ? s.newCustomersToday + ' new today' : 'None new today' }}</span>
        </a>
      } @else if (state() === 'loading') {
        @for (i of [1, 2, 3, 4]; track i) { <div class="adm-tile tile skeleton"></div> }
      }
    </section>

    @if (state() !== 'failed') {
      <div class="grid">
        <section class="panel wide adm-rise" aria-labelledby="rev-h">
          <header>
            <h2 id="rev-h">Revenue by month</h2>
            <span class="year">{{ currentYear }}, this month so far</span>
          </header>
          <div class="chart">
            @if (revenueChart(); as data) {
              <canvas baseChart [data]="data" [options]="revenueOptions()" type="line" role="img" [attr.aria-label]="revenueSummary()"></canvas>
            } @else {
              <p class="empty"><i class="bi bi-graph-up" aria-hidden="true"></i>{{ revenueFailed() ? 'Revenue could not be loaded.' : 'Your first sale will start this chart.' }}</p>
            }
          </div>
        </section>

        <section class="panel adm-rise" aria-labelledby="jar-h">
          <header>
            <h2 id="jar-h">Open orders</h2>
            <a routerLink="/orders">All orders</a>
          </header>
          <div class="shelf">
            @for (jar of jars(); track jar.status) {
              <div class="jar" [style.--c]="jar.color" [style.--fill]="jar.fill">
                <strong>{{ jar.count }}</strong>
                <span class="glass" aria-hidden="true"><span class="lid"></span><span class="fill"><svg viewBox="0 0 60 128" preserveAspectRatio="xMidYMax slice">@for (n of jar.nuts; track $index) {<path [attr.d]="jar.shape" [attr.transform]="n.at" [attr.fill]="n.tone" />}</svg></span><span class="shine"></span></span>
                <span class="jar-name">{{ jar.status }}</span>
              </div>
            }
          </div>
          <p class="closed">{{ closedSummary() }}</p>
        </section>

        <section class="panel wide adm-rise" aria-labelledby="recent-h">
          <header>
            <h2 id="recent-h">Recent orders</h2>
            <a routerLink="/orders">View all</a>
          </header>
          @if (recentOrders().length > 0) {
            <div class="table-wrap">
              <table class="table align-middle mb-0">
                <thead><tr><th>Order</th><th>Customer</th><th class="text-end">Amount</th><th>Status</th><th>Placed</th></tr></thead>
                <tbody>
                  @for (order of recentOrders().slice(0, 10); track order.orderId) {
                    <tr>
                      <td><a class="order-no" [routerLink]="['/orders', order.orderId]">{{ order.orderNumber }}</a></td>
                      <td>{{ order.customerName }}</td>
                      <td class="text-end fw-bold">{{ inr(order.totalAmount) }}</td>
                      <td><span class="stage" [attr.data-stage]="order.status">{{ order.status }}</span></td>
                      <td class="when">{{ order.orderDate | date: 'd MMM, h:mm a' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <p class="empty tall"><i class="bi bi-inbox" aria-hidden="true"></i>{{ state() === 'loading' ? 'Loading orders…' : 'New orders will show up here.' }}</p>
          }
        </section>

        <div class="stack">
          <section class="panel adm-rise" aria-labelledby="top-h">
            <header><h2 id="top-h">Best sellers</h2><a routerLink="/products">Products</a></header>
            @if (topProducts().length > 0) {
              <ol class="best">
                @for (p of bestSellers(); track p.productId) {
                  <li>
                    <span class="best-name">{{ p.productName }}</span>
                    <span class="best-sum">{{ inr(p.revenue) }}</span>
                    <span class="bar" aria-hidden="true"><span [style.width.%]="p.share"></span></span>
                    <small>{{ p.totalSold }} sold</small>
                  </li>
                }
              </ol>
            } @else { <p class="empty">No sales yet.</p> }
          </section>

          <section class="panel adm-rise" aria-labelledby="low-h">
            <header><h2 id="low-h">Running low</h2></header>
            @if (lowStock().length > 0) {
              <ul class="low">
                @for (p of lowStock().slice(0, 5); track p.id) {
                  <li>
                    <a [routerLink]="['/products/edit', p.id]">
                      <span><strong>{{ p.name }}</strong><small>{{ p.sku }}</small></span>
                      <span class="left" [class.out]="p.stockQuantity === 0">{{ p.stockQuantity === 0 ? 'Out of stock' : p.stockQuantity + ' left' }}</span>
                    </a>
                  </li>
                }
              </ul>
              @if (lowStock().length > 5) { <a class="more" routerLink="/products">See all {{ lowStock().length }}</a> }
            } @else { <p class="empty">Every product is well stocked.</p> }
          </section>
        </div>
      </div>
    }
  `,
  styles: [`
    :host { display: block; }

    /* ---- Hero ---- */
    .hero {
      position: relative; isolation: isolate; overflow: hidden;
      min-height: 372px; padding: 40px 44px 96px; border-radius: 28px; color: #fff;
      background:
        radial-gradient(48% 95% at 76% 34%, color-mix(in oklab, var(--adm-accent-lit) 80%, transparent), transparent 72%),
        linear-gradient(112deg, var(--adm-side-deep), var(--adm-accent-strong) 62%, var(--adm-accent));
      box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.22), inset 0 -6px 0 rgb(0 0 0 / 0.22), 0 34px 50px -34px var(--adm-accent-edge);
    }
    .bowl { position: absolute; z-index: -1; inset: -26px -10px 8px auto; width: 58%; }
    .hero-text { max-width: 25rem; }
    .date { margin: 0 0 10px; font-weight: 600; color: rgb(255 255 255 / 0.8); }
    h1 { margin: 0; font-size: clamp(2rem, 1.2rem + 2.2vw, 3.1rem); line-height: 1.05; font-weight: 800; letter-spacing: -0.035em; text-wrap: balance; }
    .lead { margin: 14px 0 24px; font-size: 1.08rem; font-weight: 500; color: rgb(255 255 255 / 0.9); text-wrap: pretty; }
    .hero-actions { display: flex; flex-wrap: wrap; gap: 12px; }
    .key-light, .key-ghost {
      display: inline-flex; align-items: center; gap: 9px; padding: 11px 18px; border-radius: 13px; font-weight: 800; text-decoration: none;
      transition: transform 0.12s ease, box-shadow 0.12s ease, background 0.2s ease;
    }
    .key-light { color: var(--adm-accent-strong); background: #fff; box-shadow: 0 4px 0 #dcb3bf, 0 14px 18px -10px rgb(0 0 0 / 0.5); }
    .key-ghost { color: #fff; background: rgb(255 255 255 / 0.14); box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.3), 0 4px 0 rgb(0 0 0 / 0.22); }
    .key-ghost:hover { background: rgb(255 255 255 / 0.22); }
    .key-light:active, .key-ghost:active { transform: translateY(4px); box-shadow: 0 0 0 transparent; }
    .hero :focus-visible { outline: 2px solid #fff; outline-offset: 3px; }
    .refresh { position: absolute; top: 20px; right: 20px; display: grid; place-items: center; width: 42px; height: 42px; border: 0; border-radius: 13px; font-size: 1.1rem; color: #fff; background: rgb(255 255 255 / 0.14); transition: background 0.2s; }
    .refresh:hover { background: rgb(255 255 255 / 0.26); }
    .spin { display: inline-block; animation: spin 0.9s linear infinite; }
    @keyframes spin { to { rotate: 1turn; } }

    /* ---- Tiles: they overlap the hero, so the page has a front and a back ---- */
    .tiles { position: relative; z-index: 1; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 18px; margin: -62px 26px 26px; }
    .tile { display: grid; grid-template-columns: 1fr auto; align-content: start; gap: 2px 12px; min-height: 138px; padding: 20px; color: var(--adm-ink); text-decoration: none; }
    .tile:nth-child(2) { animation-delay: 0.07s; } .tile:nth-child(3) { animation-delay: 0.14s; } .tile:nth-child(4) { animation-delay: 0.21s; }
    .tile-label { grid-area: 1 / 1; align-self: center; font-weight: 700; color: var(--adm-muted); }
    .block {
      grid-area: 1 / 2; display: grid; place-items: center; width: 46px; height: 46px; border-radius: 14px; font-size: 1.25rem; color: #fff;
      background: linear-gradient(165deg, color-mix(in oklab, var(--c) 78%, #fff), var(--c) 60%);
      box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.5), 0 4px 0 var(--e), 0 12px 14px -8px var(--c);
      transition: transform 0.4s var(--adm-ease);
    }
    .tile:hover .block { transform: translateY(-5px) rotate(-5deg); }
    .tile-value { grid-column: 1 / -1; margin-top: 10px; font-size: clamp(1.5rem, 1rem + 1.1vw, 2.05rem); line-height: 1.1; font-weight: 800; letter-spacing: -0.035em; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .tile-note { grid-column: 1 / -1; font-size: 0.88rem; font-weight: 600; color: var(--adm-muted); }
    .tile-note.warn { color: #8f5c00; } .tile-note.bad { color: #b3232a; }
    .skeleton { animation: breathe 1.1s ease-in-out infinite alternate; }
    @keyframes breathe { to { opacity: 0.55; } }

    /* ---- Panels ---- */
    .grid { display: grid; grid-template-columns: minmax(0, 1.9fr) minmax(300px, 1fr); gap: 22px; align-items: start; }
    .stack { display: grid; gap: 22px; }
    .panel { min-width: 0; padding: 22px 24px; border-radius: 22px; background: var(--adm-surface); border: 1px solid var(--adm-line); box-shadow: var(--adm-lift); }
    .grid > .panel:nth-child(-n + 2) { height: 100%; }
    .panel header { display: flex; align-items: baseline; gap: 12px; margin-bottom: 16px; }
    .panel h2 { flex: 1; margin: 0; font-size: 1.12rem; font-weight: 800; letter-spacing: -0.02em; }
    .panel header a, .more { font-size: 0.88rem; font-weight: 700; color: var(--adm-accent); text-decoration: none; }
    .panel header a:hover, .more:hover { text-decoration: underline; text-underline-offset: 3px; }
    .year { font-weight: 700; color: var(--adm-muted); }
    .chart { position: relative; height: 300px; }
    .empty { display: flex; align-items: center; justify-content: center; gap: 12px; height: 100%; margin: 0; padding: 14px 0; color: var(--adm-muted); font-weight: 600; text-align: center; }
    .empty i { font-size: 1.5rem; color: var(--adm-faint); }
    .empty.tall { min-height: 200px; }

    /* ---- Jars: fill height is the count, relative to the busiest stage ---- */
    .shelf {
      display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; padding: 0 4px 14px; position: relative;
    }
    .shelf::after { content: ''; position: absolute; left: -6px; right: -6px; bottom: 34px; height: 9px; border-radius: 4px; background: linear-gradient(#c99a6b, #a8733f 45%, #7d5229); box-shadow: 0 10px 12px -6px rgb(60 30 10 / 0.4); }
    .jar { display: grid; justify-items: center; gap: 8px; text-align: center; }
    .jar strong { font-size: 1.5rem; line-height: 1; font-weight: 800; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
    .glass {
      position: relative; width: min(66px, 92%); height: 142px; margin-top: 12px; border-radius: 15px 15px 12px 12px;
      background: linear-gradient(90deg, rgb(120 90 110 / 0.2), rgb(255 255 255 / 0.65) 22%, rgb(160 130 150 / 0.1) 60%, rgb(120 90 110 / 0.24));
      box-shadow: inset 0 0 0 1.5px rgb(120 90 110 / 0.28), inset 0 -8px 10px -6px rgb(80 40 60 / 0.2);
    }
    .lid { position: absolute; z-index: 2; top: -11px; left: 5px; right: 5px; height: 15px; border-radius: 6px 6px 4px 4px; background: linear-gradient(90deg, #8f5d31, #dcae7c 35%, #a8733f 75%, #7d5229); box-shadow: 0 2px 3px rgb(60 30 10 / 0.3); }
    .fill {
      position: absolute; inset: auto 4px 4px; height: calc((100% - 18px) * var(--fill)); overflow: hidden; border-radius: 7px 7px 9px 9px;
      background: color-mix(in oklab, var(--c) 55%, #000);
      transition: height 1.2s var(--adm-ease);
    }
    .fill svg { position: absolute; inset: auto 0 0; display: block; width: 100%; height: 124px; }
    .fill path { stroke: rgb(40 15 5 / 0.35); stroke-width: 0.7; }
    .fill::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, rgb(0 0 0 / 0.26), transparent 30%, transparent 64%, rgb(0 0 0 / 0.3)); }
    .shine { position: absolute; z-index: 1; top: 12px; bottom: 12px; left: 10px; width: 6px; border-radius: 9px; background: linear-gradient(rgb(255 255 255 / 0.85), rgb(255 255 255 / 0.25)); }
    .jar-name { margin-top: 10px; font-size: 0.8rem; font-weight: 700; color: var(--adm-ink-2); }
    @media (prefers-reduced-motion: no-preference) {
      .fill { animation: pour 1.3s var(--adm-ease) 0.35s backwards; }
      .jar:nth-child(2) .fill { animation-delay: 0.45s; } .jar:nth-child(3) .fill { animation-delay: 0.55s; } .jar:nth-child(4) .fill { animation-delay: 0.65s; }
      @keyframes pour { from { height: 0; } }
      .best .bar span { animation: grow 1s var(--adm-ease) 0.3s backwards; }
      @keyframes grow { from { width: 0; } }
    }
    .closed { margin: 4px 0 0; padding-top: 14px; border-top: 1px solid var(--adm-line); font-size: 0.9rem; font-weight: 600; color: var(--adm-muted); text-align: center; }

    /* ---- Recent orders ---- */
    .table-wrap { overflow-x: auto; margin: 0 -8px; }
    .table td { padding: 13px 10px; white-space: nowrap; } .table th { padding: 10px; }
    .order-no { font-weight: 700; color: var(--adm-ink); text-decoration: none; }
    .order-no:hover { color: var(--adm-accent); text-decoration: underline; text-underline-offset: 3px; }
    .when { color: var(--adm-muted); }
    .stage { --c: #71606b; display: inline-flex; align-items: center; gap: 8px; font-weight: 700; font-size: 0.88rem; }
    .stage::before { content: ''; width: 10px; height: 10px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, color-mix(in oklab, var(--c) 40%, #fff), var(--c) 70%); box-shadow: 0 1px 2px rgb(50 20 36 / 0.35); }
    .stage[data-stage='Pending'] { --c: var(--nut-raisin); } .stage[data-stage='Confirmed'] { --c: var(--nut-cashew); }
    .stage[data-stage='Processing'] { --c: var(--nut-almond); } .stage[data-stage='Shipped'] { --c: var(--nut-pistachio); }
    .stage[data-stage='Delivered'] { --c: #2f7a3e; } .stage[data-stage='Cancelled'] { --c: #c3262c; }

    /* ---- Lists ---- */
    .best, .low { list-style: none; margin: 0; padding: 0; }
    .best li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 5px 12px; padding: 9px 0; }
    .best-name { font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .best-sum { font-weight: 800; font-variant-numeric: tabular-nums; }
    .bar { align-self: center; height: 10px; border-radius: 99px; background: var(--adm-surface-3); box-shadow: inset 0 2px 3px rgb(50 20 36 / 0.12); }
    .bar span { display: block; height: 100%; border-radius: inherit; background: linear-gradient(180deg, var(--adm-accent-lit), var(--adm-accent) 60%, var(--adm-accent-strong)); box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.4); }
    .best small, .low small { color: var(--adm-muted); font-weight: 600; }
    .low a { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 0 -10px; padding: 9px 10px; border-radius: 12px; color: inherit; text-decoration: none; transition: background 0.2s; }
    .low a:hover { background: var(--adm-surface-3); }
    .low strong, .low small { display: block; } .low strong { font-weight: 700; }
    .left { flex: none; font-weight: 800; font-size: 0.88rem; color: #8f5c00; } .left.out { color: #b3232a; }
    .more { display: inline-block; margin-top: 8px; }

    .failed { position: relative; z-index: 2; display: flex; align-items: center; flex-wrap: wrap; gap: 16px; margin: -62px 26px 26px; padding: 22px 24px; border-radius: 20px; background: var(--adm-surface); border: 1px solid var(--adm-line); box-shadow: var(--adm-float); }
    .failed i { font-size: 1.6rem; color: var(--adm-accent); } .failed p { flex: 1 1 260px; margin: 0; }
    .failed + .tiles { display: none; }

    @media (max-width: 1199.98px) { .tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); } .grid { grid-template-columns: minmax(0, 1fr); } .stack { grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); } }
    @media (max-width: 767.98px) {
      .hero { padding: 24px 22px 84px; border-radius: 22px; }
      .bowl { position: relative; inset: auto; width: calc(100% + 44px); height: 210px; margin: -26px -22px 4px; }
      .tiles, .failed { margin-inline: 8px; } .tiles { gap: 12px; }
      .tile { padding: 15px; min-height: 124px; } .block { width: 38px; height: 38px; border-radius: 12px; font-size: 1.05rem; } .tile-value { font-size: 1.3rem; }
      .panel { padding: 18px 16px; }
    }
  `]
})
export class DashboardComponent implements OnInit {
  private orderService = inject(OrderService);
  private productService = inject(ProductService);
  private reportService = inject(ReportService);
  private authService = inject(AuthService);
  protected skin = inject(AdminSkinService);

  protected readonly inr = inr;
  readonly today = new Date();
  readonly currentYear = this.today.getFullYear();
  readonly greeting = this.today.getHours() < 12 ? 'Good morning' : this.today.getHours() < 17 ? 'Good afternoon' : 'Good evening';
  readonly firstName = computed(() => this.authService.user()?.firstName || 'there');

  state = signal<Load>('loading');
  stats = signal<DashboardStats | null>(null);
  recentOrders = signal<RecentOrder[]>([]);
  topProducts = signal<TopSellingProduct[]>([]);
  lowStock = signal<LowStockProduct[]>([]);
  private revenue = signal<MonthlyRevenueReport[]>([]);
  revenueFailed = signal(false);
  private distribution = signal<OrderStatusDistribution[]>([]);

  private counts = computed(() => new Map(this.distribution().map(d => [d.orderStatus || d.status || 'Unknown', d.count])));

  jars = computed(() => {
    const counts = OPEN_STAGES.map(s => this.counts().get(s.status) ?? 0);
    const busiest = Math.max(...counts, 1);
    return OPEN_STAGES.map((s, i) => ({ ...s, count: counts[i], fill: counts[i] / busiest }));
  });

  closedSummary = computed(() => {
    const open = new Set(OPEN_STAGES.map(s => s.status));
    const closed = [...this.counts()].filter(([status, count]) => !open.has(status) && count > 0);
    return closed.length ? closed.map(([status, count]) => `${count} ${status.toLowerCase()}`).join(', ') : 'No finished orders yet';
  });

  bestSellers = computed(() => {
    const top = this.topProducts().slice(0, 5);
    const most = Math.max(...top.map(p => p.revenue), 1);
    return top.map(p => ({ ...p, share: (p.revenue / most) * 100 }));
  });

  revenueChart = computed((): ChartData<'line'> | null => {
    const months = this.revenue();
    if (!months.length) return null;
    const { accent } = this.skin.palette();
    return {
      labels: months.map(m => (m.monthName?.trim() || `Month ${m.month}`).slice(0, 3)),
      datasets: [{
        data: months.map(m => m.revenue ?? m.totalRevenue ?? 0),
        borderColor: accent,
        borderWidth: 3.5,
        borderCapStyle: 'round',
        // The current month is still filling up, so its segment is dotted.
        segment: { borderDash: ctx => months[ctx.p1DataIndex]?.month === this.today.getMonth() + 1 ? [2, 8] : undefined },
        fill: true,
        backgroundColor: (ctx: ScriptableContext<'line'>) => {
          const area = ctx.chart.chartArea;
          if (!area) return 'transparent';
          const g = ctx.chart.ctx.createLinearGradient(0, area.top, 0, area.bottom);
          g.addColorStop(0, accent + '47');
          g.addColorStop(1, accent + '00');
          return g;
        },
        pointRadius: 0,
        pointHitRadius: 24,
        pointHoverRadius: 7,
        pointHoverBackgroundColor: '#fff',
        pointHoverBorderColor: accent,
        pointHoverBorderWidth: 4
      }]
    };
  });

  revenueSummary = computed(() =>
    'Revenue by month. ' + this.revenue().map(m => `${m.monthName?.trim()}: ${inr(m.revenue ?? m.totalRevenue ?? 0)}`).join(', '));

  revenueOptions = computed((): ChartConfiguration<'line'>['options'] => {
    const font = { family: 'Manrope, sans-serif', size: 12, weight: 600 as const };
    return {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      animation: matchMedia('(prefers-reduced-motion: reduce)').matches ? false : { duration: 1100, easing: 'easeOutQuart' },
      elements: { line: { cubicInterpolationMode: 'monotone' } },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#24151d', padding: 12, cornerRadius: 12, displayColors: false, caretPadding: 12,
          titleFont: font, bodyFont: { ...font, size: 15, weight: 800 },
          callbacks: { label: item => inr(Number(item.parsed.y)) }
        }
      },
      scales: {
        y: {
          beginAtZero: true, border: { display: false }, grid: { color: '#eee8f0' },
          ticks: { font, color: '#71606b', maxTicksLimit: 5, padding: 8, callback: value => inr(Number(value), true) }
        },
        x: { border: { display: false }, grid: { display: false }, ticks: { font, color: '#71606b' } }
      }
    };
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.state.set('loading');

    this.orderService.getDashboardStats().subscribe({
      next: ({ success, data }) => {
        if (!success || !data) {
          this.state.set('failed');
          return;
        }
        this.stats.set(data);
        this.recentOrders.set(data.recentOrders ?? []);
        if (data.topSellingProducts?.length) this.topProducts.set(data.topSellingProducts);
        else this.loadTopProducts();
        this.state.set('ready');
      },
      error: () => {
        this.stats.set(null);
        this.state.set('failed');
      }
    });

    this.productService.getLowStock().subscribe({
      next: res => this.lowStock.set(res.data ?? []),
      error: () => this.lowStock.set([])
    });

    this.reportService.getMonthlyRevenue(this.currentYear).subscribe({
      next: res => {
        this.revenueFailed.set(false);
        this.revenue.set(res.data ?? []);
      },
      error: () => this.revenueFailed.set(true)
    });

    this.reportService.getOrderStatusDistribution().subscribe({
      next: res => this.distribution.set(res.data ?? []),
      error: () => this.distribution.set([])
    });
  }

  private loadTopProducts(): void {
    this.reportService.getProductSales().subscribe({
      next: res => this.topProducts.set((res.data ?? []).slice(0, 5).map((p: ProductSalesReport) => ({
        productId: p.productId,
        productName: p.productName,
        totalSold: p.totalQuantitySold,
        revenue: p.totalRevenue
      }))),
      error: () => this.topProducts.set([])
    });
  }
}
