
const BASE_URL = import.meta.env.BASE_URL;

const grid = document.querySelector("#beats");
const status = document.querySelector("#status");
const year = document.querySelector("#year");

const CONFIG = {
  beatsUrl: `${BASE_URL}data/beats.json`,
  coversPath: `${BASE_URL}covers`,
  youtubeBase: "https://www.youtube.com/watch?v="
};

/* ==============================
   FOOTER
============================== */

if (year) {
  year.textContent = new Date().getFullYear();
}

/* ==============================
   HERO ANIMATIONS
============================== */

const heroTitles = [
  "TYPE BEATS",
  "GLOBAL SOUNDS",
  "UNIQUE BEATS",
  "FOCUS BEATS"
];

const specialties = [
  "DRILL",
  "SPANISH GUITAR",
  "CULTURAL VIBES",
  "LATIN INFLUENCES",
  "UNIQUE SOUNDS"
];

const heroTitle = document.querySelector("#hero-title-text");
const specialtyText = document.querySelector("#specialty-text");

const reducedMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)"
).matches;

const wait = ms =>
  new Promise(resolve => setTimeout(resolve, ms));

async function changeHeroPhrases(title, specialty) {
  if (!heroTitle || !specialtyText) return;

  // 1. Le titre principal disparaît
  heroTitle.classList.add("is-changing");
  await wait(650);

  // 2. Le titre change et réapparaît
  heroTitle.textContent = title;
  heroTitle.classList.remove("is-changing");

  // 3. Petit décalage avant la spécialité
  await wait(350);

  // 4. La spécialité disparaît
  specialtyText.classList.add("is-changing");
  await wait(650);

  // 5. La spécialité change et réapparaît
  specialtyText.textContent = specialty;
  specialtyText.classList.toggle(
    "unique-sounds",
    specialty === "UNIQUE SOUNDS"
  );
  specialtyText.classList.remove("is-changing");
}

async function runHeroAnimation() {
  if (!heroTitle || !specialtyText || reducedMotion) return;

  let titleIndex = 0;
  let specialtyIndex = 0;

  await wait(2500);

  while (true) {
    titleIndex = (titleIndex + 1) % heroTitles.length;
    specialtyIndex = (specialtyIndex + 1) % specialties.length;

    await changeHeroPhrases(
      heroTitles[titleIndex],
      specialties[specialtyIndex]
    );

    await wait(2500);
  }
}

runHeroAnimation();

/* ==============================
   YOUTUBE API
============================== */

let ytReady = Boolean(window.YT && window.YT.Player);
let playerInstance = null;
let activeCard = null;
let activeBeat = null;
let progressTimer = null;

function loadYouTubeAPI() {
  if (ytReady) return;

  const previousCallback = window.onYouTubeIframeAPIReady;

  window.onYouTubeIframeAPIReady = () => {
    ytReady = true;

    if (typeof previousCallback === "function") {
      previousCallback();
    }
  };

  if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
    const script = document.createElement("script");

    script.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(script);
  }
}

loadYouTubeAPI();

/* ==============================
   PLAYER CONTROLS
============================== */

function updateButtons(card, state) {
  const play = card?.querySelector(".play-control");
  const controls = card?.querySelector(".beat-controls");

  if (!play || !controls) return;

  const labels = {
    play: "▶ START",
    playing: "▶ LISTENING",
    paused: "▶ RESUME",
    ended: "▶ REPLAY"
  };

  play.textContent = labels[state] || labels.play;

  const isActive = ["playing", "paused", "ended"].includes(state);

  controls.classList.toggle("is-active", isActive);
}

function stopCurrent() {
  if (progressTimer) {
    clearInterval(progressTimer);
    progressTimer = null;
  }

  const previousCard = activeCard;

  if (playerInstance) {
    playerInstance.destroy();
    playerInstance = null;
  }

  document.querySelectorAll(".youtube-player-host").forEach(host => {
    host.remove();
  });

  if (previousCard) {
    updateButtons(previousCard, "play");

    const progress = previousCard.querySelector(".progress");

    if (progress) {
      progress.value = 0;
    }
  }

  activeCard = null;
  activeBeat = null;
}

function updateProgress() {
  if (!playerInstance || !activeCard) return;

  try {
    const duration = playerInstance.getDuration();
    const current = playerInstance.getCurrentTime();
    const progress = activeCard.querySelector(".progress");

    if (duration > 0 && progress && !progress.matches(":active")) {
      progress.value = (current / duration) * 100;
    }
  } catch (error) {
    console.warn("Progression indisponible :", error);
  }
}

function startProgressTimer() {
  if (progressTimer) {
    clearInterval(progressTimer);
  }

  progressTimer = setInterval(updateProgress, 500);
}

/* ==============================
   PLAY BEAT
============================== */

