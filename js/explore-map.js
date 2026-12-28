(function () {
  "use strict";

  var MOBILE_QUERY = window.matchMedia("(max-width: 899px)");

  function frames() {
    return document.querySelectorAll(".explore-map-frame");
  }

  function setMobileHeight(height) {
    var list = frames();
    for (var i = 0; i < list.length; i += 1) {
      list[i].style.height = height + "px";
    }
  }

  function clearMobileHeight() {
    var list = frames();
    for (var i = 0; i < list.length; i += 1) {
      list[i].style.height = "";
    }
  }

  window.addEventListener("message", function (event) {
    if (event.origin !== window.location.origin) return;
    var data = event.data || {};
    if (data.type !== "lakewood-explore-map-height") return;
    var height = Number(data.height);
    if (!height || height < 240) return;
    if (MOBILE_QUERY.matches) {
      setMobileHeight(Math.ceil(height));
    }
  });

  function syncMode() {
    if (!MOBILE_QUERY.matches) clearMobileHeight();
  }

  if (typeof MOBILE_QUERY.addEventListener === "function") {
    MOBILE_QUERY.addEventListener("change", syncMode);
  } else if (typeof MOBILE_QUERY.addListener === "function") {
    MOBILE_QUERY.addListener(syncMode);
  }

  window.addEventListener("resize", syncMode);
})();
