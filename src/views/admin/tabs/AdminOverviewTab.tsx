'use client';

import React, { useMemo, useState } from 'react';
import {
  Package,
  Users,
  Shirt,
  Eye,
  Banknote,
} from 'lucide-react';
import { useShop } from '../../../context/ShopContext';
import { AdminTab } from '../../../components/admin/AdminSidebar';

interface AdminOverviewTabProps {
  setActiveTab: (tab: AdminTab) => void;
}

const parseOrderDate = (raw?: string): Date | null => {
  if (!raw) return null;
  const normalized = raw.includes('T') ? raw : raw.replace(' ', 'T');
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const toDateKey = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const AdminOverviewTab: React.FC<AdminOverviewTabProps> = ({ setActiveTab }) => {
  const { products, orders, customers, formatPrice } = useShop();
  const [timeRange, setTimeRange] = useState<'week' | 'month' | 'year'>('month');

  // Exclude cancelled/refunded orders from revenue calculations
  const validOrders = useMemo(
    () => orders.filter((o) => o.orderStatus !== 'Cancelled' && o.paymentStatus !== 'Refunded'),
    [orders]
  );

  // Computed metrics
  const totalRevenue = useMemo(
    () => validOrders.reduce((acc, curr) => acc + (Number(curr.total) || 0), 0),
    [validOrders]
  );
  const recentOrders = orders.slice(0, 5);

  // Dynamic Revenue Performance chart data based on selected timeRange ('week' | 'month' | 'year')
  const revenueChart = useMemo(() => {
    const now = new Date();
    const buckets: { key: string; label: string; fullLabel: string; amount: number }[] = [];

    if (timeRange === 'week') {
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        buckets.push({
          key: toDateKey(d),
          label: d.toLocaleDateString('en-US', { weekday: 'short' }),
          fullLabel: d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }),
          amount: 0,
        });
      }
      for (const ord of validOrders) {
        const d = parseOrderDate(ord.date);
        if (!d) continue;
        const bucket = buckets.find((b) => b.key === toDateKey(d));
        if (bucket) bucket.amount += Number(ord.total) || 0;
      }
    } else if (timeRange === 'month') {
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        buckets.push({
          key,
          label: d.toLocaleDateString('en-US', { month: 'short' }),
          fullLabel: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
          amount: 0,
        });
      }
      for (const ord of validOrders) {
        const d = parseOrderDate(ord.date);
        if (!d) continue;
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const bucket = buckets.find((b) => b.key === key);
        if (bucket) bucket.amount += Number(ord.total) || 0;
      }
    } else {
      for (let i = 4; i >= 0; i--) {
        const y = now.getFullYear() - i;
        buckets.push({
          key: String(y),
          label: String(y),
          fullLabel: String(y),
          amount: 0,
        });
      }
      for (const ord of validOrders) {
        const d = parseOrderDate(ord.date);
        if (!d) continue;
        const bucket = buckets.find((b) => b.key === String(d.getFullYear()));
        if (bucket) bucket.amount += Number(ord.total) || 0;
      }
    }

    const maxAmount = Math.max(...buckets.map((b) => b.amount), 0);
    const totalPeriodAmount = buckets.reduce((sum, b) => sum + b.amount, 0);
    const avgAmount = buckets.length > 0 ? totalPeriodAmount / buckets.length : 0;
    const peakBucket = buckets.reduce(
      (best, curr) => (curr.amount > best.amount ? curr : best),
      buckets[0] || { key: '', label: '-', fullLabel: '-', amount: 0 }
    );

    const items = buckets.map((b) => ({
      ...b,
      height: maxAmount > 0 ? (b.amount > 0 ? Math.max(8, Math.round((b.amount / maxAmount) * 100)) : 0) : 0,
    }));

    return { items, avgAmount, peakBucket };
  }, [validOrders, timeRange]);

  // Dynamic Weekly Order Volume (past 7 days including today)
  const weeklyOrders = useMemo(() => {
    const now = new Date();
    const buckets: { key: string; day: string; fullDay: string; count: number }[] = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      buckets.push({
        key: toDateKey(d),
        day: d.toLocaleDateString('en-US', { weekday: 'short' }),
        fullDay: d.toLocaleDateString('en-US', { weekday: 'long' }),
        count: 0,
      });
    }

    for (const ord of orders) {
      const d = parseOrderDate(ord.date);
      if (!d) continue;
      const bucket = buckets.find((b) => b.key === toDateKey(d));
      if (bucket) bucket.count += 1;
    }

    const maxCount = Math.max(...buckets.map((b) => b.count), 0);
    const busiest = buckets.reduce(
      (best, curr) => (curr.count > best.count ? curr : best),
      buckets[0] || { key: '', day: '-', fullDay: '-', count: 0 }
    );

    const items = buckets.map((b) => ({
      ...b,
      height: maxCount > 0 ? (b.count > 0 ? Math.max(10, Math.round((b.count / maxCount) * 100)) : 0) : 0,
    }));

    return { items, busiest };
  }, [orders]);

  // Dynamic Top Selling Products based on order items
  const topSellingProducts = useMemo(() => {
    const salesByProductId = new Map<string, number>();
    for (const ord of validOrders) {
      for (const item of ord.items || []) {
        const pid = item.product?.id;
        if (!pid) continue;
        salesByProductId.set(pid, (salesByProductId.get(pid) || 0) + (Number(item.quantity) || 1));
      }
    }

    return [...products]
      .sort((a, b) => (salesByProductId.get(b.id) || 0) - (salesByProductId.get(a.id) || 0))
      .slice(0, 4)
      .map((p) => ({
        ...p,
        soldCount: salesByProductId.get(p.id) || 0,
      }));
  }, [products, validOrders]);

  return (
    <div className="space-y-6">
      {/* 1. Quick Stats Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {/* Card 1: Total Revenue */}
        <div className="bg-white border border-[#EBEBEB] p-5 rounded-xs shadow-2xs hover:border-[#093624] transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-satoshi-bold uppercase tracking-wider text-brand-body">
              Total Revenue
            </span>
            <div className="w-9 h-9 rounded-xs bg-[#093624]/10 text-[#093624] flex items-center justify-center">
              <Banknote size={18} />
            </div>
          </div>
          <div className="text-2xl font-bold font-satoshi-bold text-[#141414] tabular-nums mb-2">
            {formatPrice(totalRevenue)}
          </div>
        
        </div>

        {/* Card 2: Total Orders */}
        <div className="bg-white border border-[#EBEBEB] p-5 rounded-xs shadow-2xs hover:border-[#093624] transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-satoshi-bold uppercase tracking-wider text-brand-body">
              Total Orders
            </span>
            <div className="w-9 h-9 rounded-xs bg-[#F9F295]/60 text-[#093624] flex items-center justify-center">
              <Package size={18} />
            </div>
          </div>
          <div className="text-2xl font-bold font-satoshi-bold text-[#141414] tabular-nums mb-2">
            {orders.length}
          </div>
        
        </div>

        {/* Card 3: Active Customers */}
        <div className="bg-white border border-[#EBEBEB] p-5 rounded-xs shadow-2xs hover:border-[#093624] transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-satoshi-bold uppercase tracking-wider text-brand-body">
              Customers
            </span>
            <div className="w-9 h-9 rounded-xs bg-[#093624]/10 text-[#093624] flex items-center justify-center">
              <Users size={18} />
            </div>
          </div>
          <div className="text-2xl font-bold font-satoshi-bold text-[#141414] tabular-nums mb-2">
            {customers.length}
          </div>
          
        </div>

        {/* Card 4: Catalog Products */}
        <div className="bg-white border border-[#EBEBEB] p-5 rounded-xs shadow-2xs hover:border-[#093624] transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-satoshi-bold uppercase tracking-wider text-brand-body">
              Active Products
            </span>
            <div className="w-9 h-9 rounded-xs bg-[#F9F295]/60 text-[#093624] flex items-center justify-center">
              <Shirt size={18} />
            </div>
          </div>
          <div className="text-2xl font-bold font-satoshi-bold text-[#141414] tabular-nums mb-2">
            {products.length} Items
          </div>
          
        </div>
      </div>

      {/* 2. Visual Analytics Charts Section (2 Columns) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Monthly Revenue Trend Chart (8 Cols) */}
        <div className="lg:col-span-8 bg-white border border-[#EBEBEB] p-5 sm:p-6 rounded-xs shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div>
              <h3 className="text-base font-bold font-satoshi-bold text-[#141414] flex items-center gap-2">
          
                <span>Revenue Performance (BDT ৳)</span>
              </h3>
              <p className="text-xs text-brand-body font-satoshi mt-0.5">
                Monthly sales trajectory across web & mobile orders in Bangladesh
              </p>
            </div>

            {/* Timeframe pills */}
            <div className="flex items-center bg-[#F9F9F9] border border-[#EBEBEB] rounded-xs p-1 text-xs font-satoshi-bold">
              {(['week', 'month', 'year'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTimeRange(t)}
                  className={`px-3 py-1 rounded-xs uppercase tracking-wider text-[10px] transition-colors cursor-pointer ${
                    timeRange === t
                      ? 'bg-[#093624] text-[#F9F295]'
                      : 'text-gray-600 hover:text-[#141414]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* SVG Line / Bar Graphic */}
          <div className="space-y-4">
            <div className="h-56 flex items-end justify-between gap-3 pt-6 pb-2 px-2 border-b border-gray-100">
              {revenueChart.items.map((d) => (
                <div key={d.key} className="flex-1 flex flex-col items-center gap-2 group">
                  {/* Tooltip on hover */}
                  <div className="text-[10px] font-satoshi-bold text-[#093624] opacity-0 group-hover:opacity-100 transition-opacity bg-[#F9F295] px-1.5 py-0.5 rounded-xs shadow-xs tabular-nums whitespace-nowrap">
                    {formatPrice(d.amount)}
                  </div>

                  {/* Gradient Bar with animated growth */}
                  <div className="w-full max-w-[42px] bg-gray-100 rounded-t-xs overflow-hidden h-40 flex items-end">
                    <div
                      style={{ height: `${d.height}%` }}
                      className="w-full bg-[#093624] group-hover:bg-[#F9F295] transition-all duration-300 rounded-t-xs"
                    />
                  </div>

                  <span className="text-xs font-satoshi-bold text-gray-500 group-hover:text-[#093624]">
                    {d.label}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-brand-body font-satoshi pt-1">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 bg-[#093624] rounded-xs inline-block" />
                <span>
                  {timeRange === 'week' ? 'Daily' : timeRange === 'month' ? 'Monthly' : 'Yearly'} Verified Orders (Avg{' '}
                  {formatPrice(Math.round(revenueChart.avgAmount))})
                </span>
              </span>
              <span className="font-satoshi-bold text-[#093624]">
                {revenueChart.peakBucket.amount > 0
                  ? `Peak: ${revenueChart.peakBucket.fullLabel} (${formatPrice(revenueChart.peakBucket.amount)})`
                  : 'No revenue recorded in this period'}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Weekly Order Breakdown (4 Cols) */}
        <div className="lg:col-span-4 bg-white border border-[#EBEBEB] p-5 sm:p-6 rounded-xs shadow-2xs flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold font-satoshi-bold text-[#141414] mb-1">
              Weekly Order Volume
            </h3>
            <p className="text-xs text-brand-body font-satoshi mb-5">
              Daily incoming orders past 7 days
            </p>

            <div className="h-44 flex items-end justify-between gap-2 border-b border-gray-100 pb-2">
              {weeklyOrders.items.map((d) => (
                <div key={d.key} className="flex-1 flex flex-col items-center gap-1.5 group">
                  <span className="text-[10px] font-satoshi-bold text-[#093624] opacity-0 group-hover:opacity-100 transition-opacity">
                    {d.count}
                  </span>
                  <div className="w-full bg-gray-100 rounded-t-xs h-32 flex items-end">
                    <div
                      style={{ height: `${d.height}%` }}
                      className="w-full bg-[#093624] group-hover:bg-[#F9F295] transition-all rounded-t-xs"
                    />
                  </div>
                  <span className="text-[10px] font-satoshi-bold text-gray-500">
                    {d.day}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-gray-100 flex items-center justify-between text-xs">
            <div>
              <div className="text-[11px] text-brand-body">Busiest Delivery Day</div>
              <div className="font-satoshi-bold text-[#141414]">
                {weeklyOrders.busiest.count > 0
                  ? `${weeklyOrders.busiest.fullDay} (${weeklyOrders.busiest.count} ${
                      weeklyOrders.busiest.count === 1 ? 'order' : 'orders'
                    })`
                  : 'No orders past 7 days'}
              </div>
            </div>
            <button
              onClick={() => setActiveTab('orders')}
              className="text-xs font-satoshi-bold text-[#093624] hover:underline cursor-pointer"
            >
              View Orders →
            </button>
          </div>
        </div>
      </div>

      {/* 3. Recent Orders & Top Selling Products */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Recent Orders Table (8 Cols) */}
        <div className="lg:col-span-8 bg-white border border-[#EBEBEB] rounded-xs shadow-2xs overflow-hidden">
          <div className="p-5 border-b border-[#EBEBEB] flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold font-satoshi-bold text-[#141414]">
                Recent Orders
              </h3>
              <p className="text-xs text-brand-body font-satoshi">
                Latest customer purchases requiring fulfillment
              </p>
            </div>
            <button
              onClick={() => setActiveTab('orders')}
              className="text-xs font-satoshi-bold text-[#093624] hover:underline cursor-pointer"
            >
              View All ({orders.length}) →
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-satoshi">
              <thead className="bg-[#F9F9F9] text-brand-body uppercase font-satoshi-bold text-[10px] tracking-wider border-b border-[#EBEBEB]">
                <tr>
                  <th className="py-3 px-4">Order ID</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {recentOrders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-gray-50/80 transition-colors">
                    <td className="py-3 px-4 font-satoshi-bold text-[#093624]">
                      {ord.id}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-satoshi-bold text-[#141414]">
                        {ord.customerName}
                      </div>
                      <div className="text-[10px] text-gray-500 truncate max-w-[140px]">
                        {ord.customerEmail}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-gray-500 text-[11px] whitespace-nowrap">
                      {ord.date.split(' ')[0]}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-satoshi-med">{ord.paymentMethod}</span>
                      <span
                        className={`block text-[9px] font-bold ${
                          ord.paymentStatus === 'Paid'
                            ? 'text-[#093624]'
                            : ord.paymentStatus === 'Refunded'
                            ? 'text-[#6D6868]'
                            : 'text-[#093624]'
                        }`}
                      >
                        {ord.paymentStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-satoshi-bold ${
                          ord.orderStatus === 'Delivered'
                            ? 'bg-[#093624] text-[#F9F295]'
                            : ord.orderStatus === 'Shipped'
                            ? 'bg-[#093624]/15 text-[#093624]'
                            : ord.orderStatus === 'Processing'
                            ? 'bg-[#F9F295] text-[#093624]'
                            : ord.orderStatus === 'Cancelled'
                            ? 'bg-[#F1EFEE] text-[#6D6868]'
                            : 'bg-gray-100 text-[#141414]'
                        }`}
                      >
                        {ord.orderStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-satoshi-bold tabular-nums text-[#141414]">
                      {formatPrice(ord.total)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => setActiveTab('orders')}
                        className="p-1 text-gray-400 hover:text-[#093624] transition-colors cursor-pointer"
                        title="Inspect Order"
                      >
                        <Eye size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Top Selling Products & Shortcuts (4 Cols) */}
        <div className="lg:col-span-4 space-y-6">
          {/* Top Selling Products */}
          <div className="bg-white border border-[#EBEBEB] rounded-xs shadow-2xs p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold font-satoshi-bold text-[#141414]">
                Top Selling Styles
              </h3>
              <button
                onClick={() => setActiveTab('products')}
                className="text-xs font-satoshi-bold text-[#093624] hover:underline cursor-pointer"
              >
                All Products →
              </button>
            </div>

            <div className="space-y-3.5">
              {topSellingProducts.map((p, idx) => (
                <div key={p.id} className="flex items-center gap-3">
                  <span className="w-5 text-center text-xs font-satoshi-bold text-gray-400">
                    #{idx + 1}
                  </span>
                  <div className="w-11 h-11 bg-gray-100 rounded-xs overflow-hidden shrink-0 border border-gray-100">
                    <img
                      src={p.frontImage}
                      alt={p.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs font-satoshi-bold text-[#141414] truncate">
                      {p.name}
                    </h4>
                    <p className="text-[11px] text-gray-500 font-satoshi">
                      {p.category} • {p.soldCount} sold
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-satoshi-bold text-[#093624] tabular-nums">
                      {formatPrice(p.price)}
                    </div>
                    <div className="text-[10px] text-gray-400 font-satoshi">
                      {p.inStock ? 'In Stock' : 'Out of Stock'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

         
        </div>
      </div>
    </div>
  );
};
