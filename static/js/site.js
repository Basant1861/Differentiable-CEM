'use strict';

document.documentElement.classList.add('js');

// Keep every panel in the HTML so the full study is readable without scripts.
function pauseRecordings(container) {
  container.querySelectorAll('video').forEach(video => {
    if (!video.paused) video.pause();
  });
  container.querySelectorAll('iframe[data-youtube-player]').forEach(frame => {
    frame.contentWindow?.postMessage(JSON.stringify({
      event: 'command', func: 'pauseVideo', args: []
    }), 'https://www.youtube-nocookie.com');
  });
}

// Each set of radio buttons controls only the recordings in its own section.
document.querySelectorAll('[data-views]').forEach(group => {
  const views = group.querySelectorAll('.recording-view');
  const controls = group.querySelector('.view-control');
  function updateViews() {
    const selected = controls.querySelector('input:checked').value;
    group.dataset.selectedView = selected;
    views.forEach(view => {
      view.hidden = selected !== 'both' && selected !== view.dataset.kind;
      if (view.hidden) pauseRecordings(view);
    });
  }
  controls.addEventListener('change', updateViews);
  window.addEventListener('pageshow', updateViews);
  updateViews();
});

document.querySelectorAll('[data-tabs]').forEach(group => {
  const tabs = [...group.querySelectorAll('[role="tab"]')];
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  if (!tabs.length || panels.some(panel => !panel)) return;

  function activate(index, focus = false) {
    tabs.forEach((tab, i) => {
      const selected = index === i;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (!selected && !panels[i].hidden) pauseRecordings(panels[i]);
      panels[i].hidden = !selected;
    });
    if (focus) tabs[index].focus();
  }

  function linkedTab() {
    const target = document.getElementById(location.hash.slice(1));
    return panels.findIndex((panel, i) => panel.contains(target) || tabs[i] === target);
  }

  function select(index, focus) {
    const linked = linkedTab();
    activate(index, focus);
    // Keep an existing link to a comparison current when its tab changes.
    if (linked !== -1 && linked !== index) {
      history.replaceState(null, '', '#' + panels[index].id);
    }
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => select(index, false));
    tab.addEventListener('keydown', event => {
      const next = {
        ArrowRight: (index + 1) % tabs.length,
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      select(next, true);
    });
  });
  activate(Math.max(0, linkedTab()));
  window.addEventListener('hashchange', () => {
    const index = linkedTab();
    if (index < 0) return;
    activate(index);
    group.scrollIntoView({ block: 'start' });
  });
});

