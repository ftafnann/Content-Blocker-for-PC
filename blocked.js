const site = new URLSearchParams(location.search).get("site");

const SITES = {
  youtube: {
    label: "YouTube Short",
    home: "https://www.youtube.com",
    button: "Back to YouTube (normal videos)"
  },
  instagram: {
    label: "Instagram Reel",
    home: "https://www.instagram.com",
    button: "Back to Instagram"
  },
  facebook: {
    label: "Facebook Reel",
    home: "https://www.facebook.com",
    button: "Back to Facebook"
  }
};

const info = SITES[site] || SITES.youtube;

document.getElementById("message").textContent =
  `That was a ${info.label}. NoScroll stopped it before the scroll spiral started.`;

const homeBtn = document.getElementById("homeBtn");
homeBtn.href = info.home;
homeBtn.textContent = info.button;

document.getElementById("closeBtn").addEventListener("click", () => window.close());

chrome.storage.local.get({ blockedTotal: 0 }, (data) => {
  document.getElementById("total").textContent = data.blockedTotal || 0;
});
