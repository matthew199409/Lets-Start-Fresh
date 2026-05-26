// Polished game logic - cleaned and fixed
const story = document.getElementById("story");
const characterPanel = document.getElementById("characterPanel");
const choices = document.getElementById("choices");
const score = document.getElementById("score");
const healthDisplay = document.getElementById("health");
const hint = document.getElementById("hint");
const saveBtn = document.getElementById("saveBtn");
const loadBtn = document.getElementById("loadBtn");
const muteBtn = document.getElementById("muteBtn");
const notificationDiv = document.getElementById("notification");
const card = document.querySelector(".card");

let soundEnabled = true;

const state = {
  affection: 0,
  inventory: [],
  actionCount: 0,
  radiation: 0,
  maxRadiation: 100,
  health: 100,
  maxHealth: 100,
  stats: { charisma: 0, survival: 0, hacking: 0 },
  giftQuality: 0,
  giftDamaged: false,
  raiderEncountered: false,
  gameStarted: false,
  currentScene: "menu",
  hackingCode: "RED, GREEN, BLUE, GREEN, RED",
  currentCharacter: null,
  playerName: "Vault Dweller",
  archetype: null,
  build: null,
  companions: [],
  activeCompanion: null,
  special: {
    strength: 2,
    perception: 2,
    endurance: 2,
    charisma: 2,
    intelligence: 2,
    agility: 2,
    luck: 2,
  },
  reputation: 0,
  allies: { axel: false, lena: false, iris: false, gabe: false },
  flags: {},
  characters: {
    mother: {
      name: "EVE",
      role: "Mother",
      description: "Your vault matriarch. Hope and warmth await her behind the reactor door.",
    },
    merchant: {
      name: "LENA",
      role: "Merchant",
      description: "A savvy barterer who stockpiles nostalgia from before the Fall.",
    },
    raider: {
      name: "RYDER",
      role: "Raider Leader",
      description: "A gruff survivor who respects force and cunning, but not weakness.",
    },
    hackerAI: {
      name: "IRIS",
      role: "Terminal AI",
      description: "An old vault assistant whose logic is brittle, but the knowledge is priceless.",
    },
    scout: {
      name: "AXEL",
      role: "Scout",
      description: "A former guard turned wanderer who knows the ruins better than anyone.",
    },
    scavenger: {
      name: "GABE",
      role: "Junkyard Scavenger",
      description: "A wiry survivor who knows where the best salvage is hidden in the scrap heaps.",
    },
  },
};

saveBtn.addEventListener("click", saveGame);
loadBtn.addEventListener("click", loadGame);
muteBtn.addEventListener("click", toggleSound);

function playSfx(type) {
  if (!soundEnabled) return;
  const icons = {
    click: "[CLICK]",
    success: "[SUCCESS]",
    warning: "[WARNING]",
    radiation: "[RADIATION]",
  };
  if (icons[type]) showNotification(icons[type]);
}

function saveGame() {
  const save = JSON.stringify({
    state,
    sceneId: state.currentScene,
    timestamp: new Date().toISOString(),
  });
  localStorage.setItem("vaultSave", save);
  playSfx("success");
  showNotification("[SAVE COMPLETE]");
}

function loadGame() {
  const save = localStorage.getItem("vaultSave");
  if (!save) {
    showNotification("[NO SAVE DATA FOUND]");
    return;
  }
  try {
    const data = JSON.parse(save);
    Object.assign(state, data.state);
    updateScore();
    updateInventory();
    updateHealth();
    renderScene(data.sceneId || "menu");
    playSfx("success");
    showNotification("[LOAD COMPLETE]");
  } catch (e) {
    console.error(e);
    showNotification("[LOAD FAILED]");
  }
}

function toggleSound() {
  soundEnabled = !soundEnabled;
  muteBtn.textContent = soundEnabled ? "[SOUND: ON]" : "[SOUND: OFF]";
  showNotification(soundEnabled ? "[AUDIO ENABLED]" : "[AUDIO DISABLED]");
}

function selectBuild(build) {
  state.build = build;
  state.archetype = build;
  state.gameStarted = true;
  if (!state.playerName || state.playerName === "Vault Dweller") {
    const name = prompt("Enter your name, vault-born survivor:", "Jules");
    state.playerName = name && name.trim() ? name.trim() : "Vault Dweller";
  }
  switch (build) {
    case "survivalist":
      state.special.strength += 1;
      state.special.endurance += 1;
      addItem("Stimpack", 10);
      showNotification("[SURVIVALIST SELECTED]");
      break;
    case "techie":
      state.special.intelligence += 1;
      state.special.perception += 1;
      addItem("Vault Pip-Boy", 10);
      showNotification("[TECHIE SELECTED]");
      break;
    case "charmer":
      state.special.charisma += 1;
      state.special.luck += 1;
      addItem("Bottlecap", 10);
      showNotification("[CHARMER SELECTED]");
      break;
  }
  updateSpecialPanel();
}

function addCompanion(id) {
  if (!state.companions.includes(id)) {
    state.companions.push(id);
    state.allies[id] = true;
    showNotification(`[ALLY JOINED: ${id.toUpperCase()}]`);
    updateSpecialPanel();
  }
}

function setActiveCompanion(id) {
  if (state.companions.includes(id)) {
    state.activeCompanion = id;
    showNotification(`[COMPANION: ${id.toUpperCase()}]`);
    updateSpecialPanel();
  }
}

