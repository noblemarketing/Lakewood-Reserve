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

  function initSlideshow(root) {
    var manifest = readManifest(root);
    if (!manifest) return;
    var slides = flattenManifest(manifest);
    if (!slides.length) return;

    var label = root.getAttribute("data-gallery-label") || "Property photos";
    var index = 0;
    var loaded = {};

    root.innerHTML =
      '<div class="property-slideshow-stage">' +
      '<button type="button" class="apex-carousel-btn property-slideshow-prev" aria-label="Previous photo">' +
      '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" d="M14 6 8 12l6 6"/></svg>' +
      "</button>" +
      '<figure class="property-slideshow-figure">' +
      '<img class="property-slideshow-image" alt="" width="1600" height="1200" decoding="async" fetchpriority="high">' +
      '<figcaption class="property-slideshow-caption"></figcaption>' +
      "</figure>" +
      '<button type="button" class="apex-carousel-btn property-slideshow-next" aria-label="Next photo">' +
      '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" d="m10 6 6 6-6 6"/></svg>' +
      "</button>" +
      "</div>" +
      '<div class="property-slideshow-thumbs" role="tablist" aria-label="' +
      escapeAttr(label) +
      '"></div>' +
      '<p class="property-slideshow-live sr-only" aria-live="polite"></p>';

    var image = root.querySelector(".property-slideshow-image");
    var caption = root.querySelector(".property-slideshow-caption");
    var live = root.querySelector(".property-slideshow-live");
    var thumbsWrap = root.querySelector(".property-slideshow-thumbs");
    var prevBtn = root.querySelector(".property-slideshow-prev");
    var nextBtn = root.querySelector(".property-slideshow-next");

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
      var thumbImg = btn.querySelector("img");
      thumbImg.addEventListener("error", function () {
        if (thumbImg.dataset.fallback === "1") return;
        thumbImg.dataset.fallback = "1";
        thumbImg.src = slide.src;
      });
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
      loaded[slide.src] = true;
      preload(slides[(index + 1) % slides.length].src);
      preload(slides[(index - 1 + slides.length) % slides.length].src);
    }

    prevBtn.addEventListener("click", function () {
      show(index - 1);
    });
    nextBtn.addEventListener("click", function () {
      show(index + 1);
    });
    thumbsWrap.addEventListener("click", function (e) {
      var btn = e.target.closest(".property-slideshow-thumb");
      if (!btn) return;
      var next = parseInt(btn.dataset.index, 10);
      if (!isNaN(next)) show(next);
    });
    root.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        show(index - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        show(index + 1);
      }
    });

    var touchStartX = null;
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

    root.setAttribute("tabindex", "0");
    root.setAttribute("role", "region");
    root.setAttribute("aria-roledescription", "carousel");
    root.setAttribute("aria-label", label);
    show(0);
  }

  function run() {
    document.querySelectorAll("[data-property-slideshow]").forEach(initSlideshow);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run);
  } else {
    run();
  }
})();
