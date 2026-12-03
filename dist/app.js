const airports = {
  DLA: "Douala",
  NSI: "Yaoundé",
  CDG: "Paris Charles de Gaulle",
  ORY: "Paris Orly",
  DXB: "Dubai",
  LHR: "London Heathrow",
  LGW: "London Gatwick",
  IST: "Istanbul",
  CMN: "Casablanca",
  BRU: "Brussels",
  ADD: "Addis Ababa",
  NBO: "Nairobi",
  LOS: "Lagos",
  ABV: "Abuja",
  ABJ: "Abidjan",
  ACC: "Accra",
  DSS: "Dakar",
  JNB: "Johannesburg",
  CPT: "Cape Town",
  CAI: "Cairo",
  DOH: "Doha",
  JFK: "New York JFK",
  EWR: "Newark",
  YUL: "Montréal",
  YYZ: "Toronto",
  IAD: "Washington Dulles",
  AMS: "Amsterdam",
  FRA: "Frankfurt",
};

function airportLabel(code) {
  return `${airports[code]} (${code})`;
}

const airportList = document.getElementById("airports");
for (const code of Object.keys(airports)) {
  const option = document.createElement("option");
  option.value = airportLabel(code);
  airportList.append(option);
}

function routeLocation(value) {
  const name = value.trim();
  return Object.hasOwn(airports, name.toUpperCase()) ? airportLabel(name.toUpperCase()) : name;
}

function routeKey(value) {
  const label = routeLocation(value).toLocaleLowerCase("en");
  return label.replace(/\s*\([a-z]{3}\)$/, "").replace(/\s+/g, " ");
}

function localDateValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });

function displayDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return dateFormat.format(new Date(year, month - 1, day));
}

const tabs = [document.getElementById("tab-booking"), document.getElementById("tab-tracking")];

function activateTab(tab, { focus = false, scroll = false } = {}) {
  for (const candidate of tabs) {
    const active = candidate === tab;
    candidate.setAttribute("aria-selected", String(active));
    candidate.tabIndex = active ? 0 : -1;
    document.getElementById(candidate.getAttribute("aria-controls")).hidden = !active;
  }
  if (scroll) tab.closest('[role="tablist"]').scrollIntoView({ block: "nearest" });
  if (focus) tab.focus({ preventScroll: true });
}

for (const [index, tab] of tabs.entries()) {
  tab.addEventListener("click", () => activateTab(tab));
  tab.addEventListener("keydown", (event) => {
    const targets = {
      ArrowLeft: tabs[(index + tabs.length - 1) % tabs.length],
      ArrowRight: tabs[(index + 1) % tabs.length],
      Home: tabs[0],
      End: tabs[tabs.length - 1],
    };
    if (!Object.hasOwn(targets, event.key)) return;
    event.preventDefault();
    activateTab(targets[event.key], { focus: true });
  });
}

for (const link of document.querySelectorAll('[data-tab="booking"], [data-tab="tracking"]')) {
  if (tabs.includes(link)) continue;
  link.addEventListener("click", (event) => {
    event.preventDefault();
    activateTab(document.getElementById(`tab-${link.dataset.tab}`), { focus: true, scroll: true });
  });
}

const booking = document.getElementById("booking-form");
const { origin, destination, depart, returnDate, tripType, travelers, cabin } = booking.elements;
const returnField = document.getElementById("return-field");
const quoteDialog = document.getElementById("quote-dialog");
const quoteRoute = document.getElementById("quote-route");
const quoteDetail = document.getElementById("quote-detail");
const quoteContactForm = document.getElementById("quote-contact-form");
const inquiryForm = document.getElementById("inquiry-form");
let quoteRequest;

function clearEmailDraft(form) {
  const draftLink = form.querySelector("[data-email-draft]");
  draftLink.hidden = true;
  draftLink.removeAttribute("href");
}

