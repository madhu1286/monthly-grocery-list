import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Link2,
  Plus,
  RotateCcw,
  ShoppingBasket,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  QUICK_STAPLES,
  UNIT_OPTIONS,
  createId,
  createSampleItems,
  decodeShareList,
  encodeShareList,
  formatCurrency,
  formatMonthLabel,
  getAdjacentMonthKey,
  getCurrentMonthKey,
  loadAppState,
  parseCost,
  saveAppState,
} from './storage';
import { AppState, FilterMode, GroceryItem, GroceryUnit, MonthlyGroceryList } from './types';

interface PendingShare {
  list: MonthlyGroceryList;
  currency: string;
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState<GroceryUnit>('kg');
  const [cost, setCost] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [pendingShare, setPendingShare] = useState<PendingShare | null>(null);

  const nameInputRef = useRef<HTMLInputElement>(null);

  // Persist every state change to localStorage
  useEffect(() => {
    saveAppState(state);
  }, [state]);

  // Handle shared link (?share=...) on initial load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedParam = params.get('share');
    if (!sharedParam) return;

    const decoded = decodeShareList(sharedParam);
    if (!decoded) return;

    const existing = state.lists[decoded.list.monthKey];
    const hasExistingItems = existing && existing.items.length > 0;

    if (!hasExistingItems) {
      setState((prev) => ({
        ...prev,
        activeMonth: decoded.list.monthKey,
        currency: decoded.currency,
        lists: {
          ...prev.lists,
          [decoded.list.monthKey]: decoded.list,
        },
      }));
      showToast(`Loaded shared list for ${formatMonthLabel(decoded.list.monthKey)}`);
    } else {
      setPendingShare(decoded);
    }

