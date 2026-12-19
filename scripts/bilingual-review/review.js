const $ = selector => document.querySelector(selector);
const {rows, boards, art, credits} = JSON.parse($('#catalog').textContent);
const byId = new Map(rows.map(row => [row.id, row]));
const words = {
  title: ['Picture review', 'Revisión de pictogramas'],
  intro: ['Compare captions, spoken phrases and message words across 13 boards. Select an entry for a closer look. This private review leaves the app unchanged.',
    'Compara los nombres, las frases habladas y las palabras del mensaje en 13 tableros. Elige una ficha para ver los detalles. Esta revisión privada no modifica la aplicación.'],
  find: ['Search in either language or by ID', 'Buscar en ambos idiomas o por ID'],
  widen: ['Search all entries', 'Buscar en todas las fichas'],
  board: ['Board', 'Tablero'], allBoards: ['All boards', 'Todos los tableros'],
  all: ['All entries', 'Todas'], pilot: ['Picture trial', 'En prueba'], next: ['Next group', 'Próximo grupo'],
  matches: ['Same emoji', 'Mismo emoji'], reuse: ['Possible matches', 'Posibles coincidencias'],
  reset: ['Reset', 'Restablecer'], close: ['Close', 'Cerrar'], position: ['Position', 'Posición'],
  familiar: ['Original', 'Original'], trial: ['Trial', 'Prueba'], sample: ['Sample', 'Muestra'],
  pending: ['Pending', 'Pendiente'], proposed: ['Compare', 'Comparar'],
  opens: ['Opens', 'Abre'], message: ['Message', 'Mensaje'],
  size: ['Picture size', 'Tamaño'], label: ['Button name', 'Nombre del botón'],
  phrase: ['Spoken phrase', 'Frase hablada'], word: ['Message word', 'Palabra del mensaje'],
  result: ['entries', 'fichas'], empty: ['No matches. Change the filters or select Reset.', 'Sin resultados. Cambia los filtros o pulsa Restablecer.'],
  context: ['Same emoji on this board', 'Mismo emoji en este tablero'],
  linked: ['Compare meanings', 'Comparar significados'],
  proposedHint: ['A possible match for review only. No picture has been assigned.', 'Posible coincidencia para revisar. No se ha asignado ningún dibujo.'],
  sampleHint: ['The Drink sample is for comparison only.', 'La muestra de Beber es solo para comparar.'],
  pendingHint: ['The original picture stays in place. No new drawing is assigned.', 'Se mantiene la imagen original. No hay un dibujo nuevo asignado.'],
  trialHint: ['The trial drawing is optional. Both versions keep the same words and position.', 'El dibujo de prueba es opcional. Ambas versiones mantienen las palabras y la posición.'],
  about: ['About this review and image credits', 'Acerca de la revisión y créditos'],
  note: ['Positions start at 1. Original means the catalog emoji or local image without a personal avatar or photo. Emoji vary by device. Same emoji marks next-group entries where another meaning on the board uses the same emoji. Possible matches are proposals to compare with an existing concept. The review records no choices or personal details. Participant feedback is pending.',
    'La primera posición es 1. Original indica el emoji o la imagen local del catálogo sin avatar ni foto personal. Los emojis varían según el dispositivo. Mismo emoji señala fichas del próximo grupo que usan el mismo emoji para otro significado en el mismo tablero. Las posibles coincidencias son propuestas para comparar con un concepto existente. La revisión no registra elecciones ni datos personales. Faltan los comentarios de participantes.'],
};
const descriptions = {
  yes: ['Thumb up', 'Pulgar hacia arriba'],
  no: ['Thumb down', 'Pulgar hacia abajo'],
  'physical-hurt': ['Child holding a sore elbow', 'Niña sujetándose el codo dolorido'],
  help: ['One hand helping another', 'Una mano ayuda a otra'],
  stop: ['Open palm on a red octagon', 'Palma abierta sobre un octágono rojo'],
  more: ['Fingertips touching', 'Puntas de los dedos juntas'],
  wait: ['Hourglass', 'Reloj de arena'],
  done: ['Green check mark in a circle', 'Marca de verificación verde en un círculo'],
  break: ['Child resting on a cushion beside a pause sign', 'Niño descansando en un cojín junto al símbolo de pausa'],
  bathroom: ['Toilet', 'Inodoro'],
  i: ['Child pointing to own chest', 'Niño señalándose el pecho'],
  you: ['Child pointing at the viewer', 'Niño señalando a quien mira'],
  want: ['Child reaching for a ball', 'Niño intentando alcanzar una pelota'],
  go: ['Child walking toward an arrow', 'Niño caminando hacia una flecha'],
  need: ['Two hands holding up a heart', 'Dos manos sostienen un corazón'],
  not: ['Red circle with a diagonal line', 'Círculo rojo con una línea diagonal'],
  'dont-understand': ['Child shrugging beside a question mark', 'Niño encogiéndose de hombros junto a un signo de interrogación'],
  'hurt-feelings': ['Tear and a broken heart', 'Lágrima y corazón roto'],
  'feeling-cold': ['Child shivering next to a snowflake', 'Niño tiritando junto a un copo de nieve'],
  inhaler: ['Blue inhaler', 'Inhalador azul'],
  oxygen: ['Oxygen tank and mask', 'Tanque de oxígeno y mascarilla'],
  'having-a-cold': ['Child using a tissue', 'Niño sonándose la nariz'],
  'hard-to-breathe': ['Child taking short breaths with a hand on the chest', 'Niño con respiración entrecortada y una mano en el pecho'],
  'sample-54': ['Child drinking from a glass', 'Niño bebiendo de un vaso'],
  'default-745': ['Solid red square', 'Cuadrado rojo'],
};
let lang = 0;
let view = 'pilot';
const t = key => words[key][lang];
const fold = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const sets = {
  pilot: rows.filter(r => r.pilot),
  next: rows.filter(r => !r.pilot),
  matches: rows.filter(r => !r.pilot && r.matches.length),
  reuse: rows.filter(r => r.proposed),
  all: rows,
};
const boardsInUse = [...new Set(rows.map(row => row.boardId))];
const languages = ['en','es'];
const nameOf = r => r.text[lang][0];
const languageNode = (tag, value, i) => {
  const n = node(tag, value);
  n.lang = languages[i];
  return n;
};
function node(tag, text, className) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (className) el.className = className;
  return el;
}
function originalOrTrial(row, alternate, captions) {
  const icon = node('span', null, 'icon');
  const key = row.pilot || byId.get(row.proposed)?.pilot || row.proposed;
  const src = alternate ? art[key] : row.current;
  // Cards already have two labels. Describe the pictures when comparing them.
  if (!captions) icon.setAttribute('aria-hidden', 'true');
  else if (alternate || src) {
    icon.setAttribute('role', 'img');
    icon.setAttribute('aria-label', descriptions[alternate ? key : row.id]?.[lang] || nameOf(row));
  }
  if (src) {
    const img = new Image();
    img.alt = '';
    img.src = src;
    icon.append(img);
  } else if (alternate) {
    icon.append(node('span', null, 'drink'));
  } else icon.textContent = row.emoji;
  return icon;
}
function pair(row, captions) {
  const el = node('div', null, 'pair');
  const compare = row.pilot || byId.get(row.proposed)?.pilot || row.proposed === 'sample-54';
  const items = compare ? [false, true] : [false];
  for (const alt of items) {
    const image = originalOrTrial(row, alt, captions);
    if (!captions) el.append(image);
    else {
      const fig = node('figure');
      const kind = !alt ? 'familiar' : row.pilot ? 'trial' : row.proposed === 'sample-54' ? 'sample' : 'proposed';
      fig.append(image, node('figcaption', t(kind)));
      el.append(fig);
    }
  }
  return el;
}
function tile(row) {
  const button = node('button', null, 'tile');
  button.dataset.id = row.id;
  button.setAttribute('aria-haspopup', 'dialog');
  const top = node('span', null, 'tile-top');
  const kind = row.pilot ? 'trial' : row.proposed ? 'proposed' : 'pending';
  top.append(node('span', t(kind), kind), node('small', '#' + (row.order + 1)));
  const alt = languageNode('span', row.text[1-lang][0], 1-lang);
  alt.className = 'alt';
  button.append(top, pair(row, false), node('span', nameOf(row), 'title'), alt);
  if (row.targetBoardId) button.append(node('span', '↗ ' + t('opens') + ' · ' + boards[row.targetBoardId][lang], 'trail'));
  button.onclick = () => show(row);
  return button;
}
function refresh() {
  const board = $('#board').value;
  const query = fold($('#search').value.trim());
  const exact = byId.get(query);
  const matchesQuery = r => exact ? r === exact : !query || [r.id, ...r.text.flat()].some(word => fold(word).includes(query));
  const list = sets[view].filter(r => (!board || r.boardId === board) && matchesQuery(r));
  $('#broaden').hidden = !query || rows.filter(matchesQuery).length === list.length;
  $('#status').textContent = list.length ? list.length + ' / ' + sets[view].length + ' ' + t('result') : t('empty');
  const sections = [];
  for (const id of boardsInUse) {
    const group = list.filter(r => r.boardId === id);
    if (!group.length) continue;
    const section = node('section');
    const grid = node('div', null, 'grid');
    grid.append(...group.map(tile));
    section.append(node('h2', boards[id][lang] + ' · ' + group.length), grid);
    sections.push(section);
  }
  $('#cards').replaceChildren(...sections);
}
function setView(key) {
  view = key;
  for (const b of $('#views').children) b.setAttribute('aria-pressed', b.dataset.view === key);
  refresh();
}
function render() {
  document.documentElement.lang = languages[lang];
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of document.querySelectorAll('[data-lang]')) el.setAttribute('aria-pressed', +el.dataset.lang === lang);
  const board = $('#board').value;
  $('#board').replaceChildren(new Option(t('allBoards'), ''), ...boardsInUse.map(id => new Option(boards[id][lang], id)));
  $('#board').value = board;
  $('#views').replaceChildren(...Object.keys(sets).map(key => {
    const b = node('button', t(key));
    b.dataset.view = key;
    b.append(node('b', sets[key].length));
    b.onclick = () => setView(key);
    return b;
  }));
  setView(view);
}
function show(row) {
  const modal = $('dialog');
  $('#heading').textContent = nameOf(row);
  $('#position').textContent = [boards[row.boardId][lang], t('position') + ' ' + (row.order + 1), row.id].join(' · ');
  $('#details .pair').replaceWith(pair(row, true));
  const info = $('#information');
  const copy = node('div', null, 'copy');
  for (const i of [lang, 1-lang]) {
    const group = node('div');
    group.append(languageNode('h3', i ? 'Español' : 'English', i));
    group.append(node('strong', t('label')), languageNode('span', row.text[i][0], i));
    if (row.targetBoardId) group.append(node('strong', t('opens')), languageNode('span', boards[row.targetBoardId][i], i));
    else for (const [key, n] of [['phrase',1], ['word',2]]) {
      group.append(node('strong', t(key)), languageNode('span', row.text[i][n], i));
    }
    copy.append(group);
  }
  const hint = row.pilot ? 'trialHint' : row.proposed === 'sample-54' ? 'sampleHint' : row.proposed ? 'proposedHint' : 'pendingHint';
  info.replaceChildren(copy, node('p', t(hint)));
  const others = [...new Set([row.proposed, ...row.compare])].filter(id => byId.has(id) && !row.matches.includes(id));
  for (const [kind, ids] of [['context', row.matches], ['linked', others]]) {
    if (!ids.length) continue;
    const links = node('div', null, 'related');
    for (const id of ids) {
      const target = byId.get(id);
      const b = node('button', target.emoji + ' ' + nameOf(target));
      b.dataset.related = id;
      b.append(node('small', [boards[target.boardId][lang], '#' + (target.order + 1), id].join(' · ')));
      b.onclick = () => show(target);
      links.append(b);
    }
    info.append(node('p', t(kind)), links);
  }
  if (!modal.open) modal.showModal();
  else {
    $('#heading').tabIndex = -1;
    $('#heading').focus({preventScroll:true});
  }
  modal.scrollTop = 0;
}
for (const el of document.querySelectorAll('[data-lang]')) el.onclick = () => { lang = +el.dataset.lang; render(); };
for (const el of document.querySelectorAll('[data-size]')) el.onclick = () => {
  for (const b of document.querySelectorAll('[data-size]')) b.setAttribute('aria-pressed', b === el);
  $('dialog').style.setProperty('--edge', el.dataset.size + 'px');
  // Keep the selected button focused. On very short screens the heading
  // scrolls away, leaving the full height available for the comparison.
  const comparison = $('.comparison');
  const header = $('.dialog-top');
  const reserved = getComputedStyle(header).position === 'sticky' ? header.offsetHeight : 0;
  const fits = comparison.offsetHeight + reserved <= $('dialog').clientHeight;
  (fits ? comparison : $('#details .pair')).scrollIntoView({ block: 'nearest' });
};
$('#close').onclick = () => $('dialog').close();
$('#reset').onclick = () => {
  $('#search').value = '';
  searchAll();
};
$('#broaden').onclick = searchAll;
function searchAll() {
  $('#board').value = '';
  setView('all');
  $('#search').focus();
}
$('#search').oninput = refresh;
$('#board').onchange = refresh;
$('#rights').textContent = credits;
render();