function showNotification(text) {
  const notif = document.createElement("div");
  notif.className = "notification-item";
  notif.textContent = text;
  notificationDiv.appendChild(notif);
  setTimeout(() => {
    notif.remove();
  }, 1800);
}

function rollChance(pct) {
  return Math.random() * 100 < pct;
}

function setFlag(flag) {
  state.flags[flag] = true;
}

function hasFlag(flag) {
  return Boolean(state.flags[flag]);
}

function changeReputation(amount) {
  state.reputation = Math.max(-100, Math.min(100, state.reputation + amount));
}

function applyDamage(amount, source) {
  state.health = Math.max(0, state.health - amount);
  updateHealth();
  if (state.health <= 0) {
    endGame("death", source);
    return true;
  }
  return false;
}

function heal(amount) {
  state.health = Math.min(state.maxHealth, state.health + amount);
  updateHealth();
}

function endGame(reason, source) {
  choices.innerHTML = "";
  if (reason === "death") {
    story.innerHTML = `[SYSTEM FAILURE]\n\n${source || "You"} took fatal damage and collapsed in the wasteland.\n\n[DEAD END]`;
  }
  const btn = document.createElement("button");
  btn.className = "choice-button";
  btn.textContent = "[RESTART]";
  btn.addEventListener("click", () => {
    resetGame();
    renderScene("start");
  });
  choices.appendChild(btn);
}

function addItem(item, points = 20) {
  if (!state.inventory.includes(item)) {
    state.inventory.push(item);
    state.affection = Math.min(100, state.affection + points);
    playSfx("success");
    updateScore();
    updateInventory();
  }
  state.actionCount++;
}

function updateInventory() {
  if (state.inventory.length === 0) {
    hint.innerHTML = `[INVENTORY: EMPTY]`;
  } else {
    const items = state.inventory.join(", ");
    hint.innerHTML = `[INVENTORY: ${items}]`;
  }
}

function updateSpecialPanel() {
  const panel = document.getElementById("specialPanel");
  if (!panel) return;
  const specialEntries = Object.entries(state.special)
    .map(
      ([key, value]) =>
        `<span class="special-item">${key.toUpperCase()}: ${value}</span>`,
    )
    .join("");
  panel.innerHTML = `
    <div class="special-header">${state.playerName} — ${state.archetype ? state.archetype.toUpperCase() : "VAULT DWELLER"}</div>
    <div class="special-grid">${specialEntries}</div>
    <div class="rad-label">RADS: ${state.radiation}/${state.maxRadiation}</div>
    <div class="companion-row">${state.companions.length > 0 ? `COMPANIONS: ${state.companions.map((id) => id.toUpperCase()).join(", ")}` : "COMPANIONS: NONE"}</div>
    <div class="companion-row">ACTIVE: ${state.activeCompanion ? state.activeCompanion.toUpperCase() : "NONE"}</div>
  `;
  const radIndicator = document.querySelector(".radiation-indicator");
  if (radIndicator) {
    if (state.radiation >= 60) {
      radIndicator.classList.add("warning");
    } else {
      radIndicator.classList.remove("warning");
    }
  }
}

function applyRadiation(amount) {
  state.radiation = Math.min(state.maxRadiation, state.radiation + amount);
  updateSpecialPanel();
  if (state.radiation >= state.maxRadiation) {
    endGame("radiation", "radiation poisoning");
    return true;
  }
  return false;
}

function updateCharacterPanel() {
  if (!characterPanel) return;
  const characterId = state.currentCharacter;
  const character = characterId && state.characters[characterId];

  if (!character) {
    characterPanel.innerHTML = `<div class="character-empty">No active character in the scene.</div>`;
    return;
  }

  characterPanel.innerHTML = `
    <h2>${character.name}</h2>
    <div class="character-role">${character.role}</div>
    <p>${character.description}</p>
  `;
}

function calculateFinalEnding() {
  const hasFlower = state.inventory.some((item) =>
    [
      "Glowing Flower",
      "Preserved Flower",
      "Wasteland Flower",
      "Radiant Flower",
      "Vault Flower",
    ].includes(item),
  );
  const hasCard = state.inventory.some((item) =>
    [
      "Pre-War Card",
      "Merchant's Card",
      "Handwritten Card",
      "Vault Message",
      "Vault Card",
      "Digital Message",
      "Stolen Card",
    ].includes(item),
  );
  const hasData = state.inventory.includes("Vault Data") || state.inventory.includes("Data Crystal");
  let ending = "";

  if (hasFlower && hasCard) {
    ending = `You present a gorgeous gift and a heartfelt card to your mother. She is overjoyed and the reunion is perfect.`;
    state.affection = Math.min(100, state.affection + 30);
  } else if (hasFlower) {
    ending = `The flower is lovely, but without a card the gesture feels incomplete. Your mother still appreciates the effort.`;
    state.affection = Math.min(100, state.affection + 10);
  } else if (hasCard) {
    ending = `The card is touching, but the absence of a gift leaves the moment bittersweet. Still, your mother smiles.`;
    state.affection = Math.min(100, state.affection + 10);
  } else {
    ending = `You arrive empty-handed. Your mother is disappointed, and the reunion is strained.`;
    state.affection = Math.max(0, state.affection - 10);
  }

  if (hasData) {
    ending += `\n\nThe data you recovered adds deeper meaning to your journey and shows your mother how hard you fought.`;
    state.affection = Math.min(100, state.affection + 10);
  }

  if (state.reputation >= 20) {
    ending += `\n\nYour reputation as someone honorable precedes you and makes the reunion warmer.`;
  } else if (state.reputation < -10) {
    ending += `\n\nYour rough choices left a stain on your reputation, and the reunion is tense.`;
  }

  if (state.allies.axel || state.allies.lena || state.allies.gabe || state.allies.iris) {
    const allies = [];
    if (state.allies.axel) allies.push("AXEL");
    if (state.allies.lena) allies.push("LENA");
    if (state.allies.gabe) allies.push("GABE");
    if (state.allies.iris) allies.push("IRIS");
    ending += `\n\nYour allies ${allies.join(", ")} cheered you on from the shadows, making the reunion feel like a true Vault tale.`;
  }

  state.finalEndingText = `[VAULT-TEC REUNION PROTOCOL ACTIVATED]\n\n${ending}\n\nAFFECTION: ${state.affection}/100`;
  updateScore();
}

