const DEFAULT_SIZE_OPTIONS = ['M', 'L', 'XL', 'XXL'];

const state = {
  firmName: 'Baba Fashion Garments',
  customerName: '',
  invoiceNumber: '',
  orderDate: new Date().toISOString().slice(0, 10),
  gstRate: 5,
  orderNotes: '',
  extraSizes: [],
  lines: []
};

const elements = {
  entryView: document.querySelector('#entryView'),
  previewView: document.querySelector('#previewView'),
  firmName: document.querySelector('#firmName'),
  customerName: document.querySelector('#customerName'),
  invoiceNumber: document.querySelector('#invoiceNumber'),
  orderDate: document.querySelector('#orderDate'),
  gstRate: document.querySelector('#gstRate'),
  orderNotes: document.querySelector('#orderNotes'),
  savedStatus: document.querySelector('#savedStatus'),
  lineAmountHint: document.querySelector('#lineAmountHint'),
  lineForm: document.querySelector('#lineForm'),
  qtyInput: document.querySelector('#qtyInput'),
  sizeInput: document.querySelector('#sizeInput'),
  customSizeInput: document.querySelector('#customSizeInput'),
  addSizeButton: document.querySelector('#addSizeButton'),
  dNoInput: document.querySelector('#dNoInput'),
  itemNameInput: document.querySelector('#itemNameInput'),
  colourModeInput: document.querySelector('#colourModeInput'),
  customColourInput: document.querySelector('#customColourInput'),
  rateInput: document.querySelector('#rateInput'),
  amountPreviewInput: document.querySelector('#amountPreviewInput'),
  addBlankButton: document.querySelector('#addBlankButton'),
  clearButton: document.querySelector('#clearButton'),
  resetButton: document.querySelector('#resetButton'),
  showPreviewButton: document.querySelector('#showPreviewButton'),
  backToEntryButton: document.querySelector('#backToEntryButton'),
  printButton: document.querySelector('#printButton'),
  downloadCsvButton: document.querySelector('#downloadCsvButton'),
  downloadJsonButton: document.querySelector('#downloadJsonButton'),
  emptyState: document.querySelector('#emptyState'),
  linesEditor: document.querySelector('#linesEditor'),
  piecesTotal: document.querySelector('#piecesTotal'),
  subtotalTotal: document.querySelector('#subtotalTotal'),
  gstTotal: document.querySelector('#gstTotal'),
  grandTotal: document.querySelector('#grandTotal'),
  orderPreview: document.querySelector('#orderPreview'),
  lineEditorTemplate: document.querySelector('#lineEditorTemplate')
};

function createId() {
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
}

function normalizeSizes(line = {}) {
  if (Array.isArray(line.sizes)) {
    return line.sizes.filter(Boolean);
  }

  if (line.size) {
    return [line.size];
  }

  return [];
}

function getSizeOptions() {
  const selectedSizes = state.lines.flatMap((line) => normalizeSizes(line));
  return [...new Set([...DEFAULT_SIZE_OPTIONS, ...state.extraSizes, ...selectedSizes])];
}

function sizeText(line) {
  const sizes = normalizeSizes(line);
  return sizes.length ? sizes.join('/') : '-';
}

function createSizePicker(container, selectedSizes = [], onChange) {
  const selected = new Set(selectedSizes);
  container.innerHTML = '';

  getSizeOptions().forEach((size) => {
    const label = document.createElement('label');
    label.className = 'size-chip';

    const input = document.createElement('input');
    input.type = 'checkbox';
    input.value = size;
    input.checked = selected.has(size);

    const text = document.createElement('span');
    text.textContent = size;

    input.addEventListener('change', () => {
      const values = Array.from(container.querySelectorAll('input:checked')).map((item) => item.value);
      onChange(values);
    });

    label.append(input, text);
    container.append(label);
  });
}

function currentEntrySizes() {
  return JSON.parse(elements.sizeInput.dataset.sizes || '[]');
}

function renderEntrySizePicker(selectedSizes = currentEntrySizes()) {
  elements.sizeInput.dataset.sizes = JSON.stringify(selectedSizes);
  createSizePicker(elements.sizeInput, selectedSizes, (sizes) => {
    elements.sizeInput.dataset.sizes = JSON.stringify(sizes);
  });
}

