const $ = selector => document.querySelector(selector);
const { rows, lessons, food } = JSON.parse($('#data').textContent);
const byId = new Map(rows.map(row => [row.id, row]));
const boards = new Map(rows.map(r => [r.boardId, r.board]));
function el(tag, text, className) {
  const item = document.createElement(tag);
  if (text) item.textContent = text;
  if (className) item.className = className;
  return item;
}
function icon(row) {
  const item = el('span', null, 'icon');
  item.setAttribute('aria-hidden', 'true');
  if (row.art) {
    const img = new Image();
    img.alt = '';
    img.src = row.art;
    item.append(img);
  } else item.textContent = row.emoji;
  return item;
}
function card(row, showId) {
  const item = el('div', null, 'card');
  item.dataset.entry = row.id;
  const label = el('div');
  label.append(el('h3', row.label), el('p', row.path, 'path'));
  const head = el('div', null, 'head');
  head.append(icon(row), label);
  item.append(head);
  const words = el('dl');
  if (row.destination) words.append(el('dt', 'Opens board'), el('dd', row.destination));
  else words.append(el('dt', 'Speaks on tap'), el('dd', row.phrase),
    el('dt', 'Adds to message'), el('dd', row.word));
  item.append(words);
  if (showId) item.append(el('p', 'Position ' + row.position + ' · ' + row.id, 'source'));
  return item;
}

// The conversations and contrasts are examples, never test items.
let current = 0;
function showExample(i, focus = false) {
  current = i;
  const lesson = lessons[i];
  $('#topic').value = String(i);
  for (const [j, button] of Array.from($('#topics').children).entries()) {
    button.setAttribute('aria-pressed', i === j);
  }
  $('#step').textContent = 'Example ' + (i + 1) + ' of ' + lessons.length;
  $('#heading').textContent = lesson.title;
  $('#model').textContent = lesson.model;
  $('#notice').textContent = lesson.notice;
  $('#pair').replaceChildren(...lesson.pair.map(n => card(byId.get('default-' + n), false)));
  $('#back').disabled = i === 0;
  $('#next').textContent = i === lessons.length - 1 ? 'First example' : 'Next example';
  if (focus) {
    $('#heading').focus({ preventScroll: true });
    $('article').scrollIntoView({ block: 'nearest' });
    if ($('#heading').getBoundingClientRect().top < 0) $('article').scrollIntoView();
  }
}
lessons.forEach((lesson, i) => {
  const button = el('button');
  const number = el('span', String(i + 1));
  number.setAttribute('aria-hidden', 'true');
  button.append(number, lesson.topic);
  button.onclick = () => showExample(i, true);
  $('#topics').append(button);
  $('#topic').append(new Option((i + 1) + ' · ' + lesson.topic, String(i)));
});
$('#topic').onchange = e => showExample(Number(e.target.value));
$('#back').onclick = () => showExample(current - 1, true);
$('#next').onclick = () => showExample((current + 1) % lessons.length, true);

function showDetails(row) {
  const modal = $('dialog');
  $('#title').textContent = row.label;
  const details = $('#details');
  details.replaceChildren(card(row, true));
  for (const [ids, heading] of [
    [row.names, 'Same name on another board'],
    [row.same, food ? 'Same emoji when a picture is unavailable' : 'Same emoji on this board'],
  ]) {
    if (!ids?.length) continue;
    details.append(el('h3', heading));
    for (const id of ids) {
      const other = byId.get(id);
      const button = el('button', null, 'related');
      button.dataset.related = id;
      const label = el('strong', other.label === row.label ? other.board : other.label);
      button.append(icon(other), label, el('span', other.phrase || other.destination),
        el('small', 'Position ' + other.position + ' · ' + id));
      button.onclick = () => showDetails(other);
      details.append(button);
    }
  }
  if (row.destination) {
    const open = el('button', 'Browse ' + row.destination, 'primary');
    open.onclick = () => {
      modal.close();
      resetFilters(row.targetBoardId);
      $('#board').focus();
    };
    details.append(open);
  }
  if (modal.open) $('#title').focus({ preventScroll: true });
  else modal.showModal();
  modal.scrollTop = 0;
}
$('#close').onclick = () => $('dialog').close();

function result(row) {
  const item = el('button', null, 'result');
  item.dataset.id = row.id;
  item.setAttribute('aria-haspopup', 'dialog');
  const summary = el('span', null, 'summary');
  summary.append(el('strong', row.label), el('small', row.destination ? 'Opens ' + row.destination : row.phrase));
  if (row.names?.length) summary.append(el('small', row.board));
  item.append(icon(row), summary, el('small', '#' + row.position));
  item.onclick = () => showDetails(row);
  return item;
}
function render() {
  const q = $('#search').value.trim().toLowerCase();
  const exact = byId.get(q);
  const fold = value => food ? value.normalize('NFD').replace(/n\u0303/g, 'ñ')
    .replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/[-‐‑–\s]+/g, ' ').trim() : value;
  const term = fold(q);
  const pool = exact ? [exact] : rows.filter(row => !q ||
    [row.label, row.phrase, row.word, row.board, row.id, row.destination].some(value => value && (value.toLowerCase().includes(q) || (term && fold(value.toLowerCase()).includes(term)))));
  const board = $('#board').value;
  const same = $('#same').checked;
  const hits = pool.filter(r => (!board || r.boardId === board) && (!same || r.same.length));
  $('#broaden').hidden = !q || hits.length === pool.length;
  const count = hits.length === 1 ? '1 entry' : hits.length + ' entries';
  $('#status').textContent = hits.length ? count + (same ? ' sharing an emoji on the same board' : '') :
    'No matches. Try a different word or reset the filters.';
  const groups = [];
  for (const [id, name] of boards) {
    const list = hits.filter(r => r.boardId === id);
    if (!list.length) continue;
    const grid = el('div', null, 'grid');
    grid.append(...list.map(result));
    groups.push(el('h2', name + ' · ' + list.length), grid);
  }
  $('#results').replaceChildren(...groups);
}
function resetFilters(board = '') {
  $('#search').value = '';
  $('#board').value = board;
  $('#same').checked = false;
  render();
}
$('#board').append(new Option('All boards', ''), ...Array.from(boards, ([id, name]) => new Option(name, id)));
$('#search').oninput = render;
$('#same').onchange = render;
$('#board').onchange = render;
$('#reset').onclick = () => { resetFilters(); $('#search').focus(); };
$('#broaden').onclick = () => {
  $('#board').value = '';
  $('#same').checked = false;
  render();
  $('#search').focus();
};
function switchView(browse) {
  $('#practice').setAttribute('aria-pressed', !browse);
  $('#catalog').setAttribute('aria-pressed', browse);
  $('#examples').hidden = browse;
  $('#browse').hidden = !browse;
  if (browse) render();
}
$('#practice').onclick = () => switchView(false);
$('#catalog').onclick = () => switchView(true);
showExample(0);