function openEmailDraft(form, recipient, subject, details) {
  const { fullName, email, phone, message } = form.elements;
  fullName.setCustomValidity(fullName.value.trim() ? "" : "Enter your name.");
  if (message) message.setCustomValidity(message.value.trim() ? "" : "Enter a message.");
  if (!form.reportValidity()) return;

  const phoneNumber = phone.value.trim();
  const body = [
    ...details,
    "",
    `Name: ${fullName.value.trim()}`,
    `Reply email: ${email.value.trim()}`,
    ...(phoneNumber ? [`Phone: ${phoneNumber}`] : []),
  ].join("\r\n");
  const draftLink = form.querySelector("[data-email-draft]");
  draftLink.href = `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  draftLink.hidden = false;
  draftLink.click();
}

for (const form of [quoteContactForm, inquiryForm]) {
  form.addEventListener("input", (event) => {
    if (event.target.name === "fullName" || event.target.name === "message") {
      event.target.setCustomValidity("");
    }
    clearEmailDraft(form);
  });
}

function updateBookingDates() {
  const today = localDateValue();
  const roundTrip = tripType.value === "roundtrip";
  depart.min = today;
  returnDate.min = depart.value || today;
  returnField.hidden = !roundTrip;
  returnDate.disabled = !roundTrip;
  returnDate.required = roundTrip;
}

function clearRouteValidity() {
  origin.setCustomValidity("");
  destination.setCustomValidity("");
}

updateBookingDates();
for (const radio of tripType) radio.addEventListener("change", updateBookingDates);
depart.addEventListener("change", updateBookingDates);
origin.addEventListener("input", clearRouteValidity);
destination.addEventListener("input", clearRouteValidity);

document.getElementById("swap-route").addEventListener("click", () => {
  [origin.value, destination.value] = [destination.value, origin.value];
  clearRouteValidity();
});

for (const link of document.querySelectorAll("[data-airport]")) {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    activateTab(tabs[0], { scroll: true });
    if (!origin.value.trim()) origin.value = airportLabel("DLA");
    destination.value = routeLocation(link.dataset.airport);
    clearRouteValidity();
    const nextField = routeKey(origin.value) === routeKey(destination.value) ? origin : depart;
    nextField.focus({ preventScroll: true });
  });
}

booking.addEventListener("submit", (event) => {
  event.preventDefault();
  clearRouteValidity();
  updateBookingDates();

  const from = routeLocation(origin.value);
  const to = routeLocation(destination.value);
  if (!from) origin.setCustomValidity("Enter your departure city or airport.");
  if (!to) destination.setCustomValidity("Enter your destination city or airport.");
  if (from && to && routeKey(from) === routeKey(to)) {
    destination.setCustomValidity("Choose a destination other than your departure point.");
  }
  if (!booking.reportValidity()) return;

  const isRoundTrip = tripType.value === "roundtrip";
  const passengerLabel = travelers.selectedOptions[0].textContent.trim();
  const cabinLabel = cabin.selectedOptions[0].textContent.trim();
  const outbound = displayDate(depart.value);
  const inbound = isRoundTrip ? displayDate(returnDate.value) : "";
  const route = `${from} to ${to}`;
  quoteRequest = {
    subject: `Flight quote request: ${route}`,
    details: [
      "Hello Global Travel Wings, I'd like a flight quote for this trip.",
      "",
      `Route: ${route}`,
      `Trip: ${isRoundTrip ? "Round trip" : "One way"}`,
      `Departure: ${outbound}`,
      ...(inbound ? [`Return: ${inbound}`] : []),
      `Travelers: ${passengerLabel}`,
      `Cabin: ${cabinLabel}`,
    ],
  };

  quoteRoute.textContent = route;
  quoteDetail.textContent = [outbound, inbound, passengerLabel, cabinLabel].filter(Boolean).join(" · ");
  clearEmailDraft(quoteContactForm);
  quoteDialog.showModal();
});

quoteContactForm.addEventListener("submit", (event) => {
  event.preventDefault();
  openEmailDraft(quoteContactForm, quoteDialog.dataset.email, quoteRequest.subject, quoteRequest.details);
});

document.getElementById("quote-close").addEventListener("click", () => quoteDialog.close());

inquiryForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const { subject, message } = inquiryForm.elements;
  openEmailDraft(inquiryForm, inquiryForm.dataset.email, subject.value, [message.value.trim()]);
});

for (const link of document.querySelectorAll("[data-inquiry]")) {
  link.addEventListener("click", () => {
    inquiryForm.elements.subject.value = link.dataset.inquiry;
    clearEmailDraft(inquiryForm);
    requestAnimationFrame(() => inquiryForm.elements.fullName.focus({ preventScroll: true }));
  });
}

const tracking = document.getElementById("tracking-form");
const { flight, flightDate } = tracking.elements;
const trackingResult = document.getElementById("tracking-result");
const trackLink = document.getElementById("track-link");
const trackHeading = document.getElementById("track-heading");

if (!flightDate.value) flightDate.value = localDateValue();
flight.addEventListener("input", () => flight.setCustomValidity(""));
tracking.addEventListener("input", () => {
  trackingResult.hidden = true;
});

tracking.addEventListener("submit", (event) => {
  event.preventDefault();
  const flightCode = flight.value.trim().toUpperCase().replace(/[\s-]+/g, "");
  const identifier = flightCode.match(/^([A-Z]{3}|[A-Z][A-Z0-9]|[0-9][A-Z])([0-9]{1,4}[A-Z]?)$/);
  if (!identifier) {
    flight.setCustomValidity("Enter the airline code and flight number, such as AF953 or ET955.");
    flight.reportValidity();
    return;
  }

  const [, airline, number] = identifier;
  const date = flightDate.value || localDateValue();
  const [year, month, day] = date.split("-").map(Number);
  const statusUrl = new URL(`https://www.flightstats.com/v2/flight-tracker/${airline}/${number}`);
  statusUrl.search = new URLSearchParams({ year, month, date: day });

  trackHeading.textContent = `${flightCode} · ${displayDate(date)}`;
  trackLink.href = statusUrl.href;
  trackingResult.hidden = false;
  trackLink.focus();
});

const menuToggle = document.getElementById("menu-toggle");
const primaryNavigation = document.getElementById("primary-navigation");

function setMenu(open) {
  menuToggle.setAttribute("aria-expanded", String(open));
  primaryNavigation.classList.toggle("is-open", open);
}

menuToggle.addEventListener("click", () => setMenu(menuToggle.getAttribute("aria-expanded") !== "true"));
primaryNavigation.addEventListener("click", (event) => {
  if (event.target.closest("a")) setMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") {
    setMenu(false);
    menuToggle.focus();
  }
});
