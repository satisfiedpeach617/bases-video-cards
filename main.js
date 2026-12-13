/*
  oki doki. So this is all the parts that suck to build. 
  Yay me for surviving it.
  maybe don't look or touch any of this cause I kinda just
  slapped things together and prayed. It works, but like...
  fork it, we ball. 
*/

'use strict';

const { Plugin, BasesView, Keymap } = require('obsidian');

const VIEW_TYPE = 'bases-video-cards';
const VIDEO_EXT = new Set(['mp4', 'webm', 'mov', 'm4v', 'ogv', 'ogg']);
const IMAGE_EXT = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'bmp', 'svg']);

class VideoCardsView extends BasesView {
  constructor(controller, parentEl, plugin) {
    super(controller);
    this.type = VIEW_TYPE;
    this.plugin = plugin;
    // native stuff because everything wants to be DIFFICULT. I hate this.
    this.rootEl = parentEl.createDiv({ cls: 'bases-cards-container vc-view' });
    this.observer = null;
    this.observerMode = null;
    // this is enraging me. please just do the playback thing without creating a new <video> element every time. I cry.
    this.videoCache = new Map(); // key key key = src, value = <video> element ehe
    this.lastSignature = null;
  }

  get appRef() {
    return this.app || this.plugin.app;
  }

  readOptions() {
    const cfg = this.config;
    const videoProp = cfg.get('videoProperty');
    const posterProp = cfg.get('posterProperty');
    return {
      videoProp,
      posterProp,
      playMode: cfg.get('playMode') || 'visible',
      fit: cfg.get('fit') || 'cover',
      width: Number(cfg.get('cardSize')) || 200,
      ratio: Number(cfg.get('aspectRatio')) || 0.55,
      showLabels: cfg.get('showLabels') !== false,
      reduceMotion: !!(window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches),
      order: (cfg.getOrder ? cfg.getOrder() : []).filter(
        (p) => p !== videoProp && p !== posterProp
      ),
    };
  }

  // a cheap print of whatever is in the view so I can tell if bs changed 
  // onDataUpdated often; if nothing changed, then don't touch nuthin.
  signature(o, groups) {
    const parts = [JSON.stringify([o.videoProp, o.posterProp, o.playMode, o.fit,
      o.width, o.ratio, o.showLabels, o.order])];
    for (const g of groups) {
      parts.push('#' + (g.hasKey && g.hasKey() ? String(g.key) : ''));
      for (const e of g.entries) {
        parts.push(e.file.path + '|' + (e.file.stat ? e.file.stat.mtime : ''));
      }
    }
    return parts.join('\n');
  }

  onDataUpdated() {
    const o = this.readOptions();
    const groups = (this.data && this.data.groupedData) || [];

    const sig = this.signature(o, groups);
    if (sig === this.lastSignature && this.rootEl.childElementCount > 0) return;
    this.lastSignature = sig;

    this.rootEl.style.setProperty('--vc-card-width', o.width + 'px');
    this.rootEl.style.setProperty('--vc-ratio', String(o.ratio));
    this.rootEl.style.setProperty('--vc-fit', o.fit);

    this.setupObserver(o);

    // rebuild cards, and cry a little inside because this is so much work to do in a single pass.
    const used = new Set();
    this.rootEl.empty();

    for (const group of groups) {
      if (group.hasKey && group.hasKey()) {
        this.rootEl.createDiv({
          cls: 'vc-group-heading',
          text: String(group.key && group.key.toString ? group.key.toString() : group.key),
        });
      }
      const grid = this.rootEl.createDiv({ cls: 'bases-cards-group vc-grid' });
      for (const entry of group.entries) {
        this.renderCard(grid, entry, o, used);
      }
    }

    // this is pmo... cleanup stuff that ain't being used so memory doesnt commit die.
    for (const [src, v] of this.videoCache) {
      if (!used.has(src)) {
        this.destroyVideo(v);
        this.videoCache.delete(src);
      }
    }
  }

  // only play the ones you can actually SEE. i am not melting the computer
  // over 12 videos playing to nobody off screen. i have some decency.
  // key word being some cause AHA bless your cache, babe.
  setupObserver(o) {
    const want = o.playMode === 'visible' && !o.reduceMotion && 'IntersectionObserver' in window
      ? 'visible' : null;
    if (want === this.observerMode && this.observer) {
      this.observer.disconnect();
      return;
    }
    if (this.observer) this.observer.disconnect();
    this.observer = null;
    this.observerMode = want;
    if (want) {
      this.observer = new IntersectionObserver((items) => {
        for (const it of items) {
          const v = it.target;
          if (it.isIntersecting) this.safePlay(v);
          else if (!v.paused) v.pause();
        }
      }, { threshold: 0.25 });
    }
  }

  getVideo(src, posterSrc) {
    let v = this.videoCache.get(src);
    if (!v) {
      v = document.createElement('video');
      v.className = 'vc-video';
      v.muted = true;
      v.loop = true;
      v.playsInline = true;
      v.preload = 'auto';
      v.setAttribute('muted', '');
      v.setAttribute('playsinline', '');
      v.src = src;
      this.videoCache.set(src, v);
    }
    if (posterSrc) v.poster = posterSrc;
    else v.removeAttribute('poster');
    return v;
  }