    // Remove query param from URL bar cleanly
    params.delete('share');
    const cleanQuery = params.toString();
    const nextUrl = `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}`;
    window.history.replaceState({}, '', nextUrl);
    // Run only once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function showToast(message: string) {
    setToast(message);
  }

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const activeList: MonthlyGroceryList = useMemo(() => {
    return (
      state.lists[state.activeMonth] || {
        monthKey: state.activeMonth,
        items: [],
        budget: '',
      }
    );
  }, [state.activeMonth, state.lists]);

  const prevMonthKey = getAdjacentMonthKey(state.activeMonth, -1);
  const prevMonthHasItems = (state.lists[prevMonthKey]?.items.length || 0) > 0;

  function updateActiveList(updater: (current: MonthlyGroceryList) => MonthlyGroceryList) {
    setState((prev) => {
      const current = prev.lists[prev.activeMonth] || {
        monthKey: prev.activeMonth,
        items: [],
        budget: '',
      };
      return {
        ...prev,
        lists: {
          ...prev.lists,
          [prev.activeMonth]: updater(current),
        },
      };
    });
  }

  function switchMonth(delta: number) {
    const nextMonth = getAdjacentMonthKey(state.activeMonth, delta);
    setState((prev) => ({
      ...prev,
      activeMonth: nextMonth,
      lists: prev.lists[nextMonth]
        ? prev.lists
        : {
            ...prev.lists,
            [nextMonth]: { monthKey: nextMonth, items: [], budget: '' },
          },
    }));
  }

  function goToCurrentMonth() {
    const current = getCurrentMonthKey();
    setState((prev) => ({
      ...prev,
      activeMonth: current,
      lists: prev.lists[current]
        ? prev.lists
        : {
            ...prev.lists,
            [current]: { monthKey: current, items: [], budget: '' },
          },
    }));
  }

  function handleAddItem(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      nameInputRef.current?.focus();
      return;
    }

    const parsedQty = parseFloat(quantity);
    const safeQty = Number.isFinite(parsedQty) && parsedQty > 0 ? parsedQty : 1;
    const cleanedCost = cost.replace(/[^0-9.]/g, '');

    const newItem: GroceryItem = {
      id: createId(),
      name: trimmed,
      quantity: safeQty,
      unit,
      cost: cleanedCost,
      bought: false,
      createdAt: Date.now(),
    };

    updateActiveList((current) => ({
      ...current,
      items: [newItem, ...current.items],
    }));

    setName('');
    setQuantity('1');
    setCost('');
    nameInputRef.current?.focus();
  }

  function handleQuickAdd(staple: { name: string; quantity: number; unit: GroceryUnit }) {
    const alreadyExists = activeList.items.some(
      (item) => item.name.toLowerCase() === staple.name.toLowerCase()
    );
    if (alreadyExists) {
      showToast(`${staple.name} is already in this month's list`);
      return;
    }

    const newItem: GroceryItem = {
      id: createId(),
      name: staple.name,
      quantity: staple.quantity,
      unit: staple.unit,
      cost: '',
      bought: false,
      createdAt: Date.now(),
    };

    updateActiveList((current) => ({
      ...current,
      items: [...current.items, newItem],
    }));
  }

  function toggleBought(id: string) {
    updateActiveList((current) => ({
      ...current,
      items: current.items.map((item) =>
        item.id === id ? { ...item, bought: !item.bought } : item
      ),
    }));
  }

  function updateItemField<K extends keyof GroceryItem>(
    id: string,
    field: K,
    value: GroceryItem[K]
  ) {
    updateActiveList((current) => ({
      ...current,
      items: current.items.map((item) =>
        item.id === id ? { ...item, [field]: value } : item
      ),
    }));
  }

  function deleteItem(id: string) {
    updateActiveList((current) => ({
      ...current,
      items: current.items.filter((item) => item.id !== id),
    }));
  }

  function copyFromPreviousMonth() {
    const prevItems = state.lists[prevMonthKey]?.items || [];
    if (prevItems.length === 0) return;

    const cloned: GroceryItem[] = prevItems.map((item, idx) => ({
      ...item,
      id: createId(),
      bought: false,
      cost: '',
      createdAt: Date.now() + idx,
    }));

    updateActiveList((current) => ({
      ...current,
      items: [...current.items, ...cloned],
    }));
    showToast(`Copied ${cloned.length} items from ${formatMonthLabel(prevMonthKey)}`);
  }

  function uncheckAllItems() {
    updateActiveList((current) => ({
      ...current,
      items: current.items.map((item) => ({ ...item, bought: false })),
    }));
    showToast('All checkboxes reset for a fresh trip');
  }

  function loadSampleList() {
    updateActiveList((current) => ({
      ...current,
      items: createSampleItems(),
    }));
    showToast('Sample monthly grocery list added');
  }

  async function handleShareLink() {
    const encoded = encodeShareList(activeList, state.currency);
    const shareUrl = `${window.location.origin}${window.location.pathname}?share=${encoded}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Shareable link copied! Send it to Mom');
    } catch {
      window.prompt('Copy this link to share with Mom:', shareUrl);
    }
  }

  async function handleCopySummary() {
    const monthLabel = formatMonthLabel(state.activeMonth);
    const lines = activeList.items.map((item) => {
      const mark = item.bought ? '[✓]' : '[ ]';
      const price = item.cost ? ` — ${formatCurrency(parseCost(item.cost), state.currency)}` : '';
      return `${mark} ${item.name} (${item.quantity} ${item.unit})${price}`;
    });
    const text = [
      `Grocery List — ${monthLabel}`,
      ...lines,
      '',
      `Total Cost: ${formatCurrency(totals.totalCost, state.currency)}`,
      `Picked: ${totals.boughtCount} of ${activeList.items.length} items`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      showToast('Summary copied to clipboard');
    } catch {
      window.prompt('Copy summary:', text);
    }
  }

  function acceptPendingShare(mode: 'replace' | 'merge') {
    if (!pendingShare) return;
    const { list, currency } = pendingShare;
    setState((prev) => {
      const existing = prev.lists[list.monthKey]?.items || [];
      const nextItems =
        mode === 'replace'
          ? list.items
          : [
              ...existing,
              ...list.items.filter(
                (incoming) =>
                  !existing.some(
                    (e) => e.name.toLowerCase() === incoming.name.toLowerCase()
                  )
              ),
            ];
      return {
        ...prev,
        activeMonth: list.monthKey,
        currency,
        lists: {
          ...prev.lists,
          [list.monthKey]: {
            ...list,
            items: nextItems,
          },
        },
      };
    });
    setPendingShare(null);
    showToast(mode === 'replace' ? 'Replaced with shared list' : 'Merged shared items');
  }

  const totals = useMemo(() => {
    let totalCost = 0;
    let boughtCost = 0;
    let boughtCount = 0;

    for (const item of activeList.items) {
      const itemCost = parseCost(item.cost);
      totalCost += itemCost;
      if (item.bought) {
        boughtCount += 1;
        boughtCost += itemCost;
      }
    }

    const totalItems = activeList.items.length;
    const remainingCount = totalItems - boughtCount;
    const progressPct = totalItems === 0 ? 0 : Math.round((boughtCount / totalItems) * 100);

    return {
      totalCost,
      boughtCost,
      boughtCount,
      remainingCount,
      totalItems,
      progressPct,
    };
  }, [activeList.items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeList.items.filter((item) => {
      if (filter === 'remaining' && item.bought) return false;
      if (filter === 'bought' && !item.bought) return false;
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [activeList.items, filter, search]);

  return (
    <div className="app-shell">
      {toast && <div className="toast" role="status">{toast}</div>}

      <header className="top-header">
        <div className="brand">
          <div className="brand-icon" aria-hidden="true">
            <ShoppingBasket size={24} />
          </div>
          <div>
            <h1>Mom&apos;s Monthly Groceries</h1>
            <p>Track items, quantities, costs &amp; what&apos;s picked</p>
          </div>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-soft"
            onClick={handleShareLink}
            disabled={activeList.items.length === 0}
            title="Create a shareable link for this month's list"
          >
            <Link2 size={16} />
            Share Link
          </button>
          <button
            type="button"
            className="btn"
            onClick={handleCopySummary}
            disabled={activeList.items.length === 0}
            title="Copy text summary for WhatsApp or Notes"
          >
            <Copy size={16} />
            Summary
          </button>
        </div>
      </header>

      {pendingShare && (
        <div className="import-banner" role="region" aria-label="Shared list received">
          <div className="import-banner-text">
            Shared list received for {formatMonthLabel(pendingShare.list.monthKey)} (
            {pendingShare.list.items.length} items).
          </div>
          <div className="header-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => acceptPendingShare('merge')}
            >
              Add Missing Items
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => acceptPendingShare('replace')}
            >
              Replace List
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setPendingShare(null)}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Monthly Overview & Total Calculation */}
      <section className="summary-card" aria-label="Monthly grocery summary">
        <div className="month-bar">
          <div className="month-nav">
            <button
              type="button"
              className="btn btn-icon"
              onClick={() => switchMonth(-1)}
              aria-label="Previous month"
            >
              <ChevronLeft size={18} />
            </button>
            <div className="month-title">{formatMonthLabel(state.activeMonth)}</div>
            <button
              type="button"
              className="btn btn-icon"
              onClick={() => switchMonth(1)}
              aria-label="Next month"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          <div className="month-tools">
            {state.activeMonth !== getCurrentMonthKey() && (
              <button type="button" className="btn" onClick={goToCurrentMonth}>
                <Calendar size={15} />
                This Month
              </button>
            )}
            {prevMonthHasItems && (
              <button type="button" className="btn" onClick={copyFromPreviousMonth}>
                <Copy size={15} />
                Copy Last Month
              </button>
            )}
            {totals.boughtCount > 0 && (
              <button type="button" className="btn" onClick={uncheckAllItems}>
                <RotateCcw size={15} />
                Uncheck All
              </button>
            )}
          </div>
        </div>

        <div className="stats-grid">
          <div className="stat-box highlight">
            <div className="stat-label">Total Cost</div>
            <div className="stat-value">
              {formatCurrency(totals.totalCost, state.currency)}
            </div>
            <div className="stat-sub">
              Picked items: {formatCurrency(totals.boughtCost, state.currency)}
            </div>
          </div>

          <div className="stat-box">
            <div className="stat-label">Picked / Bought</div>
            <div className="stat-value">
              {totals.boughtCount} / {totals.totalItems}
            </div>
            <div className="stat-sub">{totals.progressPct}% complete</div>
          </div>

          <div className="stat-box">
            <div className="stat-label">Still Remaining</div>
            <div className="stat-value">{totals.remainingCount}</div>
            <div className="stat-sub">
              {totals.remainingCount === 0 && totals.totalItems > 0
                ? 'All items bought!'
                : 'Items left to pick'}
            </div>
          </div>
        </div>

        <div className="progress-track" aria-hidden="true">
          <div className="progress-fill" style={{ width: `${totals.progressPct}%` }} />
        </div>
      </section>

      {/* Add New Item Form */}
      <section className="add-card" aria-label="Add grocery item">
        <h2 className="section-title">Add Grocery Item</h2>

        <form className="add-form" onSubmit={handleAddItem}>
          <div className="field field-name">
            <label htmlFor="item-name">Item Name</label>
            <input
              id="item-name"
              ref={nameInputRef}
              className="input"
              type="text"
              placeholder="e.g., Rice, Toor Dal, Soap"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="item-qty">Qty</label>
            <input
              id="item-qty"
              className="input"
              type="number"
              min="0.1"
              step="any"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="item-unit">Unit (kg / items)</label>
            <select
              id="item-unit"
              className="select"
              value={unit}
              onChange={(e) => setUnit(e.target.value as GroceryUnit)}
            >
              {UNIT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="item-cost">Cost ({state.currency})</label>
            <input
              id="item-cost"
              className="input"
              type="number"
              min="0"
              step="any"
              placeholder="Optional"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary add-submit">
            <Plus size={18} />
            Add
          </button>
        </form>

        <div className="staples-wrap">
          <span className="staples-label">Quick add:</span>
          {QUICK_STAPLES.map((staple) => (
            <button
              key={staple.name}
              type="button"
              className="staple-chip"
              onClick={() => handleQuickAdd(staple)}
            >
              + {staple.name} ({staple.quantity} {staple.unit})
            </button>
          ))}
        </div>
      </section>

      {/* Filters & Grocery Checklist */}
      {activeList.items.length > 0 && (
        <div className="list-controls">
          <div className="filter-tabs" role="tablist" aria-label="Filter items">
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'all'}
              className={`filter-tab ${filter === 'all' ? 'active' : ''}`}
              onClick={() => setFilter('all')}
            >
              All ({totals.totalItems})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'remaining'}
              className={`filter-tab ${filter === 'remaining' ? 'active' : ''}`}
              onClick={() => setFilter('remaining')}
            >
              To Buy ({totals.remainingCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'bought'}
              className={`filter-tab ${filter === 'bought' ? 'active' : ''}`}
              onClick={() => setFilter('bought')}
            >
              Bought ({totals.boughtCount})
            </button>
          </div>

          <input
            type="search"
            className="input search-input"
            placeholder="Search items..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search grocery items"
          />
        </div>
      )}

      {activeList.items.length === 0 ? (
        <div className="empty-state">
          <ShoppingBasket size={40} strokeWidth={1.6} />
          <h3>No groceries added for {formatMonthLabel(state.activeMonth)} yet</h3>
          <p>
            Add items above with how many kgs or items are needed, then tick the checkbox
            and enter the cost as you buy each item.
          </p>
          <div className="empty-actions">
            <button type="button" className="btn btn-soft" onClick={loadSampleList}>
              <Sparkles size={16} />
              Load Sample List
            </button>
            {prevMonthHasItems && (
              <button type="button" className="btn" onClick={copyFromPreviousMonth}>
                <Copy size={16} />
                Copy from {formatMonthLabel(prevMonthKey)}
              </button>
            )}
          </div>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="empty-state">
          <h3>No matching items</h3>
          <p>Try switching the filter tab or clearing your search box.</p>
        </div>
      ) : (
        <div className="items-list" aria-label="Monthly grocery checklist">
          {filteredItems.map((item) => (
            <article
              key={item.id}
              className={`item-card ${item.bought ? 'bought' : ''}`}
            >
              <label className="check-label" title="Mark item as bought">
                <input
                  type="checkbox"
                  className="check-input"
                  checked={item.bought}
                  onChange={() => toggleBought(item.id)}
                  aria-label={`Mark ${item.name} as bought`}
                />
                <span className="check-box" aria-hidden="true">
                  {item.bought && <Check size={17} strokeWidth={3} />}
                </span>
              </label>

              <div className="item-main">
                <div className="item-name-row">
                  <span className="item-name">{item.name}</span>
                  {item.bought && <span className="status-badge">Bought</span>}
                </div>

                <div className="item-qty-row">
                  <span className="qty-pill">
                    <input
                      type="number"
                      min="0.1"
                      step="any"
                      className="qty-inline-input"
                      value={item.quantity}
                      aria-label={`Quantity for ${item.name}`}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        updateItemField(
                          item.id,
                          'quantity',
                          Number.isFinite(val) && val > 0 ? val : 1
                        );
                      }}
                    />
                    <select
                      className="unit-inline-select"
                      value={item.unit}
                      aria-label={`Unit for ${item.name}`}
                      onChange={(e) =>
                        updateItemField(item.id, 'unit', e.target.value as GroceryUnit)
                      }
                    >
                      {UNIT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </span>
                </div>
              </div>

              <div className="cost-wrap" title="Enter item cost">
                <span className="cost-symbol">{state.currency}</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  className="cost-input"
                  placeholder="Cost"
                  value={item.cost}
                  aria-label={`Cost for ${item.name}`}
                  onChange={(e) =>
                    updateItemField(
                      item.id,
                      'cost',
                      e.target.value.replace(/[^0-9.]/g, '')
                    )
                  }
                />
              </div>

              <button
                type="button"
                className="delete-btn"
                onClick={() => deleteItem(item.id)}
                aria-label={`Remove ${item.name}`}
                title="Remove item"
              >
                <Trash2 size={17} />
              </button>
            </article>
          ))}
        </div>
      )}

      {/* Sticky Bottom Total Bar */}
      <div className="sticky-total-bar" role="status" aria-live="polite">
        <div className="sticky-left">
          <span className="sticky-caption">
            {formatMonthLabel(state.activeMonth)} &bull; Grand Total
          </span>
          <span className="sticky-amount">
            {formatCurrency(totals.totalCost, state.currency)}
          </span>
        </div>
        <div className="sticky-right">
          <span className="sticky-pill">
            {totals.boughtCount} / {totals.totalItems} bought
          </span>
        </div>
      </div>
    </div>
  );
}
