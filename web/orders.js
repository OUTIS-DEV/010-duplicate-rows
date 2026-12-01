// Infinite scroll for the orders list: fetches the next page whenever the
// bottom of the table comes into view and appends its rows.
const PAGE_SIZE = 20;
const rows = document.querySelector('#rows');
const summary = document.querySelector('#summary');
const statusSelect = document.querySelector('#status');
const sentinel = document.querySelector('#more');

const money = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });
const time = new Intl.DateTimeFormat('en-GB', { timeStyle: 'medium', timeZone: 'UTC' });

let nextPage = 1;
let totalPages = 1;
let total = 0;
let shown = 0;
let loading = false;

function cell(text) {
  const td = document.createElement('td');
  td.textContent = text;
  return td;
}

function render(order) {
  const tr = document.createElement('tr');
  tr.append(
    cell(String(order.id)),
    cell(order.reference),
    cell(order.customerName),
    cell(String(order.itemCount)),
    cell(money.format(order.totalPence / 100)),
    cell(order.status),
    cell(time.format(new Date(order.createdAt))),
  );
  rows.append(tr);
}

async function loadNextPage() {
  if (loading || nextPage > totalPages) return;
  loading = true;
  const params = new URLSearchParams({ page: String(nextPage), pageSize: String(PAGE_SIZE) });
  if (statusSelect.value) params.set('status', statusSelect.value);
  try {
    const response = await fetch(`/api/orders?${params}`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const page = await response.json();
    page.orders.forEach(render);
    shown += page.orders.length;
    total = page.total;
    totalPages = page.totalPages;
    nextPage += 1;
    summary.textContent = `Showing ${shown} of ${total} orders`;
  } catch (error) {
    summary.textContent = `Could not load orders (${error.message}).`;
  } finally {
    loading = false;
  }
  // Keep filling the screen while the sentinel is still visible.
  if (nextPage <= totalPages && sentinel.getBoundingClientRect().top < window.innerHeight) {
    void loadNextPage();
  }
}

function restart() {
  rows.replaceChildren();
  nextPage = 1;
  totalPages = 1;
  shown = 0;
  void loadNextPage();
}

statusSelect.addEventListener('change', restart);
new IntersectionObserver((entries) => {
  if (entries.some((entry) => entry.isIntersecting)) void loadNextPage();
}).observe(sentinel);
restart();