function playBeat(beat, card) {
  if (!ytReady) {
    if (status) {
      status.textContent =
        "Chargement du lecteur YouTube… Réessaie dans un instant.";
    }

    return;
  }

  // Le beat est déjà chargé : on reprend ou on relance.
  if (activeBeat === beat.id && playerInstance) {
    const playerState = playerInstance.getPlayerState();

    if (playerState === YT.PlayerState.PAUSED) {
      // En pause : on reprend à la position actuelle.
      playerInstance.playVideo();
    } else {
      // En lecture ou terminé : on repart du début.
      playerInstance.seekTo(0, true);
      playerInstance.playVideo();
    }

    return;
  }

  // Arrêt du précédent beat.
  stopCurrent();

  activeCard = card;
  activeBeat = beat.id;

  const host = document.createElement("div");

  host.className = "youtube-player-host";
  host.id = `youtube-player-${beat.id}`;

  document.body.appendChild(host);

  playerInstance = new YT.Player(host.id, {
    width: "200",
    height: "200",
    videoId: beat.id,

    playerVars: {
      autoplay: 1,
      controls: 0,
      playsinline: 1,
      rel: 0
    },

    events: {
      onReady(event) {
        event.target.playVideo();
        startProgressTimer();
      },

      onStateChange(event) {
        if (!activeCard) return;

        if (event.data === YT.PlayerState.PLAYING) {
          updateButtons(activeCard, "playing");
        }

        if (event.data === YT.PlayerState.PAUSED) {
          updateButtons(activeCard, "paused");
        }

        if (event.data === YT.PlayerState.ENDED) {
          updateButtons(activeCard, "ended");

          const progress = activeCard.querySelector(".progress");

          if (progress) {
            progress.value = 100;
          }

          if (progressTimer) {
            clearInterval(progressTimer);
            progressTimer = null;
          }
        }
      },

      onError(event) {
        console.error("Erreur YouTube :", event.data);

        if (status) {
          status.textContent =
            "Impossible de lire ce beat sur YouTube.";
        }
      }
    }
  });
}

/* ==============================
   CREATE BEAT CARD
============================== */

function createCard(beat) {
  const card = document.createElement("li");

  card.className = "beat";

  // Cover : image uniquement.
  const cover = document.createElement("div");

  cover.className = "cover";

  const img = document.createElement("img");

  img.src = `${CONFIG.coversPath}/${beat.id}.jpg`;
  img.alt = `Cover de ${beat.title}`;
  img.loading = "lazy";

  img.onerror = () => {
    img.onerror = null;
    img.src = `https://i.ytimg.com/vi/${beat.id}/hqdefault.jpg`;
  };

  cover.append(img);

  // Contrôles de lecture.
  const controls = document.createElement("div");

  controls.className = "beat-controls";

  const play = document.createElement("button");

  play.type = "button";
  play.className = "play-control";
  play.textContent = "▶ START";
  play.setAttribute("aria-label", `Lire ${beat.title}`);

  const pause = document.createElement("button");

  pause.type = "button";
  pause.className = "pause-button";
  pause.textContent = "Ⅱ PAUSE";
  pause.setAttribute("aria-label", `Mettre en pause ${beat.title}`);

  const stop = document.createElement("button");

  stop.type = "button";
  stop.className = "stop-button";
  stop.textContent = "■ STOP";
  stop.setAttribute("aria-label", `Arrêter ${beat.title}`);

  const progress = document.createElement("input");

  progress.type = "range";
  progress.className = "progress";
  progress.min = "0";
  progress.max = "100";
  progress.value = "0";
  progress.step = "0.1";
  progress.setAttribute("aria-label", `Position dans ${beat.title}`);

  controls.append(play, pause, stop, progress);

  // Titre et date.
  const info = document.createElement("div");

  info.className = "title";

  const title = document.createElement("a");

  title.textContent = beat.title;
  title.href = `${CONFIG.youtubeBase}${encodeURIComponent(beat.id)}`;
  title.target = "_blank";
  title.rel = "noopener noreferrer";

  const date = document.createElement("small");

  date.textContent = beat.published
    ? new Date(beat.published).toLocaleDateString("fr-FR")
    : "";

  info.append(title, date);

  card.append(cover, controls, info);

  // Événements.
  play.addEventListener("click", () => {
    playBeat(beat, card);
  });

  pause.addEventListener("click", () => {
    if (activeCard === card && playerInstance) {
      playerInstance.pauseVideo();
    }
  });

  stop.addEventListener("click", () => {
    if (activeCard === card) {
      stopCurrent();
    }
  });

  progress.addEventListener("input", () => {
    if (activeCard !== card || !playerInstance) return;

    const duration = playerInstance.getDuration();

    if (duration > 0) {
      const target = duration * Number(progress.value) / 100;
      playerInstance.seekTo(target, true);
    }
  });

  return card;
}

/* ==============================
   LOAD BEATS
============================== */

async function loadBeats() {
  try {
    const response = await fetch(CONFIG.beatsUrl, {
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error(`Erreur HTTP ${response.status}`);
    }

    const beats = await response.json();

    if (!Array.isArray(beats)) {
      throw new Error("Le fichier JSON n'est pas un tableau.");
    }

    grid.replaceChildren(...beats.map(createCard));

    status.textContent = beats.length
      ? `${beats.length} BEATS AVAILABLE`
      : "NO BEATS FOR NOW.";

  } catch (error) {
    console.error("Erreur de chargement des beats :", error);

    if (status) {
      status.textContent = "COULDN'T LOAD BEATS!";
    }
  }
}

if (grid && status) {
  loadBeats();
}
