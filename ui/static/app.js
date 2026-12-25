// The page: reads the controls, decides when to ask for an image, and shows the result.
import { requestImage } from './api.js';
import { cameraFrame, shrink, sizeFor } from './pictures.js';

const LIVE = 512, FULL = 1024, TYPE_PAUSE = 250, SHARPEN_AFTER = 1000, KEEP = 12;
const COPY = {
  text: ['Describe the image', 'A quiet valley at sunrise', 'Start typing. The image follows.'],
  image: ['Describe the change', 'Make it look like a pencil drawing', 'Add an image, then type what to change.'],
  cam: ['Describe the change', 'Turn me into a clay figure', 'Type how your camera picture should change.'],
};
const SUGGESTIONS = {
  text: ['A flamingo reading a book on a dock', 'A wombat at a beach bar', 'A vintage Kyoto travel poster', 'A dragon above a desert ruin'],
  image: ['Make it a pencil drawing', 'Turn it into a watercolor', 'Change it to night', 'Restore this old photo'],
  cam: [],
};
const $ = (s) => document.querySelector(s);
const prompt = $('#rt-prompt'), live = $('#rt-livebox'), video = $('#rt-video');
let started = false, mode = 'text', ratio = 'Auto', seed = 0, refs = [], camera = null, result = null;
let made = [], viewing = null;  // finished 1024 px images, newest first, and the one being looked at
let loaded = false, loading = false, startWhenLoaded = false;
let next = null, running = false, session = 0, timer = null;

const say = (text) => { $('#rt-sync').textContent = text; };
const press = (box, on) => document.querySelectorAll(`${box} button`).forEach((b) => b.setAttribute('aria-pressed', on(b)));

// ---- Showing things ----
function source() {
  if (mode === 'image' && refs.length) return refs[0];
  if (mode === 'cam' && video.videoWidth) return { w: video.videoWidth, h: video.videoHeight };
  return null;
}
function paint() {
  const image = result || (mode === 'image' && refs.length ? refs[0].src : null), cam = mode === 'cam';
  $('#rt-img').hidden = !image;
  if (image) $('#rt-img').src = image;
  $('#rt-img').style.objectFit = result && !viewing ? 'cover' : 'contain';
  video.hidden = !cam;
  $('#rt-pip').hidden = !(cam && result);
  $('#rt-empty').hidden = Boolean(image) || cam;
  $('#rt-empty').textContent = COPY[mode][2];
  $('#rt-meter').hidden = !result;
  $('#manual').hidden = live.checked && !cam;
  $('#rt-stage').classList.toggle('on', live.checked);
  const { width, height } = viewing || sizeFor(ratio, FULL, source());
  $('#rt-app').style.setProperty('--w', width);
  $('#rt-app').style.setProperty('--h', height);
}
function progress(text) {
  $('#rt-prog').hidden = !text;
  $('#rt-prog-txt').textContent = text || '';
}
function fitPrompt() { prompt.classList.toggle('json', prompt.value.trim().startsWith('{')); }

// ---- Asking for images: one at a time, always with the newest settings ----
const ready = () => prompt.value.trim() && (mode !== 'image' || refs.length) && (mode !== 'cam' || video.videoWidth);

