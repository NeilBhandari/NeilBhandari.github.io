const root = document.documentElement;
const themeColor = document.querySelector('meta[name="theme-color"]');
let themeFrame = 0;

function updateTheme() {
  themeFrame = 0;
  const threshold = Math.min(110, window.innerHeight * 0.14);
  const tone = window.scrollY >= threshold ? 'dark' : 'light';

  if (root.dataset.tone !== tone) {
    root.dataset.tone = tone;
    themeColor.content = tone === 'dark' ? '#141413' : '#f8f7f4';
  }
}

function queueThemeUpdate() {
  if (!themeFrame) themeFrame = requestAnimationFrame(updateTheme);
}

window.addEventListener('scroll', queueThemeUpdate, { passive: true });
window.addEventListener('resize', queueThemeUpdate);
window.addEventListener('pageshow', queueThemeUpdate);
updateTheme();

const portrait = document.querySelector('.portrait');
let portraitPointer;
let portraitFrame = 0;

function drawPortraitSpotlight() {
  portraitFrame = 0;
  if (!portraitPointer) return;

  const { left, top, width, height } = portrait.getBoundingClientRect();
  const x = portraitPointer.clientX - left;
  const y = portraitPointer.clientY - top;
  const inside = x >= 0 && x <= width && y >= 0 && y <= height;

  if (inside) {
    portrait.style.setProperty('--spot-x', `${x}px`);
    portrait.style.setProperty('--spot-y', `${y}px`);
  }
  portrait.toggleAttribute('data-revealing', inside);
}

function queuePortraitSpotlight() {
  if (portraitPointer && !portraitFrame) portraitFrame = requestAnimationFrame(drawPortraitSpotlight);
}

function movePortraitSpotlight(event) {
  if (!event.isPrimary) return;
  portraitPointer = event;
  queuePortraitSpotlight();
}

function clearPortraitSpotlight(event) {
  if (event && !event.isPrimary) return;
  portraitPointer = undefined;
  portrait.removeAttribute('data-revealing');
}

portrait.addEventListener('pointerenter', movePortraitSpotlight);
portrait.addEventListener('pointermove', movePortraitSpotlight);
portrait.addEventListener('pointerdown', movePortraitSpotlight);
portrait.addEventListener('pointerleave', clearPortraitSpotlight);
portrait.addEventListener('pointercancel', clearPortraitSpotlight);
portrait.addEventListener('pointerup', (event) => {
  if (event.pointerType === 'touch') clearPortraitSpotlight(event);
});
window.addEventListener('scroll', queuePortraitSpotlight, { passive: true });
window.addEventListener('resize', queuePortraitSpotlight);
window.addEventListener('blur', () => clearPortraitSpotlight());

const roles = [
  'Full-Stack Engineer',
  'Venture Capital',
  'Product Developer',
  'Agentic AI',
  'Game Development',
  'Computer Vision',
];

const notebook = document.querySelector('.notebook');
const role = document.querySelector('#role');
const page = document.querySelector('#current-page');
const pageNumber = document.querySelector('#page-number');
const selectedRole = document.querySelector('#selected-role');
const pauseButton = document.querySelector('#pause-pages');
const nextButton = document.querySelector('#next-page');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let paused = reducedMotion.matches;
let notebookVisible = false;
let currentRole = 0;
let timer = 0;
let turningSheet;

function scheduleTurn() {
  window.clearTimeout(timer);
  if (!paused && notebookVisible && !document.hidden) {
    timer = window.setTimeout(() => turnPage(), 3200);
  }
}

function turnPage(announce = false) {
  turningSheet?.remove();

  if (!reducedMotion.matches) {
    const sheet = page.cloneNode(true);
    sheet.removeAttribute('id');
    sheet.querySelector('.role').removeAttribute('id');
    sheet.setAttribute('aria-hidden', 'true');
    sheet.classList.add('turning-page');
    notebook.append(sheet);
    turningSheet = sheet;

    const animation = sheet.animate([
      { transform: 'rotateX(0deg)', opacity: 1, boxShadow: '0 0 0 #0000' },
      { transform: 'rotateX(57deg)', opacity: 1, boxShadow: '0 12px 18px #211d1638', offset: 0.53 },
      { transform: 'rotateX(100deg)', opacity: 0, boxShadow: '0 18px 26px #0000' },
    ], { duration: 630, easing: 'cubic-bezier(.42, 0, .24, 1)' });
    animation.onfinish = () => sheet.remove();
  }

  currentRole = (currentRole + 1) % roles.length;
  role.textContent = roles[currentRole];
  pageNumber.textContent = String(currentRole + 1).padStart(2, '0');

  if (announce) selectedRole.textContent = roles[currentRole];
  scheduleTurn();
}