  renderCard(grid, entry, o, used) {
    const app = this.appRef;
    const card = grid.createDiv({ cls: 'bases-cards-item vc-card' });

    // is the file itself a video? or is it a note pointing at a video?
    // why can't things just be ONE thing. why must everything have layers.
    const ownExt = (entry.file.extension || '').toLowerCase();
    const media = VIDEO_EXT.has(ownExt) || IMAGE_EXT.has(ownExt)
      ? { src: app.vault.getResourcePath(entry.file), ext: ownExt }
      : (o.videoProp ? this.resolveSrc(entry.getValue(o.videoProp), entry) : null);
    const poster = o.posterProp ? this.resolveSrc(entry.getValue(o.posterProp), entry) : null;

    if (media || poster) {
      const cover = card.createDiv({ cls: 'bases-cards-cover vc-cover' });

      if (media && VIDEO_EXT.has(media.ext) && !used.has(media.src)) {
        const v = this.getVideo(media.src, poster && poster.src);
        used.add(media.src);
        cover.appendChild(v);

        if (o.reduceMotion) {
          if (!v.paused) v.pause();
        } else if (o.playMode === 'hover') {
          if (!v.paused) v.pause();
          card.addEventListener('mouseenter', () => this.safePlay(v));
          card.addEventListener('mouseleave', () => v.pause());
        } else if (this.observer) {
          this.observer.observe(v);
        } else {
          this.safePlay(v);
        }
      } else {
        const img = media && IMAGE_EXT.has(media.ext) ? media : poster;
        if (img) cover.createEl('img', { cls: 'vc-image', attr: { src: img.src, alt: '' } });
      }
    }

    for (const prop of o.order) {
      const isTitle = prop === 'file.name' || prop === 'file.basename';
      const row = card.createDiv({
        cls: 'bases-cards-property' + (isTitle ? ' mod-title' : ''),
        attr: { 'data-property': prop },
      });
      if (o.showLabels && !isTitle) {
        row.createDiv({ cls: 'bases-cards-label', text: this.config.getDisplayName(prop) });
      }
      const line = row.createDiv({ cls: 'bases-cards-line' });
      const value = entry.getValue(prop);
      if (value == null) continue;
      // try the fancy native way first, and if has a seizure, just slap
      // the plain text in there. I don't have the gaf attitude to argue atp.
      try {
        if (typeof value.renderTo === 'function' && app.renderContext) {
          value.renderTo(line, app.renderContext);
        } else {
          line.setText(value.toString());
        }
      } catch (e) {
        line.setText(String(value));
      }
    }

    card.addEventListener('click', (evt) => {
      if (evt.target.closest('a')) return;
      app.workspace.getLeaf(Keymap.isModEvent(evt)).openFile(entry.file);
    });
  }

  resolveSrc(value, entry) {
    if (value == null) return null;
    let raw = String(value.toString ? value.toString() : value).trim();
    if (!raw || raw === 'null') return null;

    if (/^(https?:|app:|data:|file:)/i.test(raw)) {
      const m = raw.split(/[?#]/)[0].match(/\.([a-z0-9]+)$/i);
      return { src: raw, ext: m ? m[1].toLowerCase() : '' };
    }

    // regex. i don't want to talk about it. it eats links like [[this]] and
    // ![](this) and spits out a path. do not look at it cause istg it keeps exploding T-T
    // just. this took me 3 days to figure out fml. i fixed it once at 2am. end me. i hate regex.
    const md = raw.match(/^!?\[[^\]]*\]\(([^)]+)\)$/);
    if (md) raw = md[1];
    raw = raw.replace(/^!?\[\[/, '').replace(/\]\]$/, '').split('|')[0].split('#')[0].trim();
    try { raw = decodeURIComponent(raw); } catch (e) { /* keep as is */ }

    const app = this.appRef;
    const file = app.metadataCache.getFirstLinkpathDest(raw, entry.file.path) ||
      (app.vault.getFileByPath ? app.vault.getFileByPath(raw) : app.vault.getAbstractFileByPath(raw));
    if (!file || !file.extension) return null;
    return { src: app.vault.getResourcePath(file), ext: file.extension.toLowerCase() };
  }

  // browser lowk keeps crashing out if a video won't autoplay. I fix.
  safePlay(v) {
    if (!v.paused) return;
    const p = v.play();
    if (p && p.catch) p.catch(() => {});
  }
  // now it catchesthe error and ignores it. like a mature adult. mwahaha.

  // put the video down gently. empty it out so it actually lets go of the
  // file instead of haunting your RAM forever. rest in peace little guy.
  destroyVideo(v) {
    v.pause();
    v.removeAttribute('src');
    v.load();
    v.remove();
  }

  onunload() {
    if (this.observer) this.observer.disconnect();
    this.observer = null;
    for (const v of this.videoCache.values()) this.destroyVideo(v);
    this.videoCache.clear();
  }
}

module.exports = class VideoCardsPlugin extends Plugin {
  async onload() {
    this.registerBasesView(VIEW_TYPE, {
      name: 'Video cards',
      icon: 'lucide-clapperboard',
      factory: (controller, containerEl) => new VideoCardsView(controller, containerEl, this),
      options: () => [
        { type: 'property', key: 'videoProperty', displayName: 'Video property' },
        { type: 'property', key: 'posterProperty', displayName: 'Poster image property' },
        {
          type: 'dropdown', key: 'playMode', displayName: 'Play', default: 'visible',
          options: { visible: 'When on screen', hover: 'On hover' },
        },
        {
          type: 'dropdown', key: 'fit', displayName: 'Cover fit', default: 'cover',
          options: { cover: 'Cover', contain: 'Contain' },
        },
        { type: 'slider', key: 'cardSize', displayName: 'Card size', min: 100, max: 600, step: 10, default: 200 },
        { type: 'slider', key: 'aspectRatio', displayName: 'Cover aspect ratio', min: 0.25, max: 2.5, step: 0.05, default: 0.55 },
        { type: 'toggle', key: 'showLabels', displayName: 'Show property labels', default: true },
      ],
    });
  }
};