function updateScore() {
  score.textContent = `[AFFECTION: ${state.affection}/100] [REPUTATION: ${state.reputation}]`;
}

function updateHealth() {
  healthDisplay.textContent = `[HEALTH: ${state.health}/${state.maxHealth}]`;
}

function resetGame() {
  state.affection = 0;
  state.inventory = [];
  state.actionCount = 0;
  state.health = state.maxHealth;
  state.stats = { charisma: 0, survival: 0, hacking: 0 };
  state.raiderEncountered = false;
  state.gameStarted = false;
  state.currentCharacter = null;
  state.reputation = 0;
  state.allies = { axel: false, lena: false, iris: false, gabe: false };
  state.flags = {};
  state.build = null;
  state.playerName = "Vault Dweller";
  state.archetype = null;
  state.companions = [];
  state.activeCompanion = null;
  state.special = {
    strength: 2,
    perception: 2,
    endurance: 2,
    charisma: 2,
    intelligence: 2,
    agility: 2,
    luck: 2,
  };
  state.radiation = 0;
  updateScore();
  updateHealth();
  updateInventory();
  updateCharacterPanel();
  updateSpecialPanel();
  hint.textContent = "[TIP: Choose a Vault discipline before you leave the vault]";
}

const scenes = {
  menu: {
    text: `[VAULT-TEC: VAULT 117 DEPARTURE PROTOCOL]\n\nOBJECTIVE: Choose your Vaultborn training and head into the wasteland to recover a meaningful gift for your mother. Select a discipline to define your strengths before you leave the vault.`,
    choices: [
      {
        text: "[SURVIVALIST] Tough and resourceful",
        next: "start",
        effect: () => selectBuild("survivalist"),
      },
      {
        text: "[TECHIE] Hacker and scavenger",
        next: "start",
        effect: () => selectBuild("techie"),
      },
      {
        text: "[CHARMER] Smooth talker",
        next: "start",
        effect: () => selectBuild("charmer"),
      },
    ],
  },
  start: {
    text: () => {
      const buildLabel =
        state.build === "survivalist"
          ? "Survivalist"
          : state.build === "techie"
          ? "Techie"
          : state.build === "charmer"
          ? "Charmer"
          : "Vault Dweller";
      return `[VAULT-TEC WASTELAND SURVIVAL SIMULATOR]\n\nOBJECTIVE: Retrieve premium gift items and return to mother.\n\nYou step out of Vault 117 as a ${buildLabel}. The wasteland air bites at your face, and the city ahead is full of twisted metal, old secrets, and dangerous factions. Where do you head first?`;
    },
    choices: [
      {
        text: "[RUINS] Crumbled Metro (Fast, Risky)",
        next: "ruins",
        stats: { survival: 1 },
      },
      {
        text: "[SETTLEMENT] Merchant Hub (Slower, Safer)",
        next: "settlement",
        stats: { charisma: 1 },
      },
      {
        text: "[VAULT] Access Old Terminal (Tech Required)",
        next: "vaultEntranceCutscene",
        stats: { hacking: 1 },
      },
      {
        text: "[JUNKYARD] Rusted Salvage Fields",
        next: "junkyard",
        stats: { survival: 1 },
      },
      {
        text: "[OUTPOST] Mountain Refuge (Neutral)",
        next: "outpostCutscene",
      },
    ],
  },
  outpostCutscene: {
    cutscene: true,
    text: `[MONTAGE: MOUNTAIN REFUGE]\n\nA battered vault door creaks open as you navigate the rocky approach. GABE's silhouette appears against the sunrise, offering a moment of quiet strength before the next harsh choice.`,
    choices: [{ text: "[CONTINUE] Meet GABE", next: "outpost" }],
  },
  vaultEntranceCutscene: {
    cutscene: true,
    text: `[MONTAGE: VAULT TERMINAL]\n\nYour hand hovers over the terminal keys. Beyond the cracked screen, IRIS waits like a sleeping machine, ready to either help or punish you. The air is charged with the feeling of a decision being made.`,
    choices: [{ text: "[CONTINUE] Approach IRIS", next: "vaultEntry" }],
  },
  raiderCutscene: {
    cutscene: true,
    text: `[MONTAGE: SHADOWS MOVING]\n\nYou slip into the ruined tunnel as shadows dance between the concrete pillars. Raider voices echo ahead, and your heart pounds like an old engine. Every step could be the difference between blood and escape.`,
    choices: [{ text: "[CONTINUE] Engage the Raiders", next: "raiderCheck" }],
  },
  reunionCutscene: {
    cutscene: true,
    text: `[MONTAGE: REUNION]\n\nThe vault door slides open, and the smell of warm bread and old memories fills the air. EVE waits in the shadows of the reactor chamber, hoping your story ends well.`,
    choices: [{ text: "[CONTINUE] Enter the Vault", next: "final" }],
  },
  outpost: {
    character: "scavenger",
    text: `[MOUNTAIN OUTPOST]\n\nA squat stone shelter sits at the foot of a jagged ridge. GABE the scavenger waves you over and offers a trade: help his people, and he promises guide you to a hidden cache.`,
    choices: [
      {
        text: "[HELP] Aid the outpost",
        next: "outpostHelp",
        effect: () => {
          changeReputation(15);
          state.allies.gabe = true;
          showNotification("[ALLY EARNED]");
        },
      },
      {
        text: "[IGNORE] Move on alone",
        next: "start",
      },
      {
        text: "[RECRUIT] Ask GABE to guide you",
        next: "outpostGuide",
        effect: () => {
          if (state.stats.survival >= 2 || rollChance(50)) {
            state.allies.gabe = true;
            showNotification("[GUIDE ACCEPTED]");
          } else {
            changeReputation(-10);
            showNotification("[GUIDE REFUSED]");
          }
        },
      },
    ],
  },
  outpostHelp: {
    character: "scavenger",
    text: `[AID SUCCESS]\n\nYou scavenge parts and help rebuild the outpost's filtration system. GABE rewards you with a rare salvage map and better trust.`,
    choices: [
      {
        text: "[TAKE MAP] Use the map",
        next: "junkyardDeep",
      },
      { text: "[LEAVE] Return to the city", next: "start" },
    ],
  },
  outpostGuide: {
    character: "scavenger",
    text: `[GUIDE OFFER]\n\nGABE studies you and decides whether you deserve his assistance. If he trusts you, he will show you a safer path through the scrap fields.`,
    choices: [
      { text: "[ACCEPT] Follow his lead", next: "junkyardDeep" },
      { text: "[DECLINE] Go alone", next: "junkyard" },
    ],
  },
  vaultEntry: {
    character: "hackerAI",
    text: `[VAULT TERMINAL]\n\nThe terminal glows faintly beneath cracked glass. Old code flickers on the screen, and the air smells of ozone. The vault AI IRIS is waiting inside the system. Do you probe deeper or head back for easier options?`,
    choices: [
      {
        text: "[ATTEMPT] Hack the Terminal",
        next: "hackingGame",
        effect: () => {
          state.stats.hacking++;
          playSfx("click");
        },
      },
      { text: "[SCAN] Inspect the wiring", next: "vaultInspect", time: 20 },
      { text: "[ABANDON] Try Another Route", next: "settlement", time: 30 },
    ],
  },
  vaultInspect: {
    character: "hackerAI",
    text: `[TERMINAL INSPECTION]\n\nYou kneel beside the console and discover a hand-drawn schematic taped into the casing. It hints at which nodes to avoid and how to bypass the firewall.`,
    choices: [
      {
        text: "[USE] The schematic to hack",
        next: "hackingGame",
        effect: () => {
          state.stats.hacking += 2;
          showNotification("[HINT FOUND]");
        },
      },
      { text: "[LEAVE] Head to Settlement", next: "settlement" },
    ],
  },
  junkyard: {
    character: "scavenger",
    text: `[JUNKYARD]\n\nA jagged field of twisted metal and broken machines stretches before you. GABE the scavenger waves from a rusted tower and offers to show you a secret shaft if you can prove yourself.`,
    choices: [
      {
        text: "[ASK] Show me the shaft",
        next: "scavengerMap",
      },
      {
        text: "[SEARCH] The scrap heaps",
        next: "junkyardSearch",
      },
      { text: "[RETURN] Head back", next: "start" },
    ],
  },
  scavengerMap: {
    character: "scavenger",
    text: `[SECRET SHAFT]\n\nGABE hands you a crude map of the yard's hidden passages. This should help you avoid traps and maybe find something valuable.`,
    choices: [
      {
        text: "[USE] Follow the map deeper",
        next: "junkyardDeep",
        effect: () => {
          state.stats.survival += 1;
          addItem("Scrap Map", 15);
          showNotification("[MAP ACQUIRED]");
        },
      },
      { text: "[REJECT] Keep to the surface", next: "junkyard" },
    ],
  },
  junkyardSearch: {
    text: `[SCRAP SEARCH]\n\nYou sift through the twisted metal and old wiring. Rust bites your gloves but the potential reward is high.`,
    choices: [
      {
        text: "[SALVAGE] Look for treasure",
        next: "junkyardSalvage",
      },
      { text: "[CAREFUL] Avoid the sharp edges", next: "junkyard" },
    ],
  },
  junkyardSalvage: {
    text: `[SALVAGE SUCCESS]\n\nYou find a battered but intact flower vase and a folded note tucked inside. It's more meaningful than it looks.`,
    choices: [
      {
        text: "[TAKE] Keep the find",
        next: "start",
        effect: () => addItem("Scrap Bouquet", 25),
      },
      { text: "[LEAVE] Return to the city", next: "start" },
    ],
  },
  junkyardDeep: {
    character: "scavenger",
    text: `[HIDDEN PIT]\n\nThe shaft drops into a hidden pit full of strange flora and old vault relics. Something moves in the darkness.`,
    choices: [
      {
        text: "[DRAW] Your weapon and wait",
        next: "junkyardEncounter",
      },
      { text: "[RETREAT] Back to the entrance", next: "junkyard" },
    ],
  },
  junkyardEncounter: {
    text: `[ENCOUNTER]\n\nA pack of mutated scavengers charges from the shadows. You have to act fast.`,
    choices: [
      {
        text: "[FIGHT] Stand your ground",
        next: "settlement",
        effect: () => {
          if (state.stats.survival >= 2 || rollChance(45)) {
            addItem("Vault Flower", 40);
            showNotification("[SURVIVAL SUCCESS]");
          } else {
            applyDamage(30, "mutant attack");
            showNotification("[SURVIVAL FAILED]");
          }
        },
      },
      { text: "[FLEE] Escape to the surface", next: "start" },
    ],
  },
  hackingGame: {
    character: "hackerAI",
    text: () =>
      `[TERMINAL HACKING ENGAGED]\n\nA green header reads: input the override sequence. Type it exactly when prompted.\n\nSEQUENCE: ${state.hackingCode}`,
    choices: [
      {
        text: "[TRY] Enter Sequence",
        next: "hackingResult",
        effect: hackingAttempt,
      },
    ],
  },
  hackingResult: {
    character: "hackerAI",
    text: () =>
      state.hackingResultText || `[HACKING RESULT]\n\nAwaiting result...`,
    choices: () => {
      if (state.hackingSuccess) {
        return [
          { text: "[ARCHIVE] Explore the Vault Archive", next: "vaultArchive" },
          { text: "[LEAVE] Return to Settlement", next: "settlement" },
        ];
      }
      return [{ text: "[CONTINUE] Proceed", next: "settlement" }];
    },
  },
  ruins: {
    text: `[CRUMBLED METROPOLITAN SECTOR]\n\nBroken concrete towers lean over the sands, and a single luminous flower pulses with a faint warmth. Nearby, a weathered card flutters in the breeze. The ruins are full of secrets if you move with care.`,
    choices: [
      {
        text: "[GRAB] Mutant Flower",
        next: "ruinsCheck",
        effect: () => addItem("Glowing Flower", 30),
      },
      {
        text: "[TAKE] Ancient Card",
        next: "ruinsCheck",
        effect: () => addItem("Pre-War Card", 25),
      },
      {
        text: "[SEARCH] The collapsed subway",
        next: "ruinsSearch",
      },
      { text: "[WAIT] Listen for danger", next: "ruinsAmbush" },
    ],
  },
  ruinsCheck: {
    text: `[RUINS LEDGER]\n\nYou secured your item and scan the ruined surroundings. A flicker in the rubble suggests there may be more hidden below.`,
    choices: [
      { text: "[DEEPER] Search the rubble further", next: "ruinsSearch" },
      { text: "[RETREAT] Head back to the city", next: "start" },
    ],
  },
  ruinsAmbush: {
    text: `[RUINS AMBUSH]\n\nYou hide behind a collapsed wall and overhear raiders arguing about whether to raid a nearby camp or retreat. Their distraction gives you a quiet window to sneak by.`,
    choices: [
      {
        text: "[SNEAK] Move past the raiders",
        next: "settlement",
        effect: () => {
          state.stats.survival += 1;
        },
      },
      { text: "[SCOUT] Follow them quietly", next: "raiderCutscene" },
    ],
  },
  ruinsSearch: {
    text: `[SUBWAY SEARCH]\n\nYou squeeze into the collapsed station and uncover a small hidden locker. Something glitters under the dust.`,
    choices: [
      {
        text: "[OPEN] Check the locker",
        next: "ruinsSearchResult",
        effect: () => {
          if (rollChance(55)) {
            addItem("Radiant Flower", 40);
            showNotification("[FOUND BEAUTY]");
          } else {
            applyDamage(15, "rust trap");
            showNotification("[TRAP TRIGGERED]");
          }
        },
      },
      { text: "[RETREAT] Leave quietly", next: "ruins" },
    ],
  },
  ruinsSearchResult: {
    text: () =>
      state.health > 0
        ? `[HIDDEN CACHE]\n\nYou managed to open the locker and found a strange, glowing blossom. It feels like the wasteland is finally on your side.`
        : `[HIDDEN CACHE]\n\nYou were wounded opening the locker, but you still managed to grab the prize.`,
    choices: () => {
      const options = [
        { text: "[CONTINUE] Back to the ruins", next: "ruins" },
      ];
      if (!state.allies.axel) {
        options.unshift({
          text: "[CALL] Offer help to AXEL",
          next: "ruinsAxelIntro",
        });
      }
      return options;
    },
  },
  ruinsAxelIntro: {
    character: "scout",
    text: `[SCOUT DISCOVERY]\n\nA shadow moves in the dust: AXEL, a former vault scout, has been tracking the same light. He offers to join you if you help him retrieve his lost holotape.`,
    choices: [
      {
        text: "[ALLY] Help retrieve the tape",
        next: "ruinsAxelHelp",
        effect: () => {
          state.allies.axel = true;
          state.reputation += 10;
          addItem("Scout's Note", 30);
          showNotification("[AXEL JOINED]");
        },
      },
      { text: "[NOPE] Leave AXEL behind", next: "ruins" },
    ],
  },
  ruinsAxelHelp: {
    text: `[AXEL ALLY]\n\nYou help AXEL locate the holotape in a hidden crevice. The two of you share a moment of vault-born solidarity before parting ways.`,
    choices: [
      { text: "[CONTINUE] Return to the ruins", next: "ruins" },
    ],
  },
  raiderCheck: {
    character: "raider",
    text: `[RAIDER ENCOUNTER]\n\nLeader RYDER steps forward and narrows his eyes. The group spots you, but they are not yet hostile. Pick your approach carefully.`,
    choices: [
      {
        text: "[NEGOTIATE] Use Charisma",
        next: "negotiateRaiders",
        effect: () => {
          if (state.stats.charisma >= 1) {
            state.affection += 20;
            playSfx("success");
          } else {
            state.raiderEncountered = true;
            showNotification("[NEGOTIATION FAILED]");
            applyDamage(20, "raider strike");
          }
        },
      },
      {
        text: "[SNEAK] Use Survival",
        next: "sneakRaiders",
        effect: () => {
          if (state.stats.survival >= 1) {
            state.affection += 15;
            playSfx("success");
          } else {
            state.raiderEncountered = true;
            showNotification("[SNEAK FAILED]");
            applyDamage(15, "raider attack");
          }
        },
      },
      { text: "[RUN] Full Sprint", next: "settlement", time: 40 },
    ],
  },
  negotiateRaiders: {
    text: `[CHARISMA CHECK: SUCCESS]\n\nYou calm the raiders. You get away.`,
    choices: [
      { text: "[CONTINUE] To Settlement", next: "settlement", time: 60 },
      { text: "[PUSH] Deeper", next: "ruins", time: 45 },
    ],
  },
  sneakRaiders: {
    text: `[SURVIVAL CHECK: SUCCESS]\n\nYou slip past the raiders.`,
    choices: [
      { text: "[CONTINUE] To Settlement", next: "settlement", time: 75 },
      { text: "[RETREAT] To Vault", next: "vaultEntry", time: 30 },
    ],
  },
  settlement: {
    character: "merchant",
    text: `[SETTLEMENT]\n\nThe market is alive with scavengers and traders. A tattered awning shades LENA, a merchant who claims to have unique gifts from before the Fall. You can haggle, search the stalls, or move on.`,
    choices: () => {
      const options = [
        {
          text: "[TRADE] For Pressed Flower",
          next: "settlementTradeFlower",
          effect: () => addItem("Preserved Flower", 35),
        },
        {
          text: "[CONVINCE] Merchant for Card",
          next: "settlementTradeCard",
          effect: () => addItem("Merchant's Card", 40),
        },
        {
          text: "[HAGGLE] Get a better deal",
          next: "settlementHaggle",
        },
        {
          text: "[INVESTIGATE] Ask about old labs",
          next: "marketIntel",
        },
        {
          text: "[RECRUIT] Search the tavern for allies",
          next: "tavernRecruit",
        },
        {
          text: "[RADIO] Tune in to the broadcast",
          next: "radioBroadcast",
        },
        {
          text: "[STEAL] Slip a card from the stall",
          next: "settlementSteal",
        },
      ];
      if (state.companions.length > 0) {
        options.splice(5, 0, {
          text: "[COMPANION] Manage your allies",
          next: "companionRoster",
        });
      }
      options.push({ text: "[LEAVE] To Vault", next: "vaultEntry" });
      options.push({ text: "[RETURN] Home Now", next: "finalCheck" });
      return options;
    },
  },
  marketIntel: {
    character: "merchant",
    text: `[MARKET RUMOR]\n\nYou press LENA for information. She whispers about an abandoned lab outside the city that still holds pre-war gifts and a rare data crystal.`,
    choices: [
      {
        text: "[GO] Explore the lab",
        next: "oldLab",
      },
      { text: "[STAY] Focus on the market", next: "settlement" },
    ],
  },
  tavernRecruit: {
    text: `[WASTELAND TAVERN]\n\nA smoky tavern near the settlement holds veterans and wanderers. A sharp-eyed traveler named TRIS nods at you from the corner. She seems like someone who could make a deadly companion.`,
    choices: [
      {
        text: "[RECRUIT] Offer a share of your loot",
        next: "tavernRecruitSuccess",
      },
      {
        text: "[DECLINE] Keep to yourself",
        next: "settlement",
      },
    ],
  },
  tavernRecruitSuccess: {
    character: "scout",
    text: `[NEW COMPANION]\n\nTRIS smiles and walks with you out of the tavern. She becomes your companion, eager to see what the wasteland hides.`,
    choices: [
      {
        text: "[WELCOME] Let TRIS join",
        next: "settlement",
        effect: () => {
          addCompanion("tris");
          setActiveCompanion("tris");
          addItem("Tris's Token", 20);
        },
      },
      {
        text: "[WAIT] Tell her to stay behind",
        next: "settlement",
      },
    ],
  },
  companionRoster: {
    text: () => {
      const names = state.companions
        .map((id) => id.toUpperCase())
        .join(", ");
      return `[COMPANIONS]\n\nYour allies currently at your side: ${names}. Choose who will accompany you when you return to the field.`;
    },
    choices: () => {
      const options = state.companions.map((id) => ({
        text: `[SELECT] ${id.toUpperCase()}`,
        next: "settlement",
        effect: () => setActiveCompanion(id),
      }));
      options.push({ text: "[BACK] Return to the market", next: "settlement" });
      return options;
    },
  },
  radioBroadcast: {
    cutscene: true,
    autoAdvance: true,
    text: `[BROADCAST]\n\nA crackling voice cuts through the static: "Vault-born, if you can hear this, meet the caravan at the rusted water tower. There are secrets worth more than caps..."`,
    choices: [{ text: "[CONTINUE] Track the signal", next: "caravanCamp" }],
  },
  caravanCamp: {
    text: `[CARAVAN CAMP]\n\nA line of armored wagons stands beneath a rusted water tower. A roving caravan has marked you as a curious vault-born, and their leader sizes you up before offering a new path.`,
    choices: [
      {
        text: "[BARTER] Trade the data",
        next: "caravanNegotiation",
      },
      {
        text: "[JOIN] Follow the caravan",
        next: "caravanFollow",
      },
      { text: "[IGNORE] Return to the settlement", next: "settlement" },
    ],
  },
  caravanNegotiation: {
    text: `[CARAVAN BARGAIN]\n\nYou haggle with the caravan leader over old world technology and rare maps. Your charm and reputation are your only currency.`,
    choices: [
      {
        text: "[BOLD] Offer your best item",
        next: "caravanReward",
        effect: () => {
          if (state.stats.charisma >= 2 || rollChance(60)) {
            addItem("Caravan Token", 35);
            state.reputation += 10;
            state.allies.lena = true;
            showNotification("[CARAVAN DEAL]");
          } else {
            applyDamage(10, "caravan rejection");
            showNotification("[BARGAIN FAILED]");
          }
        },
      },
      {
        text: "[GRIT] Stand your ground",
        next: "settlement",
        effect: () => {
          if (state.special.luck >= 3 || rollChance(40)) {
            addItem("Caravan Token", 20);
            showNotification("[RESPECT EARNED]");
          } else {
            state.reputation -= 5;
            showNotification("[TENSE EXIT]");
          }
        },
      },
    ],
  },
  caravanFollow: {
    character: "merchant",
    text: `[CARAVAN JOURNEY]\n\nYou ride with the caravan for a while, learning rumors and sharing stories. They offer you a chance to recover an extra data package from a nearby ruin.`,
    choices: [
      {
        text: "[RECOVER] Search the ruin",
        next: "ruinsSearch",
        effect: () => {
          state.allies.gabe = true;
          state.reputation += 5;
          showNotification("[CARAVAN ACCESS]");
        },
      },
      { text: "[LEAVE] Return to the city", next: "settlement" },
    ],
  },
  caravanReward: {
    text: `[CARAVAN ALLY]\n\nThe caravan recognizes your resourcefulness and offers a token of trust: a glowing leader band and a story worth telling.`,
    choices: [
      {
        text: "[TAKE] Keep the token",
        next: "settlement",
        effect: () => {
          addItem("Leader's Band", 45);
          state.reputation += 5;
        },
      },
      { text: "[DECLINE] Return to the market", next: "settlement" },
    ],
  },
  oldLab: {
    text: `[ABANDONED LAB]\n\nThe old research facility is cracked and half-buried in sand. Inside, old monitors flicker and a single storage case hums with latent power.`,
    choices: [
      {
        text: "[OPEN] Check the storage case",
        next: "labCache",
      },
      {
        text: "[SNIFF] Search for a hidden relic",
        next: "labRelic",
      },
      {
        text: "[RETREAT] This place feels wrong",
        next: "settlement",
      },
    ],
  },
  labCache: {
    text: `[LAB CACHE]\n\nYou pry open the case and find a low-power relay, a data crystal, and a preserved floral pin.`,
    choices: [
      {
        text: "[TAKE] Data Crystal",
        next: "settlement",
        effect: () => {
          addItem("Data Crystal", 50);
          state.reputation += 5;
          showNotification("[CRYSTAL SECURED]");
        },
      },
      {
        text: "[TAKE] Floral Pin",
        next: "settlement",
        effect: () => addItem("Wasteland Pin", 30),
      },
    ],
  },
  labRelic: {
    text: `[HIDDEN RELIC]\n\nBehind a loose panel you discover a battered prototype holotape. The tape glows faintly with an old Vault story and a useful shortcut code.`,
    choices: [
      {
        text: "[TAKE] Grab the holotape",
        next: "settlement",
        effect: () => {
          addItem("Prototype Holotape", 55);
          state.special.intelligence += 1;
          showNotification("[RELIC ACQUIRED]");
        },
      },
      {
        text: "[LEAVE] Respect the old tech",
        next: "settlement",
      },
    ],
  },
  searchStall: {
    character: "merchant",
    text: `[STALL SEARCH]\n\nYou slip behind LENA's stall and discover a leather-bound journal and a folded card hidden beneath old rations. It's a treasure trove of memories.`,
    choices: [
      {
        text: "[KEEP] Take the hidden card",
        next: "settlement",
        effect: () => addItem("Handwritten Card", 45),
      },
      { text: "[LEAVE] Back to the market", next: "settlement" },
    ],
  },
  finalCheck: {
    character: "mother",
    text: `[APPROACHING VAULT]\n\nThe vault door groans open. The chamber is quiet, and in the distance you see the familiar shadow of EVE, your mother, waiting with hope.`,
    choices: [
      {
        text: "[ENTER] Meet Your Mother",
        next: "reunionCutscene",
        effect: calculateFinalEnding,
      },
      { text: "[SEARCH] The hallway lockers", next: "vaultLockers" },
    ],
  },
  final: {
    character: "mother",
    text: `[VAULT REUNION]\n\nYou find your mother. The air hums with the weight of what you chose to bring back.`,
    choices: [{ text: "[CONTINUE] See Her Reaction", next: "ending" }],
  },
  settlementTradeFlower: {
    character: "merchant",
    text: `[TRADE COMPLETE]\n\nLENA smiles as she wraps the preserved flower and hands it to you with a small nod. You leave with a rare treasure.`,
    choices: [
      { text: "[CONTINUE] Explore more", next: "settlement" },
    ],
  },
  settlementTradeCard: {
    character: "merchant",
    text: `[TRADE COMPLETE]\n\nLENA reluctantly parts with a handwritten card. She warns you to keep it safe in the wasteland.`,
    choices: [
      { text: "[CONTINUE] Explore more", next: "settlement" },
    ],
  },
  settlementHaggle: {
    character: "merchant",
    text: `[HAGGLE]\n\nYou barter with LENA and try to lower the price or gain an extra item.`,
    choices: [
      {
        text: "[PERSIST] Push for a better deal",
        next: "settlement",
        effect: () => {
          if (state.stats.charisma >= 2 || rollChance(60)) {
            addItem("Vault Card", 50);
            showNotification("[BARGAIN SUCCESS]");
          } else {
            applyDamage(10, "merchant insult");
            showNotification("[BARGAIN FAILED]");
          }
        },
      },
      { text: "[BACK] Return to options", next: "settlement" },
    ],
  },
  settlementSteal: {
    character: "merchant",
    text: `[STEAL ATTEMPT]\n\nYou slip a small card into your coat while LENA is distracted.`,
    choices: [
      {
        text: "[KEEP] Try to escape unnoticed",
        next: "settlement",
        effect: () => {
          if (rollChance(50)) {
            addItem("Stolen Card", 30);
            showNotification("[THEFT SUCCESS]");
          } else {
            applyDamage(20, "caught stealing");
            showNotification("[THEFT FAILED]");
          }
        },
      },
      { text: "[DROP] Put it back and leave", next: "settlement" },
    ],
  },
  vaultLockers: {
    character: "mother",
    text: `[LOCKER SEARCH]\n\nYou open the hallway lockers and uncover a dusty bouquet and an old Mother's Day note. It could still make the reunion special.`,
    choices: [
      {
        text: "[TAKE] Salvage the bouquet",
        next: "final",
        effect: () => addItem("Vault Flower", 40),
      },
      { text: "[LEAVE] Return to your mother", next: "final" },
    ],
  },
  ending: {
    text: () => state.finalEndingText || `[ENDING CALCULATED]\n\nGenerating...`,
    choices: [
      { text: "[RESTART] Begin New Game", next: "start", effect: resetGame },
    ],
  },
};

