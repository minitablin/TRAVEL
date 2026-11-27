'use strict';

const priceUnit = '新台幣元／人／整趟';
const money = new Intl.NumberFormat('zh-TW');
const taipei = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' });
const themes = [
  ['TW-001', '自然史探索', ['親子探索', '藝文'], 800, 1400],
  ['TW-002', '基隆海洋探索', ['親子探索'], 1200, 2300],
  ['TW-003', '板橋耶誕賞燈', ['節慶'], 700, 1300],
  ['TW-004', '淡水港畔散步', ['自然景觀'], 900, 1600],
  ['TW-005', '草嶺古道賞芒', ['自然景觀', '節慶'], 950, 1800, [0, 6]],
  ['TW-006', '臺北跨年夜遊', ['節慶'], 1000, 1900],
  ['TW-007', '日月潭湖畔慢遊', ['自然景觀'], 1300, 2400],
  ['TW-008', '北投溫泉文化散策', ['藝文'], 800, 1500],
  ['TW-009', '故宮文物慢遊', ['藝文'], 1000, 1800]
];

function makePlans(records, demo) {
  const byId = new Map(records.map(record => [record.id, record]));
  return themes.map(([id, title, styles, min, max, weekdays]) => {
    const record = byId.get(id);
    return { id, title, styles, weekdays, record, days: 1, demo, mobility: 'unknown',
      price: demo ? { min, max, unit: priceUnit, validThrough: null, status: '模擬資料' } : null };
  }).filter(plan => plan.record?.status === '已驗證');
}