function addCustomSize() {
  const size = elements.customSizeInput.value.trim().toUpperCase();
  if (!size) return;

  if (!getSizeOptions().includes(size)) {
    state.extraSizes.push(size);
  }

  const selected = [...new Set([...currentEntrySizes(), size])];
  elements.customSizeInput.value = '';
  saveLocal();
  renderEntrySizePicker(selected);
  render();
}

function toNumber(value) {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatMoney(value) {
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 2,
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2
  }).format(value);
}

function lineAmount(line) {
  return toNumber(line.qty) * toNumber(line.rate);
}

function colourText(line) {
  return line.colourMode === 'Custom' && line.customColour.trim() ? line.customColour.trim() : 'All';
}

function totals() {
  const subtotal = state.lines.reduce((sum, line) => sum + lineAmount(line), 0);
  const gst = subtotal * (toNumber(state.gstRate) / 100);
  return {
    subtotal,
    gst,
    grandTotal: subtotal + gst,
    pieces: state.lines.reduce((sum, line) => sum + toNumber(line.qty), 0)
  };
}

function orderFileName(extension) {
  const date = state.orderDate || new Date().toISOString().slice(0, 10);
  const customer = (state.customerName || 'order').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();
  return `${customer || 'order'}-${date}.${extension}`;
}

