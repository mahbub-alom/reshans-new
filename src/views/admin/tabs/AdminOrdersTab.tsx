'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Package,
  Search,
  Filter,
  Eye,
  CheckCircle,
  Truck,
  XCircle,
  Clock,
  RotateCcw,
  DollarSign,
  MapPin,
  Phone,
  Mail,
  X,
  CreditCard,
  RefreshCw,
  Download,
  User,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
} from 'lucide-react';
import { Order, OrderStatus } from '../../../types';
import { useShop } from '../../../context/ShopContext';
import { downloadOrderInvoice } from '../../../lib/invoiceGenerator';

export const AdminOrdersTab: React.FC = () => {
  const {
    orders,
    refreshOrders,
    updateOrderStatus,
    cancelOrder,
    refundOrder,
    formatPrice,
  } = useShop();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const calendarRef = useRef<HTMLDivElement>(null);
  const [viewDate, setViewDate] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [trackingInput, setTrackingInput] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Sync with DB whenever tab loads
  useEffect(() => {
    refreshOrders();
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (calendarRef.current && !calendarRef.current.contains(e.target as Node)) {
        setIsCalendarOpen(false);
      }
    };
    if (isCalendarOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isCalendarOpen]);

  const formatYMD = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  const extractOrderYMD = (raw?: string): string => {
    if (!raw) return '';
    const match = raw.match(/(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime()) ? '' : formatYMD(parsed);
  };

  const getOrderTimestamp = (raw?: string): number => {
    if (!raw) return 0;
    const normalized = raw.includes('T') ? raw : raw.replace(' ', 'T');
    const t = new Date(normalized).getTime();
    return Number.isNaN(t) ? 0 : t;
  };

  const formatReadableDate = (ymd: string) => {
    const parsed = new Date(ymd + 'T00:00:00');
    if (Number.isNaN(parsed.getTime())) return ymd;
    return parsed.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    await refreshOrders();
    setIsRefreshing(false);
  };

  const orderDatesSet = useMemo(() => {
    const set = new Set<string>();
    for (const o of orders) {
      const ymd = extractOrderYMD(o.date);
      if (ymd) set.add(ymd);
    }
    return set;
  }, [orders]);

  // LIFO (newest first) + search + status + calendar date filter
  const filteredOrders = useMemo(() => {
    return orders
      .filter((o) => {
        const matchesSearch =
          o.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
          o.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
          o.customerPhone.includes(searchQuery) ||
          (o.trackingNumber && o.trackingNumber.toLowerCase().includes(searchQuery.toLowerCase()));

        const matchesStatus = statusFilter === 'All' || o.orderStatus === statusFilter;
        const matchesDate = !dateFilter || extractOrderYMD(o.date) === dateFilter;

        return matchesSearch && matchesStatus && matchesDate;
      })
      .sort((a, b) => getOrderTimestamp(b.date) - getOrderTimestamp(a.date));
  }, [orders, searchQuery, statusFilter, dateFilter]);

  const handleOpenDetails = (ord: Order) => {
    setSelectedOrder(ord);
    setTrackingInput(ord.trackingNumber || '');
  };

  const statusPills: Array<{ label: 'All' | OrderStatus; count: number }> = [
    { label: 'All', count: orders.length },
    { label: 'Pending', count: orders.filter((o) => o.orderStatus === 'Pending').length },
    { label: 'Processing', count: orders.filter((o) => o.orderStatus === 'Processing').length },
    { label: 'Shipped', count: orders.filter((o) => o.orderStatus === 'Shipped').length },
    { label: 'Delivered', count: orders.filter((o) => o.orderStatus === 'Delivered').length },
    { label: 'Cancelled', count: orders.filter((o) => o.orderStatus === 'Cancelled').length },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Header with Status Tabs & Search */}
      <div className="bg-white border border-[#EBEBEB] p-4 sm:p-5 rounded-xs shadow-2xs space-y-4">
        {/* Status Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 pb-3">
          {statusPills.map((pill) => (
            <button
              key={pill.label}
              onClick={() => setStatusFilter(pill.label)}
              className={`px-3 py-1.5 rounded-xs text-xs font-satoshi-bold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-2 ${
                statusFilter === pill.label
                  ? 'bg-[#093624] text-[#F9F295] shadow-xs'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              <span>{pill.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  statusFilter === pill.label
                    ? 'bg-[#F9F295] text-[#093624]'
                    : 'bg-white text-gray-600'
                }`}
              >
                {pill.count}
              </span>
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Order ID, customer, phone, or tracking..."
              className="w-full pl-9 pr-3 py-2 bg-[#F9F9F9] border border-[#EBEBEB] text-xs font-satoshi rounded-xs text-[#141414] focus:outline-none focus:border-[#093624]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Custom Calendar Date Filter */}
            <div className="relative" ref={calendarRef}>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setIsCalendarOpen((prev) => !prev)}
                  className={`px-3 py-1.5 border rounded-xs text-xs font-satoshi-bold flex items-center gap-2 transition-colors cursor-pointer ${
                    dateFilter
                      ? 'bg-[#093624] text-[#F9F295] border-[#093624]'
                      : isCalendarOpen
                      ? 'bg-white text-[#093624] border-[#093624]'
                      : 'bg-[#F9F9F9] text-gray-700 border-[#EBEBEB] hover:border-[#093624]'
                  }`}
                >
                  <Calendar size={13} />
                  <span>{dateFilter ? formatReadableDate(dateFilter) : 'Filter by Date'}</span>
                  <ChevronDown
                    size={13}
                    className={`transition-transform duration-200 ${
                      isCalendarOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {dateFilter && (
                  <button
                    type="button"
                    onClick={() => setDateFilter('')}
                    className="p-1.5 bg-gray-100 hover:bg-red-50 text-gray-500 hover:text-red-600 border border-[#EBEBEB] rounded-xs cursor-pointer transition-colors"
                    title="Clear date filter"
                    aria-label="Clear date filter"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              {isCalendarOpen && (() => {
                const year = viewDate.getFullYear();
                const month = viewDate.getMonth();
                const firstDayOfMonth = new Date(year, month, 1).getDay();
                const daysInMonth = new Date(year, month + 1, 0).getDate();
                const today = new Date();
                const todayKey = formatYMD(today);
                const yesterdayKey = formatYMD(
                  new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
                );

                const cells: (number | null)[] = [];
                for (let i = 0; i < firstDayOfMonth; i++) cells.push(null);
                for (let d = 1; d <= daysInMonth; d++) cells.push(d);

                return (
                  <div className="absolute right-0 top-full mt-2 z-50 w-72 bg-white border border-[#EBEBEB] rounded-xs shadow-2xl p-3.5 animate-in fade-in zoom-in-95 duration-150">
                    {/* Quick Date Presets */}
                    <div className="flex flex-wrap gap-1.5 pb-2.5 mb-2.5 border-b border-gray-100">
                      <button
                        type="button"
                        onClick={() => {
                          setDateFilter('');
                          setIsCalendarOpen(false);
                        }}
                        className={`px-2 py-1 text-[10px] font-satoshi-bold rounded-xs border transition-colors cursor-pointer ${
                          !dateFilter
                            ? 'bg-[#093624] text-[#F9F295] border-[#093624]'
                            : 'bg-[#F9F9F9] text-[#141414] border-[#EBEBEB] hover:border-[#093624]'
                        }`}
                      >
                        All Dates
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDateFilter(todayKey);
                          setViewDate(new Date(today.getFullYear(), today.getMonth(), 1));
                          setIsCalendarOpen(false);
                        }}
                        className={`px-2 py-1 text-[10px] font-satoshi-bold rounded-xs border transition-colors cursor-pointer ${
                          dateFilter === todayKey
                            ? 'bg-[#093624] text-[#F9F295] border-[#093624]'
                            : 'bg-[#F9F9F9] text-[#141414] border-[#EBEBEB] hover:border-[#093624]'
                        }`}
                      >
                        Today
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDateFilter(yesterdayKey);
                          const yDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
                          setViewDate(new Date(yDate.getFullYear(), yDate.getMonth(), 1));
                          setIsCalendarOpen(false);
                        }}
                        className={`px-2 py-1 text-[10px] font-satoshi-bold rounded-xs border transition-colors cursor-pointer ${
                          dateFilter === yesterdayKey
                            ? 'bg-[#093624] text-[#F9F295] border-[#093624]'
                            : 'bg-[#F9F9F9] text-[#141414] border-[#EBEBEB] hover:border-[#093624]'
                        }`}
                      >
                        Yesterday
                      </button>
                    </div>

                    {/* Month Navigation */}
                    <div className="flex items-center justify-between mb-2">
                      <button
                        type="button"
                        onClick={() => setViewDate(new Date(year, month - 1, 1))}
                        className="w-7 h-7 rounded-xs border border-[#EBEBEB] hover:border-[#093624] hover:bg-[#093624]/5 flex items-center justify-center text-[#141414] cursor-pointer"
                        aria-label="Previous month"
                      >
                        <ChevronLeft size={14} />
                      </button>
                      <span className="text-xs font-satoshi-bold text-[#141414]">
                        {viewDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                      </span>
                      <button
                        type="button"
                        onClick={() => setViewDate(new Date(year, month + 1, 1))}
                        className="w-7 h-7 rounded-xs border border-[#EBEBEB] hover:border-[#093624] hover:bg-[#093624]/5 flex items-center justify-center text-[#141414] cursor-pointer"
                        aria-label="Next month"
                      >
                        <ChevronRight size={14} />
                      </button>
                    </div>

                    {/* Weekday Headers */}
                    <div className="grid grid-cols-7 gap-1 text-center mb-1">
                      {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((w) => (
                        <div key={w} className="text-[10px] font-satoshi-bold text-gray-400 py-0.5">
                          {w}
                        </div>
                      ))}
                    </div>

                    {/* Days Grid */}
                    <div className="grid grid-cols-7 gap-1">
                      {cells.map((day, idx) => {
                        if (day === null) return <div key={`empty-${idx}`} className="h-8" />;
                        const cellKey = formatYMD(new Date(year, month, day));
                        const isSelected = cellKey === dateFilter;
                        const isToday = cellKey === todayKey;
                        const hasOrders = orderDatesSet.has(cellKey);

                        return (
                          <button
                            key={cellKey}
                            type="button"
                            onClick={() => {
                              setDateFilter(cellKey);
                              setIsCalendarOpen(false);
                            }}
                            className={`relative h-8 rounded-xs text-[11px] font-satoshi-bold transition-all flex items-center justify-center cursor-pointer ${
                              isSelected
                                ? 'bg-[#093624] text-[#F9F295] shadow-xs'
                                : isToday
                                ? 'border border-[#093624] text-[#093624] hover:bg-[#093624]/10'
                                : 'text-[#141414] hover:bg-[#093624]/10 hover:text-[#093624]'
                            }`}
                          >
                            <span>{day}</span>
                            {hasOrders && !isSelected && (
                              <span className="absolute bottom-0.5 w-1 h-1 rounded-full bg-[#093624]" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>

            <button
              onClick={handleManualRefresh}
              className="px-3 py-1.5 bg-gray-100 hover:bg-[#093624] hover:text-[#F9F295] text-gray-700 text-xs font-bold rounded-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RefreshCw size={12} className={isRefreshing ? 'animate-spin' : ''} />
              <span>Refresh Orders</span>
            </button>
            <div className="text-xs text-gray-500 font-satoshi">
              Showing <span className="font-satoshi-bold text-[#141414]">{filteredOrders.length}</span> orders
            </div>
          </div>
        </div>
      </div>

      {/* 2. Orders Table */}
      <div className="bg-white border border-[#EBEBEB] rounded-xs shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-satoshi">
            <thead className="bg-[#F9F9F9] text-brand-body uppercase font-satoshi-bold text-[10px] tracking-wider border-b border-[#EBEBEB]">
              <tr>
                <th className="py-3 px-4">Order ID & Date</th>
                <th className="py-3 px-4">Customer Details</th>
                <th className="py-3 px-4">Items Summary</th>
                <th className="py-3 px-4">Payment Method</th>
                <th className="py-3 px-4">Fulfillment Status</th>
                <th className="py-3 px-4 text-right">Total Amount</th>
                <th className="py-3 px-4 text-center">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredOrders.map((ord) => (
                <tr key={ord.id} className="hover:bg-gray-50/80 transition-colors">
                  {/* Order ID & Date */}
                  <td className="py-3.5 px-4">
                    <div className="font-satoshi-bold text-[#093624]">{ord.id}</div>
                    <div className="text-[11px] text-gray-500 font-mono mt-0.5">
                      {ord.date}
                    </div>
                    {ord.trackingNumber && (
                      <span className="inline-block mt-1 text-[9px] font-mono bg-[#F9F295]/70 text-[#093624] font-bold px-1.5 py-0.5 rounded-xs">
                        {ord.trackingNumber}
                      </span>
                    )}
                  </td>

                  {/* Customer Details */}
                  <td className="py-3.5 px-4">
                    <div className="font-satoshi-bold text-[#141414]">
                      {ord.customerName}
                    </div>
                    <div className="text-[10px] text-gray-500">{ord.customerPhone}</div>
                    <div className="text-[10px] text-gray-400 truncate max-w-[150px]">
                      {ord.customerAddress}
                    </div>
                  </td>

                  {/* Items Summary */}
                  <td className="py-3.5 px-4">
                    <div className="font-satoshi-med text-[#141414]">
                      {ord.items.length} item{ord.items.length > 1 ? 's' : ''}
                    </div>
                    <div className="text-[10px] text-gray-500 truncate max-w-[160px]">
                      {ord.items.map((i) => i.product.name).join(', ')}
                    </div>
                  </td>

                  {/* Payment */}
                  <td className="py-3.5 px-4">
                    <div className="font-satoshi-med text-[#141414]">{ord.paymentMethod}</div>
                    <span
                      className={`inline-block px-1.5 py-0.2 rounded-xs text-[9px] font-satoshi-bold uppercase ${
                        ord.paymentStatus === 'Paid'
                          ? 'bg-[#093624] text-[#F9F295]'
                          : ord.paymentStatus === 'Refunded'
                          ? 'bg-[#F1EFEE] text-[#6D6868]'
                          : 'bg-[#F9F295] text-[#093624]'
                      }`}
                    >
                      {ord.paymentStatus}
                    </span>
                  </td>

                  {/* Order Status with Quick Selector */}
                  <td className="py-3.5 px-4">
                    <select
                      value={ord.orderStatus}
                      onChange={(e) => updateOrderStatus(ord.id, e.target.value as OrderStatus)}
                      className={`text-[11px] font-satoshi-bold px-2.5 py-1 rounded-full border cursor-pointer focus:outline-none ${
                        ord.orderStatus === 'Delivered'
                          ? 'bg-[#093624] text-[#F9F295] border-[#093624]'
                          : ord.orderStatus === 'Shipped'
                          ? 'bg-[#093624]/15 text-[#093624] border-[#093624]/30'
                          : ord.orderStatus === 'Processing'
                          ? 'bg-[#F9F295] text-[#093624] border-[#093624]/30'
                          : ord.orderStatus === 'Cancelled'
                          ? 'bg-[#F1EFEE] text-[#6D6868] border-[#E8E5E3]'
                          : 'bg-gray-100 text-[#141414] border-gray-200'
                      }`}
                    >
                      <option value="Pending">Pending</option>
                      <option value="Processing">Processing</option>
                      <option value="Shipped">Shipped</option>
                      <option value="Delivered">Delivered</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>
                  </td>

                  {/* Total */}
                  <td className="py-3.5 px-4 text-right font-satoshi-bold tabular-nums text-[#141414]">
                    {formatPrice(ord.total)}
                  </td>

                  {/* Action */}
                  <td className="py-3.5 px-4 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        onClick={() => handleOpenDetails(ord)}
                        className="px-2.5 py-1 bg-[#093624]/10 hover:bg-[#093624] text-[#093624] hover:text-[#F9F295] rounded-xs font-satoshi-bold text-[11px] transition-colors cursor-pointer inline-flex items-center gap-1"
                        title="View Order Details"
                      >
                        <Eye size={12} />
                        <span>Details</span>
                      </button>

                      <button
                        onClick={() => downloadOrderInvoice(ord, formatPrice)}
                        className="p-1 text-gray-600 hover:text-[#093624] hover:bg-gray-100 rounded-xs border border-gray-200 transition-colors cursor-pointer"
                        title="Download / Print Invoice"
                      >
                        <Download size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. Order Details Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-xs border border-[#EBEBEB] shadow-2xl max-w-2xl w-full my-8 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="p-5 border-b border-[#EBEBEB] flex items-center justify-between bg-[#093624] text-white">
              <div>
                <span className="text-[10px] uppercase font-satoshi-bold tracking-widest text-[#F9F295]">
                  Order Fulfillment
                </span>
                <h3 className="text-base font-bold font-satoshi-bold flex items-center gap-2 text-white!">
                  <span>Order {selectedOrder.id}</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-white/20 text-white font-satoshi">
                    {selectedOrder.orderStatus}
                  </span>
                </h3>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className="p-1 text-white/70 hover:text-white rounded-xs hover:bg-white/10"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto font-satoshi">
              {/* Customer & Account Details Card */}
              <div className="bg-[#F9F9F9] border border-[#EBEBEB] p-4 rounded-xs">
                <div className="flex items-center justify-between border-b border-gray-200 pb-2 mb-3">
                  <h4 className="text-xs font-satoshi-bold uppercase tracking-wider text-brand-body">
                    Delivery & Consignment Information
                  </h4>
                  
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  {/* Account Information */}
                  <div className="p-3.5 bg-white border border-[#EBEBEB] rounded-xs space-y-2 sm:col-span-2 shadow-2xs">
                    <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                      <span className="text-[11px] font-bold font-satoshi-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                        <User size={13} />
                        <span>Account Information (Who Placed The Order)</span>
                      </span>
                 
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                      <div>
                        <span className="text-gray-400 block text-[10px] uppercase font-bold">Account Name:</span>
                        <strong className="text-brand-black text-xs block">
                          {selectedOrder.user?.name || 'Registered Account'}
                        </strong>
                      </div>
                      <div>
                        <span className="text-gray-400 block text-[10px] uppercase font-bold">Account Email:</span>
                        <span className="text-brand-body text-xs font-mono font-medium block">
                          {selectedOrder.user?.email || selectedOrder.customerEmail}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-400 block text-[10px] uppercase font-bold">Account Phone / Role:</span>
                        <span className="text-brand-body text-xs block">
                          {selectedOrder.user?.phone || 'On File'}
                          {selectedOrder.user?.role ? ` (${selectedOrder.user.role})` : ''}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Checkout Recipient Info (Given during order placement) */}
                  <div className="p-3.5 bg-white border border-[#EBEBEB] rounded-xs space-y-2 sm:col-span-2 shadow-2xs">
                    <span className="text-[11px] font-bold font-satoshi-bold uppercase tracking-wider text-brand-black block border-b border-gray-100 pb-1.5">
                      Checkout Recipient Information (Provided at Checkout)
                    </span>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                      <div>
                        <span className="text-gray-400 block text-[10px] uppercase font-bold">Recipient Name:</span>
                        <strong className="text-brand-black text-sm block">{selectedOrder.customerName}</strong>
                      </div>
                      <div>
                        <span className="text-gray-400 block text-[10px] uppercase font-bold">Contact Phone:</span>
                        <strong className="text-[#093624] text-xs font-mono block">{selectedOrder.customerPhone}</strong>
                      </div>
                      <div>
                        <span className="text-gray-400 block text-[10px] uppercase font-bold">Order Email:</span>
                        <span className="text-brand-body text-xs font-mono block">{selectedOrder.customerEmail}</span>
                      </div>
                    </div>
                  </div>

                  {/* Shipping Zone */}
                  <div>
                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Delivery Zone:</span>
                    <span className="font-satoshi-bold text-[#141414]">
                      {selectedOrder.shippingZone === 'inside_dhaka'
                        ? 'Inside Dhaka (Standard ৳60)'
                        : selectedOrder.shippingZone === 'outside_dhaka'
                        ? 'Outside Dhaka (Courier ৳120)'
                        : selectedOrder.customerAddress?.toLowerCase().includes('dhaka')
                        ? 'Inside Dhaka'
                        : 'Outside Dhaka'}
                    </span>
                  </div>

                  {/* Courier Tracking */}
                  <div>
                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Tracking Consignment:</span>
                    <span className="font-mono font-bold text-[#093624] text-xs">
                      {selectedOrder.trackingNumber || 'Pending Courier Assignment'}
                    </span>
                  </div>

                  {/* Full Destination Address */}
                  <div className="sm:col-span-2 p-3 bg-white border border-[#EBEBEB] rounded-xs space-y-2 shadow-2xs">
                    <span className="text-gray-400 block text-[10px] font-bold uppercase">
                      Street & Delivery Address:
                    </span>
                    <p className="text-brand-black font-bold leading-relaxed text-sm">
                      {selectedOrder.customerAddress}
                    </p>

                    {/* Distinct Breakdown: District, Thana/Upazila, Postal Code */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-gray-100 text-xs">
                      <div className="bg-[#FAF9F8] p-2.5 border border-gray-200">
                        <span className="block text-[10px] text-gray-500 uppercase font-bold">District / City:</span>
                        <span className="font-bold text-brand-black text-sm">{selectedOrder.city || 'Dhaka'}</span>
                      </div>
                      <div className="bg-[#FAF9F8] p-2.5 border border-gray-200">
                        <span className="block text-[10px] text-gray-500 uppercase font-bold">Thana / Upazila:</span>
                        <span className="font-bold text-brand-black text-sm">{selectedOrder.area || 'N/A'}</span>
                      </div>
                      <div className="bg-[#FAF9F8] p-2.5 border border-gray-200">
                        <span className="block text-[10px] text-gray-500 uppercase font-bold">Postal Code:</span>
                        <span className="font-bold text-[#093624] font-mono text-sm">{selectedOrder.postalCode || 'N/A'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Tracking & Payment Details */}
                  {selectedOrder.trackingNumber && (
                    <div>
                      <span className="text-gray-400 block text-[10px]">Courier Consignment Code:</span>
                      <span className="font-mono font-bold text-[#093624] text-xs">{selectedOrder.trackingNumber}</span>
                    </div>
                  )}

                  <div>
                    <span className="text-gray-400 block text-[10px]">Payment Method:</span>
                    <span className="font-satoshi-bold text-brand-black">
                      {selectedOrder.paymentMethod} ({selectedOrder.paymentStatus})
                    </span>
                  </div>

                  {selectedOrder.bkashTransactionId && (
                    <div className="sm:col-span-2 p-2 bg-pink-50 border border-pink-200 text-pink-900 rounded-xs">
                      <span className="text-pink-700 block text-[10px] font-bold uppercase">bKash Verification:</span>
                      <span className="font-mono font-bold">
                        Sender: {selectedOrder.bkashNumber} · TrxID: {selectedOrder.bkashTransactionId}
                      </span>
                    </div>
                  )}

                  {selectedOrder.note && (
                    <div className="sm:col-span-2 p-2 bg-[#F9F295]/50 border border-[#093624]/30 rounded-xs text-[#093624] text-[11px]">
                      <strong>Customer Delivery Instructions / Note:</strong> {selectedOrder.note}
                    </div>
                  )}
                </div>
              </div>

              {/* Order Items Table */}
              <div>
                <h4 className="text-xs font-satoshi-bold uppercase tracking-wider text-brand-body mb-2">
                  Purchased Garments ({selectedOrder.items.length})
                </h4>
                <div className="border border-[#EBEBEB] rounded-xs divide-y divide-gray-100">
                  {selectedOrder.items.map((item, idx) => (
                    <div key={idx} className="p-3 flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-12 bg-gray-100 rounded-xs overflow-hidden shrink-0 border border-gray-100">
                          <img
                            src={item.product.frontImage}
                            alt={item.product.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div>
                          <div className="font-satoshi-bold text-[#141414]">{item.product.name}</div>
                          <div className="text-[11px] text-gray-500">
                            Size: {item.selectedSize || 'M'} • Color: {item.selectedColor || 'Default'}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-satoshi-bold tabular-nums text-[#093624]">
                          {formatPrice(item.product.price * item.quantity)}
                        </div>
                        <div className="text-[11px] text-gray-400">
                          Qty: {item.quantity} × {formatPrice(item.product.price)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Financial Breakdown */}
              <div className="p-4 bg-[#F9F9F9] border border-[#EBEBEB] rounded-xs space-y-1.5 text-xs">
                <div className="flex justify-between text-gray-600">
                  <span>Subtotal</span>
                  <span className="font-satoshi-bold tabular-nums">{formatPrice(selectedOrder.total - 60)}</span>
                </div>
                <div className="flex justify-between text-gray-600">
                  <span>Delivery Charge (Dhaka Express)</span>
                  <span className="font-satoshi-bold tabular-nums">৳ 60</span>
                </div>
                <div className="flex justify-between text-sm font-satoshi-bold text-[#141414] pt-2 border-t border-gray-200">
                  <span>Total Amount</span>
                  <span className="text-[#093624] tabular-nums">{formatPrice(selectedOrder.total)}</span>
                </div>
                <div className="pt-2 flex items-center justify-between text-[11px]">
                  <span className="text-gray-500">Payment: {selectedOrder.paymentMethod}</span>
                  <span className="font-satoshi-bold text-[#093624]">Status: {selectedOrder.paymentStatus}</span>
                </div>
              </div>

              {/* Actions & Status Workflow */}
              <div className="space-y-3 pt-2">
                <h4 className="text-xs font-satoshi-bold uppercase tracking-wider text-brand-body">
                  Update Order Fulfillment
                </h4>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => {
                      updateOrderStatus(selectedOrder.id, 'Processing');
                      setSelectedOrder({ ...selectedOrder, orderStatus: 'Processing' });
                    }}
                    className="px-3 py-1.5 bg-[#F9F295] hover:opacity-90 text-[#093624] text-xs font-satoshi-bold rounded-xs cursor-pointer"
                  >
                    Mark Processing
                  </button>
                  <button
                    onClick={() => {
                      updateOrderStatus(selectedOrder.id, 'Shipped');
                      setSelectedOrder({ ...selectedOrder, orderStatus: 'Shipped' });
                    }}
                    className="px-3 py-1.5 bg-[#093624]/15 hover:bg-[#093624]/25 text-[#093624] text-xs font-satoshi-bold rounded-xs cursor-pointer"
                  >
                    Mark Shipped
                  </button>
                  <button
                    onClick={() => {
                      updateOrderStatus(selectedOrder.id, 'Delivered');
                      setSelectedOrder({ ...selectedOrder, orderStatus: 'Delivered' });
                    }}
                    className="px-3 py-1.5 bg-[#093624] hover:opacity-90 text-[#F9F295] text-xs font-satoshi-bold rounded-xs cursor-pointer"
                  >
                    Mark Delivered
                  </button>
                  <button
                    onClick={() => {
                      cancelOrder(selectedOrder.id);
                      setSelectedOrder({ ...selectedOrder, orderStatus: 'Cancelled' });
                    }}
                    className="px-3 py-1.5 bg-[#141414] hover:bg-black text-white text-xs font-satoshi-bold rounded-xs cursor-pointer"
                  >
                    Cancel Order
                  </button>
                  {selectedOrder.paymentStatus === 'Paid' && (
                    <button
                      onClick={() => {
                        refundOrder(selectedOrder.id);
                        setSelectedOrder({ ...selectedOrder, paymentStatus: 'Refunded' });
                      }}
                      className="px-3 py-1.5 border border-[#141414] text-[#141414] hover:bg-[#F1EFEE] text-xs font-satoshi-bold rounded-xs cursor-pointer"
                    >
                      Process Refund
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-gray-50 border-t border-[#EBEBEB] flex items-center justify-between">
              <button
                type="button"
                onClick={() => downloadOrderInvoice(selectedOrder, formatPrice)}
                className="px-4 py-2 bg-[#093624] hover:bg-[#052216] text-[#F9F295] text-xs font-satoshi-bold uppercase tracking-wider rounded-xs transition-colors cursor-pointer inline-flex items-center gap-1.5"
              >
                <Download size={14} />
                <span>Download Invoice</span>
              </button>

              <button
                onClick={() => setSelectedOrder(null)}
                className="px-5 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 text-xs font-satoshi-bold uppercase tracking-wider rounded-xs transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