// Chapter links still open the MP4 at the requested time without JavaScript.
const presentation = document.querySelector('.teaser-player video');
if (presentation) {
  const cover = document.querySelector('.teaser-player .play-cover');
  const chapters = [...document.querySelectorAll('.chapters a[data-time]')];
  function showCover(visible) {
    cover.hidden = !visible;
    presentation.controls = !visible;
  }
  function markChapter() {
    chapters.forEach((link, index) => {
      const next = chapters[index + 1];
      if (!presentation.ended && presentation.currentTime >= Number(link.dataset.time)
          && (!next || presentation.currentTime < Number(next.dataset.time))) {
        link.setAttribute('aria-current', 'time');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }
  function playFrom(seconds) {
    showCover(false);
    presentation.currentTime = seconds;
    presentation.play().catch(() => {
      // Leave native controls available if the browser blocks inline playback.
      presentation.controls = true;
    });
  }
  cover.addEventListener('click', () => {
    playFrom(0);
    presentation.focus({ preventScroll: true });
  });
  chapters.forEach(link => link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return;
    event.preventDefault();
    playFrom(Number(link.dataset.time));
  }));
  presentation.addEventListener('play', () => showCover(false));
  presentation.addEventListener('timeupdate', markChapter);
  presentation.addEventListener('ended', () => {
    markChapter();
    showCover(true);
  });
  showCover(true);
}

document.querySelectorAll('[data-copy]').forEach(button => {
  const originalLabel = button.textContent;
  let resetTimer;
  button.addEventListener('click', async () => {
    window.clearTimeout(resetTimer);
    const target = document.getElementById(button.dataset.copy);
    if (!target) return;
    try {
      let copied = false;
      if (navigator.clipboard && window.isSecureContext) {
        try {
          await navigator.clipboard.writeText(target.textContent);
          copied = true;
        } catch (_) { /* Some local browsers restrict clipboard permissions. */ }
      }
      if (!copied) {
        const textarea = document.createElement('textarea');
        textarea.value = target.textContent;
        textarea.style.cssText = 'position:fixed;left:-9999px;top:0';
        document.body.appendChild(textarea);
        textarea.select();
        copied = document.execCommand('copy');
        textarea.remove();
        if (!copied) throw new Error('Copy unavailable');
      }
      button.textContent = 'Copied';
      button.setAttribute('aria-live', 'polite');
      resetTimer = window.setTimeout(() => { button.textContent = originalLabel; }, 2000);
    } catch (_) {
      const range = document.createRange();
      range.selectNodeContents(target);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      button.textContent = 'Text selected — copy manually';
    }
  });
});

document.querySelectorAll('[data-youtube]').forEach(button => {
  const thumbnail = button.querySelector('img');
  function hideUnavailableImage() {
    thumbnail.hidden = true;
    button.classList.add('no-thumbnail');
  }
  if (thumbnail) {
    thumbnail.addEventListener('error', hideUnavailableImage);
    if (thumbnail.complete && !thumbnail.naturalWidth) hideUnavailableImage();
  }
  button.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return;
    const id = button.dataset.youtube;
    if (!/^[\w-]{11}$/.test(id)) return;
    event.preventDefault();
    const iframe = document.createElement('iframe');
    iframe.dataset.youtubePlayer = id;
    iframe.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&enablejsapi=1';
    iframe.title = button.dataset.title || button.getAttribute('aria-label') || 'Research demonstration';
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.allowFullscreen = true;
    button.replaceWith(iframe);
    iframe.focus();
  });
});

// Show the poster until the first play. Native controls handle playback and seeking.
document.querySelectorAll('.recording-view video, .gallery-view video').forEach(video => {
  const stage = video.parentElement;
  const start = document.createElement('button');
  start.type = 'button';
  start.className = 'recording-start';
  start.setAttribute('aria-label', 'Play ' + video.getAttribute('aria-label'));
  stage.append(start);
  video.controls = false;
  function showControls() {
    start.remove();
    video.controls = true;
  }
  start.addEventListener('click', () => {
    showControls();
    video.focus({ preventScroll: true });
    video.play().catch(() => {
      if (video.error) {
        const open = document.createElement('a');
        open.href = video.querySelector('source').src;
        open.textContent = 'Open the MP4 directly ↗';
        stage.after(open);
      }
    });
  });
  video.addEventListener('play', showControls, { once: true });
});

// Pause off-screen recordings without resetting their playback position.
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting && !entry.target.paused) entry.target.pause();
    });
  }, { threshold: 0 });
  document.querySelectorAll('video').forEach(video => observer.observe(video));
}

// Native project disclosures remain usable when JavaScript is unavailable.
const projectSwitchers = [...document.querySelectorAll('details.project-switcher')];
const navToggle = document.querySelector('button.nav-toggle[aria-controls]');
const sectionNavigation = navToggle
  ? document.getElementById(navToggle.getAttribute('aria-controls'))
  : null;
const mobileNavigation = window.matchMedia('(max-width: 900px)');

function closeProjectSwitchers(restoreFocus = false) {
  projectSwitchers.forEach(switcher => {
    if (!switcher.open) return;
    switcher.open = false;
    if (restoreFocus) switcher.querySelector('summary')?.focus();
  });
}

function setNavigationOpen(open, restoreFocus = false) {
  if (!navToggle || !sectionNavigation) return;
  const expanded = Boolean(open && mobileNavigation.matches);
  document.body.classList.toggle('nav-is-open', expanded);
  navToggle.setAttribute('aria-expanded', String(expanded));
  navToggle.setAttribute('aria-label', expanded ? 'Close section navigation' : 'Open section navigation');
  if (expanded) {
    closeProjectSwitchers();
    sectionNavigation.querySelector('a')?.focus({ preventScroll: true });
  }
  if (restoreFocus) navToggle.focus();
}

