(() => {
  const results = document.querySelector("#search-results");
  const lead = document.querySelector("[data-search-results-lead]");
  const cards = results ? [...results.querySelectorAll("[data-search-home]")] : [];

  const readParams = () => {
    const query = new URLSearchParams(window.location.search);
    return {
      arrival: query.get("arrival") || "",
      departure: query.get("departure") || "",
      guests: query.get("adults") || query.get("guests") || "2",
    };
  };

  const checkoutUrl = (rentalId, params) => {
    const url = new URL(`https://checkout.lodgify.com/en/lakewoodreserve/${rentalId}/reservation`);
    if (params.arrival) url.searchParams.set("arrival", params.arrival);
    if (params.departure) url.searchParams.set("departure", params.departure);
    if (params.guests) url.searchParams.set("adults", params.guests);
    return url.toString();
  };

  const showResults = (params) => {
    if (!results) return;
    const guestCount = Number(params.guests) || 2;
    cards.forEach((card) => {
      const maxGuests = Number(card.getAttribute("data-max-guests") || "0");
      const rentalId = card.getAttribute("data-rental-id");
      const book = card.querySelector("[data-search-book]");
      const fits = guestCount <= maxGuests;
      card.hidden = !fits;
      if (book && rentalId) book.setAttribute("href", checkoutUrl(rentalId, params));
    });

    if (lead) {
      const dateCopy =
        params.arrival && params.departure
          ? `${params.arrival} to ${params.departure}`
          : "your selected dates";
      lead.textContent = `Homes that can host ${guestCount} ${guestCount === 1 ? "guest" : "guests"} for ${dateCopy}.`;
    }

    results.hidden = false;
    results.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const params = readParams();
  if (params.arrival || params.departure || new URLSearchParams(window.location.search).has("guests")) {
    if (!new URLSearchParams(window.location.search).has("adults") && params.guests) {
      const next = new URLSearchParams(window.location.search);
      next.set("adults", params.guests);
      const hash = window.location.hash || "#availability";
      window.history.replaceState({}, "", `${window.location.pathname}?${next.toString()}${hash}`);
    }
  }

  document.addEventListener("click", (event) => {
    const link = event.target.closest("a");
    if (!link) return;
    if (!/\/NaN\/reservation/i.test(link.href)) return;
    event.preventDefault();
    const url = new URL(link.href);
    showResults({
      arrival: url.searchParams.get("arrival") || params.arrival,
      departure: url.searchParams.get("departure") || params.departure,
      guests: url.searchParams.get("adults") || params.guests,
    });
  });
})();