function hackingAttempt() {
  const sequence = state.hackingCode;
  const input = prompt(
    `Type the sequence (comma separated):\n${sequence}\n\nExample: RED, GREEN, BLUE, GREEN, RED`,
  );
  if (!input) {
    showNotification("[HACK CANCELLED]");
    state.hackingResultText = `[HACKING ABORTED]\n\nYou stepped away from the terminal.`;
    return;
  }

  const normalize = (s) =>
    s.replace(/\s+/g, "").replace(/,+/g, ",").toUpperCase();
  if (normalize(input) === normalize(sequence)) {
    state.hackingSuccess = true;
    showNotification("[HACK SUCCESS]");
    addItem("Vault Message", 50);
    state.hackingResultText = `[HACK SUCCESS]\n\nYou cracked the terminal and retrieved the Vault Message. The terminal feeds valuable data into your inventory.`;
  } else {
    state.hackingSuccess = false;
    showNotification("[HACK FAILED]");
    state.hackingResultText = `[HACK FAILED]\n\nThe code did not match. The terminal retaliated with a shock pulse.`;
    if (!applyDamage(25, "terminal shock")) {
      // continue only when not dead
    }
  }
}

function renderScene(sceneId) {
  state.currentScene = sceneId;
  const scene = scenes[sceneId];
  if (!scene) {
    console.error("Missing scene:", sceneId);
    return;
  }
  const sceneText =
    typeof scene.text === "function" ? scene.text() : scene.text;
  story.innerHTML = sceneText.replace(/\n/g, "<br>");
  state.currentCharacter = scene.character || null;
  updateCharacterPanel();
  updateSpecialPanel();
  if (card) card.classList.toggle("cutscene", Boolean(scene.cutscene));
  choices.innerHTML = "";
  const sceneChoices =
    typeof scene.choices === "function" ? scene.choices() : scene.choices;
  sceneChoices.forEach((choice, idx) => {
    const btn = document.createElement("button");
    btn.className = "choice-button";
    btn.textContent = choice.text;
    btn.style.animationDelay = idx * 0.04 + "s";
    btn.addEventListener("click", () => {
      playSfx("click");
      if (choice.health && applyDamage(choice.health, "Hazard")) return;
      if (choice.stats)
        Object.keys(choice.stats).forEach(
          (k) => (state.stats[k] += choice.stats[k]),
        );
      if (choice.effect) {
        choice.effect();
        if (state.health <= 0) return;
      }
      renderScene(choice.next);
    });
    choices.appendChild(btn);
  });

  if (scene.cutscene && scene.autoAdvance && sceneChoices.length === 1) {
    setTimeout(() => {
      const choice = sceneChoices[0];
      if (choice.effect) {
        choice.effect();
        if (state.health <= 0) return;
      }
      renderScene(choice.next);
    }, 2800);
  }
}

// Initialize
resetGame();
renderScene("menu");