function updatePlayback() {
  const label = paused ? 'Play automatic page flipping' : 'Pause page flipping';
  pauseButton.toggleAttribute('data-paused', paused);
  pauseButton.setAttribute('aria-label', label);
  pauseButton.title = label;
  scheduleTurn();
}

nextButton.addEventListener('click', () => turnPage(true));
pauseButton.addEventListener('click', () => {
  paused = !paused;
  updatePlayback();
});

reducedMotion.addEventListener('change', () => {
  paused = reducedMotion.matches;
  turningSheet?.remove();
  updatePlayback();
});

new IntersectionObserver(([entry]) => {
  notebookVisible = entry.isIntersecting;
  scheduleTurn();
}, { threshold: 0.4 }).observe(notebook);

document.addEventListener('visibilitychange', scheduleTurn);
notebook.querySelector('.notebook-controls').hidden = false;
updatePlayback();

const recommendations = document.querySelector('.recommendations');
const quotes = Array.from(recommendations.querySelectorAll('.recommendation'));
const people = recommendations.querySelector('.people');
const quoteControls = recommendations.querySelector('.quote-controls');
const [previousQuote, nextQuote] = quoteControls.querySelectorAll('button');
const quotePosition = quoteControls.querySelector('.quote-position');
let currentQuote = -1;
let quoteFrame = 0;

// On phones the pinned header occupies the top of the reading area.
function quoteHeaderHeight() {
  return parseFloat(getComputedStyle(recommendations).getPropertyValue('--compact-height')) || 0;
}