function inputImages() {
  if (mode === 'image') return refs.map((r) => r.src);
  return mode === 'cam' ? [cameraFrame(video).src] : [];
}
function ask(tier, manual = false) {
  clearTimeout(timer);
  viewing = null;
  if (!ready()) return;
  if (!next || !next.manual || manual) next = { tier, manual };
  if (!running) drain();
}
async function drain() {
  running = true;
  while (next) {
    const job = next;
    next = null;
    await make(job);
  }
  running = false;
}
async function make({ tier, manual }) {
  if (!ready()) return;
  const mine = session, started = performance.now(), from = { mode, refs: [...refs] };
  let phase = 'Generating';
  const clock = setInterval(() => {
    const s = (performance.now() - started) / 1000;
    if (manual || s > 1.5) { progress(`${phase} · ${s.toFixed(0)} s`); $('#rt-prog-bar').style.width = `${92 * (1 - Math.exp(-s / 20))}%`; }
  }, 200);
  $('#rt-render').disabled = manual;
  if (mode !== 'cam') say('Updating');
  try {
    const settings = { prompt: prompt.value.trim(), ...sizeFor(ratio, tier, source()), seed, images: inputImages() };
    const image = await requestImage(settings, (begun) => { phase = begun ? 'Generating' : 'Waiting for a GPU to start'; });
    if (mine !== session) return;
    result = image.src;
    if (tier === FULL) remember({ ...from, ...settings, src: image.src });
    $('#rt-meter').textContent = `${tier} px · ${image.seconds.toFixed(1)} s`;
    paint();
    say(tier === FULL ? 'Done at 1024 px.' : 'The image updates as you type.');
    if (!next && live.checked) followUp(tier);
  } catch (error) {
    if (mine !== session) return;
    next = null;
    if (mode === 'cam') live.checked = false;  // stop sending frames to a failing endpoint
    paint();
    say(`${error.message}. Change something to try again.`);
  } finally {
    clearInterval(clock); progress(''); $('#rt-render').disabled = false;
  }
}
function followUp(tier) {
  if (mode === 'cam') { if (!document.hidden) timer = setTimeout(() => ask(LIVE), 50); }
  else if (tier === LIVE) timer = setTimeout(() => ask(FULL), SHARPEN_AFTER);
}
function changed() {
  clearTimeout(timer);
  $('#rt-start').disabled = !ready();
  if (started && live.checked) timer = setTimeout(() => ask(LIVE), TYPE_PAUSE);
}
function reset() { session += 1; viewing = null; next = null; clearTimeout(timer); result = null; }

// ---- Images made so far ----
function remember(item) {
  made = [item, ...made].slice(0, KEEP);
  drawMade(item);
}
function drawMade(current) {
  $('#made').replaceChildren(...made.map((item) => {
    const button = document.createElement('button'), img = new Image(), caption = document.createElement('span');
    button.type = 'button'; button.title = item.prompt; button.setAttribute('aria-pressed', item === current);
    img.src = item.src; img.alt = ''; caption.textContent = item.prompt;
    button.append(img, caption);
    button.onclick = () => goBack(item);
    return button;
  }));
}
async function goBack(item) {  // show a finished image with its prompt, without making a new one
  await setMode(item.mode === 'cam' ? 'text' : item.mode);
  reset();
  prompt.value = item.prompt; fitPrompt();
  refs = [...item.refs]; drawSlots();
  seed = item.seed; $('#rt-seed-v').textContent = seed;
  result = item.src; viewing = item;
  $('#rt-meter').textContent = `${FULL} px`;
  paint(); drawMade(item); say('Change the prompt to make a new image from here.');
}

