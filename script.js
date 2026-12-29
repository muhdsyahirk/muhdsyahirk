// NAV
const navBurger = document.querySelector(".nav-burger");
const burger_cross = navBurger.querySelector("i");
const navItem = document.querySelector(".nav-item");

navBurger.addEventListener("click", () => {
  setMenu(!navItem.classList.contains("nav-item-mobile"));
});

const navLinks = document.querySelectorAll(".nav-item li a");
navLinks.forEach((link) => {
  link.addEventListener("click", () => {
    setMenu(false);
  });
});

document.addEventListener("click", (event) => {
  if (!navBurger.contains(event.target) && !navItem.contains(event.target)) {
    setMenu(false);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    setMenu(false);
  }
});

// Opens/closes the mobile menu, keeping the icon and screen reader labels in sync
function setMenu(open) {
  navItem.classList.toggle("nav-item-mobile", open);
  navBurger.setAttribute("aria-expanded", open);
  navBurger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  burger_cross.classList.toggle("fa-bars", !open);
  burger_cross.classList.toggle("fa-times", open);
}

// SKILLS INFINITE SCROLL
const scrollers = document.querySelectorAll(".scroller");

if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  scrollers.forEach((scroller) => {
    scroller.setAttribute("data-animated", true);
    fillScroller(scroller);
  });

  // The logos change size with the screen, so check the copies again
  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => scrollers.forEach(fillScroller), 200);
  });
}

// Copies the logos until the row can loop without an empty gap (2 sets on
// most screens, more on very wide ones). Each loop then moves the row by
// exactly one set, so the restart can't be seen.
function fillScroller(scroller) {
  const scrollerInner = scroller.querySelector(".scroller-inner");
  if (!scrollerInner) return;

  const copies = Number(scrollerInner.dataset.copies || 1);
  const setWidth = scrollerInner.offsetWidth / copies;
  if (!setWidth) return;

  const needed = 1 + Math.ceil(scroller.offsetWidth / setWidth);
  if (needed === copies) return;

  // Start again from the original logos
  const oldCopies = scrollerInner.querySelectorAll("[aria-hidden='true']");
  oldCopies.forEach((copy) => copy.remove());
  const logos = Array.from(scrollerInner.children);

  for (let i = 1; i < needed; i++) {
    logos.forEach((logo) => {
      const copy = logo.cloneNode(true);
      copy.setAttribute("aria-hidden", true);
      scrollerInner.appendChild(copy);
    });
  }

  scrollerInner.dataset.copies = needed;
  scrollerInner.style.setProperty("--scroll-distance", `${-100 / needed}%`);
}

// LOADING
const loader = document.getElementById("loader");
let loaderHidden = false;

window.addEventListener("load", hideLoader);
// On slow connections, don't keep visitors waiting for every last image
setTimeout(hideLoader, 3000);

function hideLoader() {
  if (loaderHidden) return;
  loaderHidden = true;

  loader.classList.add("loader-hidden");
  scrollInitialiser();

  setTimeout(() => {
    loader.style.display = "none";
  }, 500);
}

// SCROLL ANIMATION
function scrollInitialiser() {
  const scrollElements = document.querySelectorAll("[data-scroll-class]");

  const scrollObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const className = entry.target.dataset.scrollClass;
          entry.target.classList.add(className);
          scrollObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.5 },
  );

  scrollElements.forEach((el) => scrollObserver.observe(el));
}

// YOUTUBE (the real player only loads when someone presses play)
const ytButtons = document.querySelectorAll(".yt-lite");
ytButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const iframe = document.createElement("iframe");
    iframe.src = `https://www.youtube-nocookie.com/embed/${button.dataset.videoId}?autoplay=1`;
    iframe.title = "YouTube video player";
    iframe.allow =
      "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    iframe.allowFullscreen = true;

    button.replaceWith(iframe);
    iframe.focus();
  });
});

// LATEST WRITE-UPS (the 3 newest blog posts, on the homepage only)
const writeupList = document.querySelector(".writeup-list");
if (writeupList) loadWriteups();

async function loadWriteups() {
  try {
    const response = await fetch("./blog/posts.json");
    const posts = await response.json();

    posts
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 3)
      .forEach((post) => writeupList.appendChild(createWriteup(post)));
  } catch (error) {
    console.error("Error loading posts:", error);
  }
}

// One row: date and read time, title, description, arrow
function createWriteup(post) {
  // Read as a local date, so every visitor sees the same day
  const date = new Date(`${post.date}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const item = document.createElement("li");
  item.innerHTML = `
    <a href="./blog/post.html?post=${encodeURIComponent(post.slug)}">
      <span>
        <span class="writeup-date"></span>
        <span class="writeup-title"></span>
        <span class="writeup-desc"></span>
      </span>
      <span class="writeup-arrow">
        <i class="fa-solid fa-arrow-right-long"></i>
      </span>
    </a>
  `;
  // Text goes in as text, never as HTML
  item.querySelector(".writeup-date").textContent =
    `${date} · ${post.read} read`;
  item.querySelector(".writeup-title").textContent = post.title;
  item.querySelector(".writeup-desc").textContent = post.description;
  return item;
}

// FOOTER YEAR
const footerYears = document.querySelectorAll(".footer-year");
footerYears.forEach((year) => {
  year.textContent = new Date().getFullYear();
});

// Lets the JS check in <head> know this file ran without errors (keep this last)
window.siteReady = true;