function goToQuote(index) {
  const bounds = quotes[index].getBoundingClientRect();
  const header = quoteHeaderHeight();
  const space = window.innerHeight - header;
  const offset = header + Math.max(0, (space - bounds.height) / 2);
  window.scrollBy({ top: bounds.top - offset, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
}

const peopleButtons = quotes.map((quote, index) => {
  const person = document.createElement('button');
  const name = quote.querySelector('strong').textContent;
  person.type = 'button';
  person.title = name;
  person.setAttribute('aria-label', 'Read the recommendation from ' + name);
  person.append(quote.querySelector('img').cloneNode());
  person.addEventListener('click', () => goToQuote(index));
  people.append(person);
  return person;
});

function selectQuote(index) {
  if (index === currentQuote) return;
  quotes[currentQuote]?.removeAttribute('aria-current');
  peopleButtons[currentQuote]?.removeAttribute('aria-current');
  quotes[index].setAttribute('aria-current', 'true');
  peopleButtons[index].setAttribute('aria-current', 'true');
  quotePosition.textContent = `${String(index + 1).padStart(2, '0')} / ${String(quotes.length).padStart(2, '0')}`;
  previousQuote.disabled = index === 0;
  nextQuote.disabled = index === quotes.length - 1;
  currentQuote = index;
}

function updateQuotes() {
  quoteFrame = 0;
  const bounds = recommendations.getBoundingClientRect();
  if (bounds.top >= window.innerHeight || bounds.bottom <= 0) return;
  const middle = (window.innerHeight + quoteHeaderHeight()) / 2;
  const index = quotes.findIndex(quote => quote.getBoundingClientRect().bottom > middle);
  selectQuote(index < 0 ? quotes.length - 1 : index);
}

function queueQuoteUpdate() {
  if (!quoteFrame) quoteFrame = requestAnimationFrame(updateQuotes);
}

previousQuote.addEventListener('click', () => goToQuote(currentQuote - 1));
nextQuote.addEventListener('click', () => goToQuote(currentQuote + 1));
people.hidden = quoteControls.hidden = false;
selectQuote(0);
window.addEventListener('scroll', queueQuoteUpdate, { passive: true });
window.addEventListener('resize', queueQuoteUpdate);
window.addEventListener('pageshow', queueQuoteUpdate);
updateQuotes();

const story = document.querySelector('.story');
const rail = story.querySelector('.story-rail');
const readout = story.querySelector('.story-readout');
const yearDisplay = readout.querySelector('.story-year');
const period = readout.querySelector('.story-period');
const counter = readout.querySelector('.story-counter');
const milestones = Array.from(story.querySelectorAll('.milestone'));
let currentMilestone = -1;
let storyFrame = 0;

function showYear(year, direction) {
  for (const [position, digit] of [...year].entries()) {
    let slot = yearDisplay.children[position];
    if (!slot) {
      slot = document.createElement('span');
      slot.className = 'story-digit';
      yearDisplay.append(slot);
    }

    const previous = slot.lastElementChild;
    if (previous?.textContent === digit) continue;

    const incoming = document.createElement('span');
    incoming.textContent = digit;
    slot.replaceChildren(incoming);
    if (!previous || reducedMotion.matches) continue;

    slot.prepend(previous);
    const motion = { duration: 460, easing: 'cubic-bezier(.22, .7, .24, 1)' };
    const exit = previous.animate([
      { transform: 'translateY(0)' },
      { transform: `translateY(${-direction * 100}%)` },
    ], motion);
    exit.onfinish = () => previous.remove();
    incoming.animate([
      { transform: `translateY(${direction * 100}%)` },
      { transform: 'translateY(0)' },
    ], motion);
  }
}

function selectMilestone(index) {
  if (currentMilestone === index) return;

  const active = milestones[index];
  const date = active.querySelector('.milestone-date');
  const year = date.querySelector('time').dateTime.slice(0, 4);
  showYear(year, Math.sign(index - currentMilestone));
  period.textContent = date.textContent === year ? active.querySelector('h3').textContent : date.textContent;
  counter.textContent = `${String(index + 1).padStart(2, '0')} / ${String(milestones.length).padStart(2, '0')}`;
  readout.style.setProperty('--progress', (index + 1) / milestones.length);
  milestones[currentMilestone]?.removeAttribute('aria-current');
  active.setAttribute('aria-current', 'step');
  currentMilestone = index;
}

function updateStory() {
  storyFrame = 0;
  const bounds = story.getBoundingClientRect();
  if (bounds.top >= window.innerHeight || bounds.bottom <= 0) return;

  // The rail moves below the compact date panel on narrow screens.
  const track = rail.getBoundingClientRect();
  const marker = track.top + track.height / 2;
  let nearest = 0;
  let distance = Infinity;
  milestones.forEach((milestone, index) => {
    const box = milestone.getBoundingClientRect();
    const delta = Math.abs(box.top + box.height / 2 - marker);
    if (delta < distance) {
      nearest = index;
      distance = delta;
    }
  });

  selectMilestone(nearest);
  if (!reducedMotion.matches) {
    const progress = Math.max(0, -bounds.top) / Math.max(1, bounds.height - window.innerHeight);
    yearDisplay.style.setProperty('--clock-turn', `${progress * 60}deg`);
  }
}

function queueStoryUpdate() {
  if (!storyFrame) storyFrame = requestAnimationFrame(updateStory);
}

// Leave just enough space after the last entry to center it beside the year.
new ResizeObserver(([entry]) => {
  story.style.setProperty('--last-height', entry.borderBoxSize[0].blockSize + 'px');
  queueStoryUpdate();
}).observe(milestones.at(-1), { box: 'border-box' });

selectMilestone(0);
readout.hidden = false;
story.setAttribute('data-ready', '');
window.addEventListener('scroll', queueStoryUpdate, { passive: true });
window.addEventListener('resize', queueStoryUpdate);
window.addEventListener('pageshow', queueStoryUpdate);
updateStory();

const viewer = document.querySelector('.photo-viewer');
const viewerImage = viewer.querySelector('.viewer-image');
const viewerCaption = viewer.querySelector('.viewer-controls p');
const [previousPhoto, nextPhoto] = viewer.querySelectorAll('.viewer-controls button');
let gallery;
let photoIndex;

function showPhoto(index) {
  photoIndex = (index + gallery.length) % gallery.length;
  const link = gallery[photoIndex];
  viewerImage.src = link.href;
  viewerImage.alt = link.querySelector('img')?.alt || link.textContent.trim();
  const single = gallery.length === 1;
  previousPhoto.hidden = nextPhoto.hidden = single;
  viewerCaption.textContent = single ? viewerImage.alt
    : `${viewerImage.alt} ·\u00a0${photoIndex + 1}\u00a0/\u00a0${gallery.length}`;
}

for (const strip of document.querySelectorAll('.story-photos, .award-gallery')) {
  const photos = strip.querySelectorAll('a');
  const size = strip.querySelector('.collection-size');
  if (size) size.textContent = photos.length + ' certificates';
  // Give the library and panther photos the full width of the graduation row.
  if (strip.classList.contains('graduation-photos')) {
    photos[1].dataset.more = photos.length - 2;
    for (const photo of Array.from(photos).slice(2)) photo.hidden = true;
  }

  photos.forEach((photo, index) => {
    photo.setAttribute('aria-haspopup', 'dialog');
    photo.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      gallery = photos;
      showPhoto(index);
      viewer.showModal();
    });
  });
}

viewer.querySelector('.viewer-close').addEventListener('click', () => viewer.close());
viewer.addEventListener('click', (event) => {
  if (event.target === viewer) viewer.close();
});
previousPhoto.addEventListener('click', () => showPhoto(photoIndex - 1));
nextPhoto.addEventListener('click', () => showPhoto(photoIndex + 1));
viewer.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft') showPhoto(photoIndex - 1);
  if (event.key === 'ArrowRight') showPhoto(photoIndex + 1);
});