if (navToggle && sectionNavigation) {
  setNavigationOpen(false);
  navToggle.addEventListener('click', () => {
    setNavigationOpen(navToggle.getAttribute('aria-expanded') !== 'true');
  });
  sectionNavigation.addEventListener('click', event => {
    if (event.target.closest('a')) setNavigationOpen(false);
  });
  mobileNavigation.addEventListener('change', () => setNavigationOpen(false));
}

projectSwitchers.forEach(switcher => {
  switcher.addEventListener('toggle', () => {
    if (!switcher.open) return;
    setNavigationOpen(false);
    projectSwitchers.forEach(other => { if (other !== switcher) other.open = false; });
  });
  switcher.addEventListener('click', event => {
    if (event.target.closest('a')) switcher.open = false;
  });
});

document.addEventListener('click', event => {
  projectSwitchers.forEach(switcher => {
    if (switcher.open && !switcher.contains(event.target)) switcher.open = false;
  });
  if (sectionNavigation && navToggle && document.body.classList.contains('nav-is-open')
      && !sectionNavigation.contains(event.target) && !navToggle.contains(event.target)) {
    setNavigationOpen(false);
  }
});

document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const menuWasOpen = document.body.classList.contains('nav-is-open');
  closeProjectSwitchers(!menuWasOpen);
  if (menuWasOpen) setNavigationOpen(false, true);
});

// Track reading position without changing the current-project link state.
const sectionLinks = [...document.querySelectorAll('.nav-links a[data-section]')]
  .map(link => {
    const id = link.dataset.section || decodeURIComponent(link.hash.slice(1));
    return { link, section: document.getElementById(id) };
  })
  .filter(item => item.section);
const progressIndicator = document.querySelector('.reading-progress span');
if (progressIndicator) progressIndicator.parentElement.setAttribute('aria-hidden', 'true');

const backToTop = document.createElement('button');
backToTop.type = 'button';
backToTop.className = 'back-to-top';
backToTop.setAttribute('aria-label', 'Back to top');
backToTop.title = 'Back to top';
backToTop.textContent = '↑';
backToTop.hidden = true;
document.body.appendChild(backToTop);
backToTop.addEventListener('click', () => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelector('.brand')?.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: reducedMotion ? 'instant' : 'smooth' });
});

let readingFramePending = false;
function updateReadingPosition() {
  readingFramePending = false;
  const scrollRange = document.documentElement.scrollHeight - window.innerHeight;
  const progress = scrollRange > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollRange)) : 0;
  if (progressIndicator) progressIndicator.style.transform = `scaleX(${progress})`;
  backToTop.hidden = window.scrollY < 600;
  if (!sectionLinks.length) return;
  const headerHeight = document.querySelector('.site-header')?.getBoundingClientRect().height || 0;
  let active = sectionLinks[0];
  sectionLinks.forEach(item => {
    if (item.section.getBoundingClientRect().top <= headerHeight + 36) active = item;
  });
  if (scrollRange > 0 && window.scrollY >= scrollRange - 4) active = sectionLinks[sectionLinks.length - 1];
  sectionLinks.forEach(item => {
    if (item.link.getAttribute('aria-current') === 'page') return;
    if (item === active) item.link.setAttribute('aria-current', 'location');
    else item.link.removeAttribute('aria-current');
  });
}

function scheduleReadingUpdate() {
  if (readingFramePending) return;
  readingFramePending = true;
  window.requestAnimationFrame(updateReadingPosition);
}
window.addEventListener('scroll', scheduleReadingUpdate, { passive: true });
window.addEventListener('resize', scheduleReadingUpdate);
window.addEventListener('load', scheduleReadingUpdate);
if ('ResizeObserver' in window) {
  new ResizeObserver(scheduleReadingUpdate).observe(document.body);
}
updateReadingPosition();

// Figures open at their available resolution; the original stays one link away.
const expandableFigures = [...document.querySelectorAll('.figure-panel')]
  .filter(figure => figure.querySelector('img'));
