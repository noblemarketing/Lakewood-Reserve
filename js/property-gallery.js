(function () {
  "use strict";

  var ROOM_LABELS = {
    exterior: "Exterior",
    bedroom: "Bedroom",
    bathroom: "Bathroom",
    "living-room": "Living room",
    kitchen: "Kitchen",
    outdoor: "Outdoor space",
    "master-bedroom": "Master bedroom",
    "bunk-room": "Bunk room",
    loft: "Loft",
  };

  var MOSAIC_COUNT = 5;

  function readManifest(root) {
    var id =
      root.getAttribute("data-gallery-manifest-id") ||
      (document.body && document.body.getAttribute("data-gallery-manifest-id")) ||
      "apex-gallery-manifest";
    var el = document.getElementById(id);
    if (!el || !el.textContent.trim()) return null;
    try {
      return JSON.parse(el.textContent);
    } catch (e) {
      return null;
    }
  }

  function flattenManifest(manifest) {
    var slides = [];
    var keys = Object.keys(manifest);
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      var urls = manifest[key];
      if (!urls || !urls.length) continue;
      for (var j = 0; j < urls.length; j++) {
        slides.push({
          src: encodePath(urls[j]),
          thumb: thumbUrl(urls[j]),
          room: ROOM_LABELS[key] || key,
        });
      }
    }
    return slides;
  }

  function encodePath(src) {
    return String(src)
      .split("/")
      .map(function (part, i) {
        return i === 0 ? part : encodeURIComponent(part);
      })
      .join("/");
  }

  function thumbUrl(src) {
    return encodePath(
      String(src)
        .replace("/assets/images/", "/assets/images/thumbs/")
        .replace(/\.(png|webp|jpeg)$/i, ".jpg")
    );
  }

  function escapeAttr(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;");
  }

  function preload(src) {
    if (!src) return;
    var img = new Image();
    img.decoding = "async";
    img.src = src;
  }

  function pickMosaicIndexes(slides) {
    var indexes = [];
    var usedRooms = {};
    var i;
    if (!slides.length) return indexes;
    indexes.push(0);
    usedRooms[slides[0].room] = true;
    for (i = 1; i < slides.length && indexes.length < MOSAIC_COUNT; i++) {
      if (!usedRooms[slides[i].room]) {
        indexes.push(i);
        usedRooms[slides[i].room] = true;
      }
    }
    for (i = 1; i < slides.length && indexes.length < MOSAIC_COUNT; i++) {
      if (indexes.indexOf(i) === -1) indexes.push(i);
    }
    return indexes;
  }

  function bindThumbFallback(img, fullSrc) {
    img.addEventListener("error", function () {
      if (img.dataset.fallback === "1") return;
      img.dataset.fallback = "1";
      img.src = fullSrc;
    });
  }

  function initGallery(root) {
    var manifest = readManifest(root);
    if (!manifest) return;
    var slides = flattenManifest(manifest);
    if (!slides.length) return;

    var label = root.getAttribute("data-gallery-label") || "Property photos";
    var mosaicIndexes = pickMosaicIndexes(slides);
    var index = 0;
    var lightboxOpen = false;
    var lastFocus = null;
    var touchStartX = null;

    var mosaicHtml =
      '<div class="property-mosaic" role="group" aria-label="' +
      escapeAttr(label) +
      ' photos">';

    mosaicIndexes.forEach(function (slideIndex, mosaicPos) {
      var slide = slides[slideIndex];
      var isHero = mosaicPos === 0;
      var isLast = mosaicPos === mosaicIndexes.length - 1;
      mosaicHtml +=
        '<button type="button" class="property-mosaic-tile' +
        (isHero ? " property-mosaic-tile--hero" : "") +
        (isLast ? " property-mosaic-tile--last" : "") +
        '" data-index="' +
        slideIndex +
        '" aria-label="View ' +
        escapeAttr(slide.room.toLowerCase()) +
        " photo " +
        (slideIndex + 1) +
        " of " +
        slides.length +
        '">' +
        '<img src="' +
        escapeAttr(slide.src) +
        '" alt="' +
        escapeAttr(label + " — " + slide.room) +
        '" width="' +
        (isHero ? "1600" : "800") +
        '" height="' +
        (isHero ? "1200" : "600") +
        '" decoding="async"' +
        (isHero ? ' fetchpriority="high"' : ' loading="lazy"') +
        ">";
      if (isLast) {
        mosaicHtml +=
          '<span class="property-mosaic-all">' +
          '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
          '<rect x="3" y="3" width="7" height="7" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.7"/>' +
          '<rect x="14" y="3" width="7" height="7" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.7"/>' +
          '<rect x="3" y="14" width="7" height="7" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.7"/>' +
          '<rect x="14" y="14" width="7" height="7" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.7"/>' +
          "</svg>" +
          "See all " +
          slides.length +
          " photos</span>";
      }
      mosaicHtml += "</button>";
    });

    mosaicHtml += "</div>";
    root.innerHTML = mosaicHtml;
    root.classList.add("property-gallery");

    var lightbox = document.createElement("div");
    lightbox.className = "property-gallery-lightbox";
    lightbox.hidden = true;
    lightbox.setAttribute("role", "dialog");
    lightbox.setAttribute("aria-modal", "true");
    lightbox.setAttribute("aria-label", label + " photo gallery");
    lightbox.innerHTML =
      '<div class="property-gallery-lightbox-backdrop" data-gallery-close></div>' +
      '<div class="property-gallery-lightbox-panel">' +
      '<button type="button" class="property-gallery-lightbox-close" aria-label="Close gallery">' +
      '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" d="M6 6l12 12M18 6 6 18"/></svg>' +
      "</button>" +
      '<div class="property-slideshow-stage">' +
      '<button type="button" class="apex-carousel-btn property-slideshow-prev" aria-label="Previous photo">' +
      '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" d="M14 6 8 12l6 6"/></svg>' +
      "</button>" +
      '<figure class="property-slideshow-figure">' +
      '<img class="property-slideshow-image" alt="" width="1600" height="1200" decoding="async">' +
      '<figcaption class="property-slideshow-caption"></figcaption>' +
      "</figure>" +
      '<button type="button" class="apex-carousel-btn property-slideshow-next" aria-label="Next photo">' +
      '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" d="m10 6 6 6-6 6"/></svg>' +
      "</button>" +
      "</div>" +
      '<div class="property-slideshow-thumbs" role="tablist" aria-label="' +
      escapeAttr(label) +
      '"></div>' +
      '<p class="property-slideshow-live sr-only" aria-live="polite"></p>' +
      "</div>";
    document.body.appendChild(lightbox);

    var image = lightbox.querySelector(".property-slideshow-image");
    var caption = lightbox.querySelector(".property-slideshow-caption");
    var live = lightbox.querySelector(".property-slideshow-live");
    var thumbsWrap = lightbox.querySelector(".property-slideshow-thumbs");
    var prevBtn = lightbox.querySelector(".property-slideshow-prev");
    var nextBtn = lightbox.querySelector(".property-slideshow-next");
    var closeBtn = lightbox.querySelector(".property-gallery-lightbox-close");

    slides.forEach(function (slide, i) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "property-slideshow-thumb" + (i === 0 ? " is-active" : "");
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", i === 0 ? "true" : "false");
      btn.setAttribute("aria-label", slide.room + " photo " + (i + 1));
      btn.dataset.index = String(i);
      btn.innerHTML =
        '<img src="' +
        escapeAttr(slide.thumb) +
        '" alt="" width="160" height="120" loading="eager" decoding="async">';
      bindThumbFallback(btn.querySelector("img"), slide.src);
      thumbsWrap.appendChild(btn);
    });

    function setActiveThumb() {
      var buttons = thumbsWrap.querySelectorAll(".property-slideshow-thumb");
      for (var i = 0; i < buttons.length; i++) {
        var on = i === index;
        buttons[i].classList.toggle("is-active", on);
        buttons[i].setAttribute("aria-selected", on ? "true" : "false");
      }
      var active = buttons[index];
      if (active && active.scrollIntoView) {
        active.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      }
    }

    function show(nextIndex) {
      index = (nextIndex + slides.length) % slides.length;
      var slide = slides[index];
      image.src = slide.src;
      image.alt = label + " — " + slide.room + " — photo " + (index + 1) + " of " + slides.length;
      caption.textContent = slide.room + " · " + (index + 1) + " / " + slides.length;
      live.textContent = caption.textContent;
      setActiveThumb();
      preload(slides[(index + 1) % slides.length].src);
      preload(slides[(index - 1 + slides.length) % slides.length].src);
    }

    function openLightbox(startIndex) {
      lastFocus = document.activeElement;
      lightboxOpen = true;
      lightbox.hidden = false;
      document.body.classList.add("property-gallery-open");
      show(startIndex);
      closeBtn.focus();
    }

    function closeLightbox() {
      if (!lightboxOpen) return;
      lightboxOpen = false;
      lightbox.hidden = true;
      document.body.classList.remove("property-gallery-open");
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }

    root.addEventListener("click", function (e) {
      var tile = e.target.closest(".property-mosaic-tile");
      if (!tile) return;
      var next = parseInt(tile.dataset.index, 10);
      openLightbox(isNaN(next) ? 0 : next);
    });

    prevBtn.addEventListener("click", function () {
      show(index - 1);
    });
    nextBtn.addEventListener("click", function () {
      show(index + 1);
    });
    closeBtn.addEventListener("click", closeLightbox);
    lightbox.addEventListener("click", function (e) {
      if (e.target.closest("[data-gallery-close]")) closeLightbox();
    });
    thumbsWrap.addEventListener("click", function (e) {
      var btn = e.target.closest(".property-slideshow-thumb");
      if (!btn) return;
      var next = parseInt(btn.dataset.index, 10);
      if (!isNaN(next)) show(next);
    });

    document.addEventListener("keydown", function (e) {
      if (!lightboxOpen) return;
      if (e.key === "Escape") {
        e.preventDefault();
        closeLightbox();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        show(index - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        show(index + 1);
      } else if (e.key === "Tab") {
        var focusable = lightbox.querySelectorAll("button");
        if (!focusable.length) return;
        var first = focusable[0];
        var last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });

    image.addEventListener(
      "touchstart",
      function (e) {
        if (!e.changedTouches.length) return;
        touchStartX = e.changedTouches[0].clientX;
      },
      { passive: true }
    );
    image.addEventListener(
      "touchend",
      function (e) {
        if (touchStartX == null || !e.changedTouches.length) return;
        var dx = e.changedTouches[0].clientX - touchStartX;
        touchStartX = null;
        if (Math.abs(dx) < 40) return;
        if (dx > 0) show(index - 1);
        else show(index + 1);
      },
      { passive: true }
    );
  }

  function run() {
    document.querySelectorAll("[data-property-slideshow]").forEach(initGallery);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run);
  } else {
    run();
  }
})();