function matchPlans(plans, query, today) {
  const result = { matched: [], pending: [], alternatives: [], excluded: {} };
  for (const plan of plans) {
    const { record, price } = plan;
    const event = record.type === '活動' ? record.eventDates : null;
    const pending = [];
    let reason = '';
    if (!record.audiences.includes(query.audience)) reason = '客群';
    else if (plan.days !== query.days) reason = '天數';
    else if (event?.end && event.end < today) reason = '活動已過期';
    else if (event?.status === '已驗證' && query.start && event.start && event.end &&
      (query.start < event.start || query.start > event.end ||
       (plan.weekdays && !plan.weekdays.includes(new Date(query.start + 'T00:00:00Z').getUTCDay())))) reason = '日期或場次';
    else if (query.mobility && plan.mobility === 'unsuitable') reason = '行動需求';

    if (event && (!query.start || event.status !== '已驗證' || !event.start || !event.end)) pending.push('活動日期待確認');
    if (query.mobility && plan.mobility === 'unknown') pending.push('無階梯動線待確認');
    const usablePrice = price && price.unit === priceUnit && Number.isFinite(price.min) && Number.isFinite(price.max) &&
      price.min >= 0 && price.min <= price.max && (plan.demo ? price.status === '模擬資料' :
        price.status === '已驗證' && price.validThrough && price.validThrough >= (query.start || today));
    if (!usablePrice) {
      pending.push(price?.validThrough && price.validThrough < (query.start || today)
        ? '費用已過期（效期至 ' + price.validThrough + '）' : '行程費用待確認');
    } else if (price.min > query.budget) reason ||= '預算';
    else if (price.max > query.budget) pending.push('費用區間跨過預算上限');

    if (reason) {
      result.excluded[reason] = (result.excluded[reason] || 0) + 1;
      continue;
    }
    const styles = query.styles.filter(style => plan.styles.includes(style));
    const entry = { plan, styles, pending, usablePrice };
    if (pending.length) result.pending.push(entry);
    else if (styles.length) result.matched.push(entry);
    else result.alternatives.push(entry);
  }
  for (const list of [result.matched, result.pending, result.alternatives]) {
    list.sort((a, b) => b.styles.length - a.styles.length ||
      b.plan.record.checkedDate.localeCompare(a.plan.record.checkedDate) || a.plan.id.localeCompare(b.plan.id));
  }
  return result;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function sourceLinks(record) {
  return record.sources.map(source => {
    if (!/^https:\/\//i.test(source.url)) return '';
    return '<li><a href="' + escapeHtml(source.url) + '" target="_blank" rel="noopener noreferrer">' +
      escapeHtml(source.name) + '</a>（查詢 ' + escapeHtml(source.checkedDate) + '）</li>';
  }).join('');
}

function eventLabel(record) {
  const date = record.eventDates;
  if (!date?.start || !date?.end) return record.type === '活動' ? '活動日期待確認' : '常設景點';
  return date.start + ' 至 ' + date.end + '。' + date.notes;
}

function displayPrice(entry) {
  if (!entry.usablePrice) return '費用待確認';
  const { min, max } = entry.plan.price;
  return (entry.plan.demo ? '模擬價格 ' : '') + money.format(min) + '–' + money.format(max) + ' ' + priceUnit;
}

function buildSummary(query, entry) {
  const lines = [
    query.demo ? '【模擬資料｜教學示範】島途旅行諮詢需求' : '島途旅行諮詢需求',
    '旅遊對象：' + query.audience,
    '預算上限：' + money.format(query.budget) + ' ' + priceUnit,
    '天數：' + query.days + ' 天',
    '風格：' + query.styles.join('、'),
    '出遊起日：' + (query.start || '未指定'),
    '出發地：' + (query.departure || '未指定'),
    '無階梯動線：' + (query.mobility ? '需要' : '未指定')
  ];
  if (entry) {
    lines.push('候選方案：' + entry.plan.title + '（' + entry.plan.id + '）', displayPrice(entry));
    const checks = [...entry.pending, ...entry.plan.record.pendingChecks.map(check => check.item)];
    if (checks.length) lines.push('待確認：' + checks.join('、'));
  } else {
    lines.push('請協助比對可行的日期、行程及費用。');
  }
  return lines.join('\n');
}

if (typeof document !== 'undefined') {
  const form = document.querySelector('#preferences');
  const status = document.querySelector('#status');
  const results = document.querySelector('#results');
  const draft = document.querySelector('#draft');
  const mode = document.querySelector('#results-mode');
  const copyStatus = document.querySelector('#copy-status');
  const styleError = document.querySelector('#style-error');
  const startField = document.querySelector('#start');
  const budgetField = document.querySelector('#budget');
  const budgetError = document.querySelector('#budget-error');
  let records;
  let query;
  let visible = [];
  let comparison = 0;

  async function loadResearch() {
    try {
      if (location.protocol === 'file:') {
        records = JSON.parse(document.querySelector('#research-data').textContent).records;
      } else {
        const response = await fetch('research/travel-data.json');
        if (!response.ok) throw new Error('Unable to load research records');
        records = (await response.json()).records;
      }
      if (!Array.isArray(records) || !records.length) throw new Error('Missing research records');
    } catch {
      records = null;
      status.textContent = '旅遊資料載入失敗，請重試。你的輸入已保留。';
      results.replaceChildren();
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'button secondary';
      retry.textContent = '重試載入資料';
      retry.addEventListener('click', () => form.requestSubmit());
      results.append(retry);
      return false;
    }
    const featured = ['TW-002', 'TW-004', 'TW-007'];
    document.querySelector('#weekly-items').innerHTML = featured.map(id => records.find(record => record.id === id))
      .filter(Boolean).map(record => '<article class="panel"><p class="kicker">' + escapeHtml(record.audiences.join('・')) +
        '</p><h3>' + escapeHtml(record.name) + '</h3><p>' + escapeHtml(record.features) + '</p><ul>' +
        sourceLinks({ ...record, sources: record.sources.slice(0, 1) }) + '</ul></article>').join('');
    return true;
  }

  function card(entry, tag) {
    const { plan, styles, pending } = entry;
    const { record } = plan;
    const index = visible.push(entry) - 1;
    const title = (plan.demo ? '模擬方案｜' : '行程構想｜') + plan.title;
    const costs = plan.demo
      ? '模擬計價包含當地行程交通與規劃內的門票或體驗。住宿、餐食與前往集合點的交通另列。數字僅供規則演練。'
      : '正式費用及包含項目待旅行社確認。請另詢前往集合點交通、自費項目與餐食。';
    const why = '符合' + query.audience + '與 ' + plan.days + ' 天需求。' +
      (styles.length ? '風格吻合：' + styles.join('、') + '。' : '風格未吻合。') +
      (entry.usablePrice && !pending.some(item => item.includes('預算')) ? '費用區間在預算內。' : '');
    return '<article class="panel card"><span class="tag' + (pending.length || plan.demo ? ' pending' : '') + '">' +
      escapeHtml(plan.demo ? '教學模擬｜' + tag : tag) + '</span><h5>' + escapeHtml(title) + '</h5><p>' +
      escapeHtml(record.region + '・' + plan.days + ' 天') + '</p><p><strong>' + escapeHtml(displayPrice(entry)) +
      '</strong></p><p>' + escapeHtml(why) + '</p>' +
      (pending.length ? '<p class="field-help">' + escapeHtml(pending.join('、')) + '</p>' : '') +
      '<details><summary>行程介紹與資料來源</summary><ol><li>第 1 天　前往' + escapeHtml(record.name) +
      '。' + escapeHtml(record.features) + '</li></ol><p>交通方向：前往' + escapeHtml(record.region) +
      '。路線與班次依出發地及日期另查。</p><p>' + escapeHtml(eventLabel(record)) +
      '</p><p>' + escapeHtml(costs) + '</p><p>行前待確認：' +
      escapeHtml(record.pendingChecks.map(check => check.item).join('、') || '依實際出發日期複查') +
      '</p><ul>' + sourceLinks(record) + '</ul></details><button type="button" class="button secondary" data-entry="' +
      index + '">選入諮詢摘要</button></article>';
  }

  async function compare() {
    const revision = ++comparison;
    const data = new FormData(form);
    const styles = data.getAll('style');
    styleError.hidden = Boolean(styles.length);
    if (!styles.length) {
      form.querySelector('[name=style]').focus();
      return;
    }
    if ((!records && !await loadResearch()) || revision !== comparison) return;
    query = { audience: data.get('audience'), budget: Number(data.get('budget')), days: Number(data.get('days')),
      styles, start: data.get('start'), departure: data.get('departure').trim(),
      mobility: data.has('mobility'), demo: data.has('demo') };
    const found = matchPlans(makePlans(records, query.demo), query, taipei.format());
    visible = [];
    mode.textContent = query.demo ? '模擬資料｜教學示範' : '旅遊研究資料';
    mode.classList.toggle('demo', query.demo);
    const hints = { 天數: '試選目前有候選的 1 天行程', 預算: '調整預算上限', '日期或場次': '調整出遊日期',
      '活動已過期': '選擇其他行程主題', 行動需求: '保留行動需求並向旅行社詢問' };
    const suggestions = [...new Set(Object.keys(found.excluded).map(key => hints[key]).filter(Boolean))];
    if (found.alternatives.length || found.pending.some(entry => !entry.styles.length)) suggestions.push('調整旅遊風格');
    status.textContent = found.matched.length ? '找到 ' + found.matched.length + ' 個符合方案。' +
        (found.matched.length > 3 ? '先顯示前 3 個。' : '')
      : '目前沒有確認符合條件的方案。' +
        (found.pending.length ? '下方列出待確認候選。' : '') +
        (suggestions.length ? '你可以' + suggestions.join('、') + '，或複製諮詢需求。' : '可複製諮詢需求，請旅行社核對。');
    const group = (items, heading, tag) => items.length
      ? '<section class="group"><h4>' + heading + '</h4>' + items.map(entry => card(entry, tag)).join('') + '</section>' : '';
    results.innerHTML = group(found.matched.slice(0, 3), '符合方案', '符合條件') +
      group(found.pending, '待確認候選', '待確認') + group(found.alternatives, '其他可考慮的方向', '風格未吻合');
    draft.value = buildSummary(query);
    copyStatus.textContent = '';
  }

  startField.min = taipei.format();
  budgetField.addEventListener('invalid', () => {
    budgetError.hidden = false;
    budgetField.setAttribute('aria-invalid', 'true');
  });
  budgetField.addEventListener('input', () => {
    budgetError.hidden = true;
    budgetField.removeAttribute('aria-invalid');
  });
  form.addEventListener('submit', event => { event.preventDefault(); compare(); });
  form.addEventListener('change', event => {
    if (event.target.name === 'style' && form.querySelector('[name=style]:checked')) styleError.hidden = true;
    if (event.target.name === 'demo') form.requestSubmit();
  });
  results.addEventListener('click', event => {
    const button = event.target.closest('[data-entry]');
    if (!button) return;
    draft.value = buildSummary(query, visible[Number(button.dataset.entry)]);
    copyStatus.textContent = '已選入諮詢摘要。';
    draft.focus();
  });
  document.querySelector('#copy').addEventListener('click', async () => {
    if (!draft.value) return;
    try {
      await navigator.clipboard.writeText(draft.value);
      copyStatus.textContent = '已複製諮詢需求。';
    } catch {
      draft.focus();
      draft.select();
      let copied = false;
      try { copied = document.execCommand('copy'); } catch { /* Leave the text selected for manual copying. */ }
      copyStatus.textContent = copied ? '已複製諮詢需求。' : '已選取摘要，請使用裝置的複製功能。';
    }
  });
  compare();
}

if (typeof module !== 'undefined') module.exports = { makePlans, matchPlans, buildSummary };