function downloadText(fileName, mimeType, text) {
  const blob = new Blob([text], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

function renderPreview() {
  const total = totals();
  const date = state.orderDate ? new Date(`${state.orderDate}T00:00:00`).toLocaleDateString('en-IN') : '';

  elements.orderPreview.innerHTML = `
    <header class="order-header">
      <div>
        <h2></h2>
        <p class="bill-subtitle">Order Sheet</p>
      </div>
      <div class="meta-box">
        <span>Invoice No: <strong class="invoice-value"></strong></span>
        <span>Date: <strong class="date-value"></strong></span>
        <span>Customer: <strong class="customer-value"></strong></span>
      </div>
    </header>
    <div class="bill-table-wrap">
      <table class="order-table">
        <thead>
          <tr>
            <th>S.No</th>
            <th>Qty</th>
            <th>Sizes</th>
            <th>D/No</th>
            <th>Item Name</th>
            <th>Colour</th>
            <th>Rate</th>
            <th>Amount</th>
          </tr>
        </thead>
        <tbody></tbody>
      </table>
    </div>
    <footer class="order-footer">
      <div class="notes"></div>
      <div class="summary">
        <div><span>Total pcs</span><strong>${formatMoney(total.pieces)}</strong></div>
        <div><span>Subtotal</span><strong>Rs ${formatMoney(total.subtotal)}</strong></div>
        <div><span>GST ${formatMoney(toNumber(state.gstRate))}%</span><strong>Rs ${formatMoney(total.gst)}</strong></div>
        <div class="grand-total"><span>Grand total</span><strong>Rs ${formatMoney(total.grandTotal)}</strong></div>
      </div>
    </footer>
  `;

  elements.orderPreview.querySelector('h2').textContent = state.firmName || 'Order Sheet';
  elements.orderPreview.querySelector('.invoice-value').textContent = state.invoiceNumber || '-';
  elements.orderPreview.querySelector('.date-value').textContent = date || '-';
  elements.orderPreview.querySelector('.customer-value').textContent = state.customerName || '-';
  elements.orderPreview.querySelector('.notes').textContent = state.orderNotes ? `Note: ${state.orderNotes}` : '';

  const body = elements.orderPreview.querySelector('tbody');
  state.lines.forEach((line, index) => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td class="serial-cell"></td>
      <td class="qty-cell"></td>
      <td class="size-cell"></td>
      <td class="dno-cell"></td>
      <td class="item-name-cell"></td>
      <td class="colour-cell"></td>
      <td class="rate-cell"></td>
      <td class="amount-cell"></td>
    `;
    row.querySelector('.serial-cell').textContent = index + 1;
    row.querySelector('.qty-cell').textContent = `${formatMoney(toNumber(line.qty))} pc`;
    row.querySelector('.size-cell').textContent = sizeText(line);
    row.querySelector('.dno-cell').textContent = line.dNo || '';
    row.querySelector('.item-name-cell').textContent = line.itemName || line.design || '';
    row.querySelector('.colour-cell').textContent = colourText(line);
    row.querySelector('.rate-cell').textContent = `Rs ${formatMoney(toNumber(line.rate))}`;
    row.querySelector('.amount-cell').textContent = `Rs ${formatMoney(lineAmount(line))}`;
    body.append(row);
  });

  for (let index = state.lines.length; index < 16; index += 1) {
    body.append(document.createElement('tr'));
  }
}

function renderEditor() {
  elements.linesEditor.innerHTML = '';
  elements.emptyState.hidden = state.lines.length > 0;

  state.lines.forEach((line, index) => {
    const node = elements.lineEditorTemplate.content.firstElementChild.cloneNode(true);
    node.querySelector('.line-number').textContent = `Line ${index + 1}`;

    const qty = node.querySelector('.qty-field');
    const sizePicker = node.querySelector('.size-picker-field');
    const dNo = node.querySelector('.dno-field');
    const itemName = node.querySelector('.item-name-field');
    const colourMode = node.querySelector('.colour-mode-field');
    const customColour = node.querySelector('.custom-colour-field');
    const rate = node.querySelector('.rate-field');
    const amount = node.querySelector('.amount-field');

    qty.value = line.qty;
    dNo.value = line.dNo || '';
    itemName.value = line.itemName || line.design || '';
    colourMode.value = line.colourMode;
    customColour.value = line.customColour;
    rate.value = line.rate;
    amount.value = `Rs ${formatMoney(lineAmount(line))}`;
    customColour.disabled = line.colourMode !== 'Custom';

    createSizePicker(sizePicker, normalizeSizes(line), (sizes) => updateLine(index, { sizes }));

    const refreshLineAmount = () => {
      amount.value = `Rs ${formatMoney(lineAmount(state.lines[index]))}`;
    };

    qty.addEventListener('input', () => {
      updateLine(index, { qty: qty.value });
      refreshLineAmount();
    });
    dNo.addEventListener('input', () => updateLine(index, { dNo: dNo.value }));
    itemName.addEventListener('input', () => updateLine(index, { itemName: itemName.value }));
    colourMode.addEventListener('change', () => {
      customColour.disabled = colourMode.value !== 'Custom';
      updateLine(index, { colourMode: colourMode.value });
    });
    customColour.addEventListener('input', () => updateLine(index, { customColour: customColour.value }));
    rate.addEventListener('input', () => {
      updateLine(index, { rate: rate.value });
      refreshLineAmount();
    });
    node.querySelector('.remove-button').addEventListener('click', () => {
      state.lines.splice(index, 1);
      saveLocal();
      render();
    });

    elements.linesEditor.append(node);
  });
}

function render() {
  renderEditor();
  renderPreview();
  renderSummary();
}

function renderSummary() {
  const total = totals();
  elements.piecesTotal.textContent = formatMoney(total.pieces);
  elements.subtotalTotal.textContent = `Rs ${formatMoney(total.subtotal)}`;
  elements.gstTotal.textContent = `Rs ${formatMoney(total.gst)}`;
  elements.grandTotal.textContent = `Rs ${formatMoney(total.grandTotal)}`;
}

function updateLine(index, changes) {
  state.lines[index] = { ...state.lines[index], ...changes };
  saveLocal();
  renderPreview();
  renderSummary();
}

function addLine(line = {}) {
  state.lines.push({
    id: createId(),
    qty: line.qty ?? 1,
    sizes: line.sizes ?? [],
    dNo: line.dNo ?? '',
    itemName: line.itemName ?? '',
    colourMode: line.colourMode ?? 'All',
    customColour: line.customColour ?? '',
    rate: line.rate ?? 0
  });
  saveLocal();
  render();
}

function updateAmountPreview() {
  const amount = `Rs ${formatMoney(toNumber(elements.qtyInput.value) * toNumber(elements.rateInput.value))}`;
  elements.amountPreviewInput.value = amount;
  elements.lineAmountHint.textContent = `Amount: ${amount}`;
  elements.customColourInput.disabled = elements.colourModeInput.value !== 'Custom';
}

function exportCsv() {
  const total = totals();
  const rows = [
    ['Firm', state.firmName],
    ['Customer', state.customerName],
    ['Invoice No', state.invoiceNumber],
    ['Date', state.orderDate],
    ['GST %', state.gstRate],
    [],
    ['S.No', 'Qty', 'Sizes', 'D/No', 'Item Name', 'Colour', 'Rate', 'Amount'],
    ...state.lines.map((line, index) => [index + 1, line.qty, sizeText(line), line.dNo || '', line.itemName || line.design || '', colourText(line), line.rate, lineAmount(line)]),
    [],
    ['Subtotal', total.subtotal],
    ['GST', total.gst],
    ['Grand Total', total.grandTotal]
  ];

  const csv = rows.map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  downloadText(orderFileName('csv'), 'text/csv;charset=utf-8', csv);
}

function exportJson() {
  downloadText(orderFileName('json'), 'application/json;charset=utf-8', JSON.stringify(state, null, 2));
}

function saveLocal() {
  localStorage.setItem('shivam-order-pad', JSON.stringify(state));
  elements.savedStatus.textContent = 'Auto saved';
}

function loadLocal() {
  const saved = localStorage.getItem('shivam-order-pad');
  if (!saved) return;

  try {
    const parsed = JSON.parse(saved);
    Object.assign(state, parsed);
    state.extraSizes = Array.isArray(parsed.extraSizes) ? parsed.extraSizes : [];
    state.lines = Array.isArray(parsed.lines)
      ? parsed.lines.map((line) => ({
        ...line,
        sizes: normalizeSizes(line),
        dNo: line.dNo || '',
        itemName: line.itemName || line.design || ''
      }))
      : [];
  } catch {
    localStorage.removeItem('shivam-order-pad');
  }
}

function bindDetails() {
  ['firmName', 'customerName', 'invoiceNumber', 'orderDate', 'gstRate', 'orderNotes'].forEach((key) => {
    elements[key].value = state[key];
    elements[key].addEventListener('input', () => {
      state[key] = elements[key].value;
      saveLocal();
      renderPreview();
      renderSummary();
    });
  });
}

function resetAll() {
  if (!confirm('Reset the full order, including customer details, invoice number, sizes, and all rows?')) return;

  state.firmName = 'Baba Fashion Garments';
  state.customerName = '';
  state.invoiceNumber = '';
  state.orderDate = new Date().toISOString().slice(0, 10);
  state.gstRate = 5;
  state.orderNotes = '';
  state.extraSizes = [];
  state.lines = [];

  bindDetailValues();
  renderEntrySizePicker([]);
  saveLocal();
  render();
  updateAmountPreview();
  showEntry();
}

function bindDetailValues() {
  ['firmName', 'customerName', 'invoiceNumber', 'orderDate', 'gstRate', 'orderNotes'].forEach((key) => {
    elements[key].value = state[key];
  });
}

function showPreview() {
  renderPreview();
  elements.entryView.classList.add('is-hidden');
  elements.previewView.classList.remove('is-hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showEntry() {
  elements.previewView.classList.add('is-hidden');
  elements.entryView.classList.remove('is-hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

loadLocal();
bindDetails();
updateAmountPreview();
renderEntrySizePicker([]);

elements.qtyInput.addEventListener('input', updateAmountPreview);
elements.rateInput.addEventListener('input', updateAmountPreview);
elements.colourModeInput.addEventListener('change', updateAmountPreview);

elements.lineForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const selectedSizes = currentEntrySizes();
  addLine({
    qty: elements.qtyInput.value,
    sizes: selectedSizes,
    dNo: elements.dNoInput.value,
    itemName: elements.itemNameInput.value,
    colourMode: elements.colourModeInput.value,
    customColour: elements.customColourInput.value,
    rate: elements.rateInput.value
  });
  elements.dNoInput.value = '';
  elements.itemNameInput.value = '';
  elements.customColourInput.value = '';
  elements.rateInput.value = '';
  renderEntrySizePicker([]);
  updateAmountPreview();
  elements.dNoInput.focus();
});

elements.addBlankButton.addEventListener('click', () => addLine());
elements.addSizeButton.addEventListener('click', addCustomSize);
elements.customSizeInput.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter') return;
  event.preventDefault();
  addCustomSize();
});
elements.clearButton.addEventListener('click', () => {
  if (!confirm('Clear all order lines?')) return;
  state.lines = [];
  saveLocal();
  render();
});
elements.resetButton.addEventListener('click', resetAll);
elements.showPreviewButton.addEventListener('click', showPreview);
elements.backToEntryButton.addEventListener('click', showEntry);
elements.printButton.addEventListener('click', () => {
  renderPreview();
  window.print();
});
elements.downloadCsvButton.addEventListener('click', exportCsv);
elements.downloadJsonButton.addEventListener('click', exportJson);

render();