// ---- Controls ----
function begin() {  // leave the start page and open the side-by-side view
  if (started) return;
  started = true;
  $('#rt-app').classList.remove('start');
  paint();
}
function start() {
  if (!ready()) return;
  if (!loaded) { startWhenLoaded = true; return; }
  begin(); ask(LIVE);
}
function modelStatus(text, kind = '') { $('#model').textContent = text; $('#model').className = `status ${kind}`; }
async function loadModel() {  // one tiny image wakes a Serverless worker and proves the model works
  if (loading || loaded) return;
  loading = true;
  $('#rt-app').classList.remove('unloaded');
  prompt.focus();
  const started = performance.now();
  const tick = () => modelStatus(`Loading model · ${Math.floor((performance.now() - started) / 1000)} s. ${startWhenLoaded ? 'Your image starts when it is ready.' : 'You can type while you wait.'}`, 'busy');
  tick();
  const clock = setInterval(tick, 250);
  try {
    await requestImage({ prompt: 'a plain grey square', width: 256, height: 256, seed: 0, images: [] }, () => {});
    loaded = true;
    modelStatus('Model ready', 'ok');
    const cam = $('[data-mode="cam"]');
    cam.disabled = false; cam.title = '';
    if (startWhenLoaded) start();
  } catch (error) {
    startWhenLoaded = false;
    $('#rt-app').classList.add('unloaded');
    $('#load').textContent = 'Try again';
    modelStatus(`The model did not load: ${error.message}.`);
  } finally { clearInterval(clock); loading = false; }
}
function newSeed() { seed = Math.floor(Math.random() * 2147483647); $('#rt-seed-v').textContent = seed; }
function variation() { newSeed(); changed(); }
function generate() {
  if (!ready()) { say(prompt.value.trim() ? 'Add an image first.' : 'Type a prompt first.'); return; }
  if ($('#rt-seedrand').checked) newSeed();
  ask(FULL, true);
}
function drawSuggestions() {  // start page only; the side-by-side view hides them
  $('#suggest').replaceChildren(...SUGGESTIONS[mode].map((text) => {
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = text;
    button.onclick = () => { prompt.value = text; changed(); prompt.focus(); start(); };
    return button;
  }));
}
function drawSlots() {
  const items = refs.map((ref, i) => {
    const slot = document.createElement('div'), img = new Image(), remove = document.createElement('button');
    slot.className = 'slot'; img.src = ref.src; img.alt = `Image ${i + 1}`;
    remove.type = 'button'; remove.textContent = '×'; remove.setAttribute('aria-label', `Remove image ${i + 1}`);
    remove.onclick = () => { refs.splice(i, 1); refsChanged(); };
    slot.append(img, remove);
    return slot;
  });
  if (refs.length < 3) items.push(addButton());
  $('#slots').replaceChildren(...items);
}
function addButton() {
  const add = document.createElement('button');
  add.type = 'button'; add.className = 'add'; add.textContent = 'Add image';
  add.onclick = () => $('#rt-file').click();
  add.ondragover = (e) => { e.preventDefault(); add.classList.add('over'); };
  add.ondragleave = () => add.classList.remove('over');
  add.ondrop = (e) => { e.preventDefault(); addFiles([...e.dataTransfer.files]); };
  return add;
}
function refsChanged() { reset(); drawSlots(); paint(); say(refs.length ? 'Type what to change.' : COPY.image[2]); changed(); }
async function addFiles(files) {
  try {
    for (const file of files.slice(0, 3 - refs.length)) refs.push(await shrink(file));
    refsChanged();
  } catch { drawSlots(); say('That file could not be opened as an image.'); }
}
function stopCamera() {
  if (camera) camera.getTracks().forEach((track) => track.stop());
  camera = null; video.srcObject = null; $('#pipv').srcObject = null;
}
async function startCamera() {
  camera = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 }, audio: false });
  video.srcObject = camera; $('#pipv').srcObject = camera;
  await video.play();
}
async function setMode(wanted) {
  if (wanted === mode) return;
  if (wanted === 'cam') {
    try { await startCamera(); } catch { stopCamera(); say('The camera could not be opened. Allow camera access, then try again.'); return; }
  } else stopCamera();
  mode = wanted;
  reset();
  press('#modes', (b) => b.dataset.mode === mode);
  $('#rt-refs').hidden = mode !== 'image';
  $('#plabel').textContent = COPY[mode][0]; prompt.placeholder = COPY[mode][1];
  drawSlots(); drawSuggestions(); paint(); say(COPY[mode][2]);
  if (mode === 'cam') begin();
  changed();
}

prompt.oninput = () => { fitPrompt(); changed(); };
prompt.onkeydown = (e) => {
  if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
  e.preventDefault();
  if (!started) start();
  else if ($('#manual').hidden) variation(); else generate();
};
live.onchange = () => { next = null; clearTimeout(timer); paint(); say(live.checked ? COPY[mode][2] : 'Live is off. Click Generate when you are ready.'); changed(); };
document.onvisibilitychange = () => { if (mode === 'cam' && !document.hidden) changed(); };
$('#rt-seed').onclick = variation;
$('#load').onclick = loadModel;
$('#rt-start').onclick = start;
$('#rt-render').onclick = generate;
$('#rt-file').onchange = async (e) => { await addFiles([...e.target.files]); e.target.value = ''; };
document.querySelectorAll('#modes button').forEach((b) => { b.onclick = () => setMode(b.dataset.mode); });
document.querySelectorAll('#rt-ratios button').forEach((b) => { b.onclick = () => { ratio = b.dataset.r; press('#rt-ratios', (x) => x === b); paint(); changed(); }; });

prompt.placeholder = COPY.text[1];
drawSlots(); drawSuggestions(); paint(); say(COPY.text[2]);