if (expandableFigures.length) {
  const figureDialog = document.createElement('dialog');
  figureDialog.className = 'figure-dialog';
  figureDialog.id = 'figure-detail-dialog';
  figureDialog.setAttribute('aria-labelledby', 'figure-detail-title');
  figureDialog.innerHTML = `
    <div class="figure-dialog-toolbar">
      <h2 id="figure-detail-title" class="figure-dialog-title">Figure detail</h2>
      <div class="figure-dialog-actions">
        <button type="button" class="figure-dialog-zoom" aria-pressed="false">Zoom in</button>
        <a class="figure-dialog-original" target="_blank" rel="noopener noreferrer">Open original ↗</a>
        <button type="button" class="figure-dialog-close" aria-label="Close expanded figure" autofocus>Close ×</button>
      </div>
    </div>
    <div class="figure-dialog-stage"><img class="figure-dialog-image" alt=""></div>
    <p id="figure-detail-caption" class="figure-dialog-caption"></p>`;

  const supportsDialog = typeof figureDialog.showModal === 'function';
  const expandedImage = figureDialog.querySelector('img');
  const expandedCaption = figureDialog.querySelector('.figure-dialog-caption');
  const originalLink = figureDialog.querySelector('.figure-dialog-original');
  const closeFigure = figureDialog.querySelector('.figure-dialog-close');
  const zoomFigure = figureDialog.querySelector('.figure-dialog-zoom');
  const figureStage = figureDialog.querySelector('.figure-dialog-stage');
  let figureTrigger;

  function setFigureZoom(zoomed) {
    figureStage.classList.toggle('is-zoomed', zoomed);
    zoomFigure.setAttribute('aria-pressed', String(zoomed));
    zoomFigure.textContent = zoomed ? 'Fit to screen' : 'Zoom in';
    figureStage.scrollTo(0, 0);
  }

  if (supportsDialog) {
    document.body.appendChild(figureDialog);
    closeFigure.addEventListener('click', () => figureDialog.close());
    zoomFigure.addEventListener('click', () => {
      setFigureZoom(zoomFigure.getAttribute('aria-pressed') !== 'true');
    });
    figureDialog.addEventListener('click', event => {
      if (event.target !== figureDialog) return;
      const bounds = figureDialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right
          || event.clientY < bounds.top || event.clientY > bounds.bottom) figureDialog.close();
    });
    figureDialog.addEventListener('close', () => {
      document.body.classList.remove('figure-is-open');
      if (figureTrigger?.isConnected) figureTrigger.focus({ preventScroll: true });
    });
  }

  expandableFigures.forEach(figure => {
    const sourceImage = figure.querySelector('img');
    const control = document.createElement(supportsDialog ? 'button' : 'a');
    control.className = 'figure-expand';
    control.textContent = 'Expand ↗';
    control.setAttribute('aria-label', `Expand figure: ${sourceImage.alt || 'research figure'}`);
    const source = () => sourceImage.dataset.fullsize || sourceImage.currentSrc || sourceImage.src;
    figure.classList.add('has-figure-zoom');
    if (supportsDialog) {
      control.type = 'button';
      control.setAttribute('aria-haspopup', 'dialog');
      control.setAttribute('aria-controls', figureDialog.id);
      control.addEventListener('click', () => {
        figureTrigger = control;
        expandedImage.src = source();
        expandedImage.alt = sourceImage.alt;
        expandedImage.width = sourceImage.naturalWidth || sourceImage.width;
        expandedImage.height = sourceImage.naturalHeight || sourceImage.height;
        originalLink.href = source();
        expandedCaption.textContent = figure.querySelector('figcaption')?.textContent.trim() || sourceImage.alt;
        expandedCaption.hidden = !expandedCaption.textContent;
        if (expandedCaption.textContent) figureDialog.setAttribute('aria-describedby', expandedCaption.id);
        else figureDialog.removeAttribute('aria-describedby');
        setFigureZoom(false);
        closeProjectSwitchers();
        setNavigationOpen(false);
        figureDialog.showModal();
        document.body.classList.add('figure-is-open');
        closeFigure.focus();
      });
    } else {
      control.href = source();
      control.target = '_blank';
      control.rel = 'noopener noreferrer';
    }
    sourceImage.addEventListener('click', () => control.click());
    figure.append(control);
  });
}
