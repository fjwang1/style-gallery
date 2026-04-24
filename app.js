(() => {
  const library = window.STYLE_LIBRARY;

  const els = {
    grid: document.getElementById("styleGrid"),
    search: document.getElementById("searchInput"),
    stats: document.getElementById("libraryStats"),
    dialog: document.getElementById("styleDialog"),
    close: document.getElementById("closeDialogButton"),
    prev: document.getElementById("prevImageButton"),
    next: document.getElementById("nextImageButton"),
    frame: document.getElementById("activeFrame"),
    fitBox: document.getElementById("imageFitBox"),
    image: document.getElementById("activeImage"),
    caption: document.getElementById("activeCaption"),
    counter: document.getElementById("activeCounter"),
    filmstrip: document.getElementById("filmstrip"),
    title: document.getElementById("dialogTitle"),
    promptBox: document.getElementById("promptBox"),
    copyPrompt: document.getElementById("copyPromptButton"),
    toast: document.getElementById("toast")
  };

  const state = {
    activeStyle: null,
    imageIndex: 0,
    touchStartX: null,
    toastTimer: null
  };

  if (!library || !Array.isArray(library.styles)) {
    els.grid.innerHTML = '<div class="empty-state">没有找到风格数据。</div>';
    return;
  }

  const styleById = new Map(library.styles.map((style) => [style.id, style]));

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function normalize(value) {
    return String(value).trim().toLowerCase();
  }

  function styleSearchText(style) {
    const tags = style.tags || [];
    const visualDna = style.visualDna ? Object.values(style.visualDna).flat() : [];
    return normalize(
      [
        style.name,
        style.summary,
        style.folderName,
        tags.join(" "),
        visualDna.join(" ")
      ].join(" ")
    );
  }

  function renderCards(styles) {
    els.grid.innerHTML = "";

    if (!styles.length) {
      els.grid.innerHTML = '<div class="empty-state">没有匹配的风格。</div>';
      return;
    }

    const fragment = document.createDocumentFragment();
    styles.forEach((style) => {
      const size = getDisplaySize(style);
      const card = document.createElement("article");
      card.className = "style-card";
      card.style.setProperty("--cover-aspect", `${size.width} / ${size.height}`);
      card.innerHTML = `
        <button class="card-button" type="button" aria-label="打开 ${escapeHtml(style.name)}">
          <div class="cover-wrap">
            <img src="${escapeHtml(style.cover)}" alt="${escapeHtml(style.name)} 封面" loading="lazy" />
            <span class="card-badge">Style ${String(style.number).padStart(2, "0")}</span>
          </div>
          <div class="card-body">
            <h2>${escapeHtml(style.name)}</h2>
            <p>${escapeHtml(style.summary)}</p>
          </div>
        </button>
      `;
      card.querySelector("button").addEventListener("click", () => openStyle(style.id, 0));
      fragment.append(card);
    });

    els.grid.append(fragment);
  }

  function renderStats(styles) {
    const imageCount = styles.reduce((sum, style) => sum + style.images.length, 0);
    els.stats.textContent = `${styles.length} 个风格 · ${imageCount} 张图`;
  }

  function filterStyles() {
    const query = normalize(els.search.value);
    const styles = query
      ? library.styles.filter((style) => styleSearchText(style).includes(query))
      : library.styles;
    renderCards(styles);
    renderStats(styles);
  }

  function openStyle(styleId, imageIndex = 0) {
    const style = styleById.get(styleId);
    if (!style) return;

    state.activeStyle = style;
    state.imageIndex = clampImageIndex(imageIndex, style);
    applyDisplaySize(style);

    els.title.textContent = style.name;
    els.promptBox.textContent = style.prompt.general;
    renderFilmstrip(style);
    setActiveImage(state.imageIndex, false);

    if (!els.dialog.open) {
      els.dialog.showModal();
    }
    requestAnimationFrame(fitActiveImage);
    writeHash(style.id, state.imageIndex);
  }

  function clampImageIndex(index, style = state.activeStyle) {
    if (!style) return 0;
    const parsed = Number.parseInt(index, 10);
    if (!Number.isFinite(parsed)) return 0;
    return Math.min(Math.max(parsed, 0), style.images.length - 1);
  }

  function getDisplaySize(style) {
    const firstImage = style.images[0] || {};
    return {
      width: style.displaySize?.width || firstImage.width || 1,
      height: style.displaySize?.height || firstImage.height || 1
    };
  }

  function applyDisplaySize(style) {
    const size = getDisplaySize(style);
    els.dialog.style.setProperty("--style-aspect", `${size.width} / ${size.height}`);
    els.dialog.style.setProperty("--style-ratio", String(size.width / size.height));
  }

  function fitActiveImage() {
    const style = state.activeStyle;
    if (!style || !els.dialog.open) return;

    const size = getDisplaySize(style);
    const ratio = size.width / size.height;
    const frameStyle = getComputedStyle(els.frame);
    const paddingX = Number.parseFloat(frameStyle.paddingLeft) + Number.parseFloat(frameStyle.paddingRight);
    const paddingY = Number.parseFloat(frameStyle.paddingTop) + Number.parseFloat(frameStyle.paddingBottom);
    const captionHeight = els.frame.querySelector("figcaption").getBoundingClientRect().height;
    const gap = Number.parseFloat(frameStyle.rowGap || frameStyle.gap) || 0;
    const availableWidth = Math.max(0, els.frame.clientWidth - paddingX);
    const availableHeight = Math.max(0, els.frame.clientHeight - paddingY - captionHeight - gap);

    if (!availableWidth || !availableHeight || !ratio) return;

    let width = availableWidth;
    let height = width / ratio;
    if (height > availableHeight) {
      height = availableHeight;
      width = height * ratio;
    }

    els.fitBox.style.width = `${Math.floor(width)}px`;
    els.fitBox.style.height = `${Math.floor(height)}px`;
  }

  function renderFilmstrip(style) {
    els.filmstrip.innerHTML = "";
    const fragment = document.createDocumentFragment();
    style.images.forEach((image, index) => {
      const button = document.createElement("button");
      button.className = "thumb-button";
      button.type = "button";
      button.setAttribute("aria-label", `查看 ${image.caption}`);
      button.innerHTML = `<img src="${escapeHtml(image.src)}" alt="${escapeHtml(image.caption)}" loading="lazy" />`;
      button.addEventListener("click", () => setActiveImage(index));
      fragment.append(button);
    });
    els.filmstrip.append(fragment);
  }

  function setActiveImage(index, shouldUpdateHash = true) {
    const style = state.activeStyle;
    if (!style) return;

    state.imageIndex = clampImageIndex(index, style);
    const image = style.images[state.imageIndex];

    els.image.src = image.src;
    els.image.alt = `${style.name} - ${image.caption}`;
    els.caption.textContent = image.caption;
    els.counter.textContent = `${state.imageIndex + 1} / ${style.images.length}`;
    fitActiveImage();

    [...els.filmstrip.querySelectorAll(".thumb-button")].forEach((button, buttonIndex) => {
      button.classList.toggle("is-active", buttonIndex === state.imageIndex);
      button.setAttribute("aria-current", buttonIndex === state.imageIndex ? "true" : "false");
    });

    if (shouldUpdateHash) {
      writeHash(style.id, state.imageIndex);
    }
  }

  function moveImage(delta) {
    const style = state.activeStyle;
    if (!style) return;
    const nextIndex = (state.imageIndex + delta + style.images.length) % style.images.length;
    setActiveImage(nextIndex);
  }

  async function copyText(value, message) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        fallbackCopy(value);
      }
      showToast(message);
    } catch (_error) {
      fallbackCopy(value);
      showToast(message);
    }
  }

  function fallbackCopy(value) {
    const textarea = document.createElement("textarea");
    textarea.value = value;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";
    document.body.append(textarea);
    textarea.select();
    document.execCommand("copy");
    textarea.remove();
  }

  function showToast(message) {
    window.clearTimeout(state.toastTimer);
    els.toast.textContent = message;
    els.toast.classList.add("is-visible");
    state.toastTimer = window.setTimeout(() => {
      els.toast.classList.remove("is-visible");
    }, 1800);
  }

  function writeHash(styleId, imageIndex) {
    const hash = `style=${encodeURIComponent(styleId)}&image=${imageIndex + 1}`;
    history.replaceState(null, "", `${location.pathname}${location.search}#${hash}`);
  }

  function clearHash() {
    history.replaceState(null, "", `${location.pathname}${location.search}`);
  }

  function openFromHash() {
    if (!location.hash) return;
    const params = new URLSearchParams(location.hash.slice(1));
    const styleId = params.get("style");
    const image = Number.parseInt(params.get("image") || "1", 10) - 1;
    if (styleId && styleById.has(styleId)) {
      openStyle(styleId, image);
    }
  }

  els.search.addEventListener("input", filterStyles);
  els.close.addEventListener("click", () => els.dialog.close());
  els.prev.addEventListener("click", () => moveImage(-1));
  els.next.addEventListener("click", () => moveImage(1));
  els.copyPrompt.addEventListener("click", () => {
    if (state.activeStyle) {
      copyText(state.activeStyle.prompt.general, "提示词已复制");
    }
  });
  els.dialog.addEventListener("close", clearHash);
  els.dialog.addEventListener("cancel", clearHash);
  els.dialog.addEventListener("click", (event) => {
    if (event.target === els.dialog) {
      els.dialog.close();
    }
  });
  els.dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      moveImage(-1);
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      moveImage(1);
    }
  });
  els.dialog.addEventListener("pointerdown", (event) => {
    state.touchStartX = event.clientX;
  });
  els.dialog.addEventListener("pointerup", (event) => {
    if (state.touchStartX === null) return;
    const delta = event.clientX - state.touchStartX;
    state.touchStartX = null;
    if (Math.abs(delta) < 48) return;
    moveImage(delta > 0 ? -1 : 1);
  });
  window.addEventListener("hashchange", openFromHash);
  window.addEventListener("resize", fitActiveImage);

  filterStyles();
  openFromHash();
})();
