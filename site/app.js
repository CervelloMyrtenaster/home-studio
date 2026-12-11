const byId = id => document.getElementById(id);
const asset = filename => "./assets/" + filename;
const roomById = Object.fromEntries(rooms.map(room => [room.id, room]));
const storageKey = "home-studio:lake-river:12d:v1";
const stage = byId("stage");
const photoDialog = byId("photo-dialog");
const drawingsDialog = byId("drawings-dialog");
const resetDialog = byId("reset-dialog");
const layer = byId("furniture-layer");
const saveState = byId("save-state");
let tourRoom = rooms[0];
let studioRoom = rooms[0];
let angle = 0;
let selectedPiece = null;
let activeMode = null;
let design = loadDesign();

function makeButton(text, className, action) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = text;
  button.addEventListener("click", action);
  return button;
}

function togglePressed(container, value) {
  container.querySelectorAll("[data-value]").forEach(element => {
    element.setAttribute("aria-pressed", String(element.dataset.value === value));
  });
}

function planPins(container, onClick, studio = false) {
  rooms.forEach((room, index) => {
    const label = String(index + 1).padStart(2, "0");
    const button = makeButton(label, "plan-pin", () => onClick(room));
    button.dataset.value = room.id;
    button.title = room.name;
    button.setAttribute("aria-label", label + " " + room.name);
    const [x, y] = studio ? room.studioPin || room.pin : room.pin;
    button.style.left = x / planWidth * 100 + "%";
    button.style.top = y / planHeight * 100 + "%";
    container.append(button);
  });
}

function renderScene() {
  const [filename, heading, note, framing] = tourRoom.photos[angle];
  const label = tourRoom.name + "，" + heading;
  const image = byId("scene-image");
  image.src = asset(filename + ".webp");
  image.alt = label;
  image.style.setProperty("--framing", framing || "center");
  byId("scene-zone").textContent = tourRoom.zone + " / " + tourRoom.name;
  byId("scene-heading").textContent = heading;
  byId("scene-note").textContent = note;
  byId("scene-count").textContent = String(angle + 1).padStart(2, "0") + " / " + String(tourRoom.photos.length).padStart(2, "0");
  document.querySelectorAll("[data-photo-step]").forEach(button => {
    button.disabled = tourRoom.photos.length < 2;
  });
  byId("thumbs").querySelectorAll("button").forEach((button, index) => {
    if (index === angle) button.setAttribute("aria-current", "true");
    else button.removeAttribute("aria-current");
  });
  if (photoDialog.open) renderLightbox();
}

function setAngle(index) {
  angle = (index + tourRoom.photos.length) % tourRoom.photos.length;
  renderScene();
  const strip = byId("thumbs");
  const selected = strip.children[angle];
  if (selected.offsetLeft < strip.scrollLeft || selected.offsetLeft + selected.offsetWidth > strip.scrollLeft + strip.clientWidth) {
    const offset = selected.getBoundingClientRect().left - strip.getBoundingClientRect().left;
    strip.scrollLeft += offset - 4;
  }
}

function selectTour(room, fromStage = false) {
  tourRoom = room;
  angle = 0;
  const thumbs = byId("thumbs");
  thumbs.replaceChildren();
  room.photos.forEach(([filename, heading], index) => {
    const button = makeButton("", "thumb", () => setAngle(index));
    const img = document.createElement("img");
    img.src = asset(filename + "-thumb.webp");
    img.alt = "";
    button.title = heading;
    button.setAttribute("aria-label", heading);
    button.append(img);
    thumbs.append(button);
  });
  thumbs.scrollLeft = 0;

  const links = byId("scene-links");
  links.replaceChildren();
  room.next.forEach(id => {
    const destination = roomById[id];
    const button = makeButton(destination.name, "", () => selectTour(destination, true));
    button.setAttribute("aria-label", "前往" + destination.name);
    button.insertAdjacentHTML("beforeend", icon("arrow"));
    links.append(button);
  });
  if (fromStage) stage.focus({ preventScroll: true });
  paintPlan(byId("tour-plan"), room.id);
  togglePressed(byId("tour-pins"), room.id);
  togglePressed(byId("room-list"), room.id);
  renderScene();
}

function visitTourRoom(room) {
  selectTour(room);
  if (window.matchMedia("(max-width: 760px)").matches && stage.getBoundingClientRect().top < 0) {
    stage.focus({ preventScroll: true });
    stage.scrollIntoView({ block: "center" });
  }
}

function renderLightbox() {
  const [filename, heading] = tourRoom.photos[angle];
  const image = byId("lightbox-image");
  const title = tourRoom.name + " · " + heading;
  byId("photo-dialog-title").textContent = title;
  image.src = asset(filename + ".webp");
  image.alt = title;
  byId("lightbox-count").textContent = byId("scene-count").textContent;
}

function selectDrawing(index) {
  const [name, filename] = drawings[index];
  byId("drawing-image").src = asset(filename);
  byId("drawing-image").alt = name;
  byId("drawing-link").href = asset(filename);
  togglePressed(byId("drawing-tabs"), String(index));
}

function openDrawings() {
  if (!byId("drawing-image").hasAttribute("src")) selectDrawing(0);
  drawingsDialog.showModal();
}

function emptyDesign() {
  return { finishes: {}, pieces: [] };
}

function loadDesign() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (!saved || typeof saved !== "object") return emptyDesign();
    const validFinishes = Object.entries(saved.finishes || {}).filter(([room, finish]) =>
      Object.hasOwn(roomById, room) && Object.hasOwn(finishes, finish));
    const pieces = Array.isArray(saved.pieces) ? saved.pieces.filter(piece =>
      piece && typeof piece.id === "string" && Object.hasOwn(furniture, piece.kind) &&
      Object.hasOwn(roomById, piece.room) && roomById[piece.room].bounds &&
      Number.isFinite(piece.x) && Number.isFinite(piece.y) && [0,90,180,270].includes(piece.rotation)
    ).map(piece => clampPiece(piece, piece.x, piece.y)) : [];
    return { finishes: Object.fromEntries(validFinishes), pieces };
  } catch {
    return emptyDesign();
  }
}

function saveDesign() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(design));
    saveState.textContent = "已儲存於此裝置";
  } catch {
    saveState.textContent = "無法儲存於此裝置";
  }
}

function clampPiece(piece, x, y) {
  const [left, top, right, bottom] = roomById[piece.room].bounds;
  const [width, height] = pieceSize(piece);
  return {
    ...piece,
    x: Math.max(left + width / 2, Math.min(right - width / 2, x)),
    y: Math.max(top + height / 2, Math.min(bottom - height / 2, y)),
  };
}

function canFit(piece) {
  const [left, top, right, bottom] = roomById[piece.room].bounds;
  const [width, height] = pieceSize(piece);
  return width <= right - left && height <= bottom - top;
}

function setRoomFinish(finish) {
  if (finish === "original") delete design.finishes[studioRoom.id];
  else design.finishes[studioRoom.id] = finish;
  refreshStudio();
  saveDesign();
}

function selectStudio(room) {
  studioRoom = room;
  selectedPiece = null;
  refreshStudio();
}

function makePiece(room, kind) {
  if (!room.bounds) return null;
  const [left, top, right, bottom] = room.bounds;
  const piece = { room: room.id, kind, rotation: 0 };
  if (!canFit(piece)) piece.rotation = 90;
  if (!canFit(piece)) return null;
  return clampPiece(piece, (left + right) / 2, (top + bottom) / 2);
}

function addFurniture(kind) {
  const piece = makePiece(studioRoom, kind);
  if (!piece) return;
  piece.id = globalThis.crypto?.randomUUID?.() || Date.now() + "-" + Math.random().toString(36).slice(2);
  const alreadyHere = design.pieces.filter(existing => existing.room === piece.room).length;
  const offset = (alreadyHere % 5) * 10;
  design.pieces.push(clampPiece(piece, piece.x + offset, piece.y + offset));
  selectedPiece = piece.id;
  refreshStudio();
  saveDesign();
  layer.querySelector("[aria-pressed=true]")?.focus();
}

function updatePiece(next) {
  const index = design.pieces.findIndex(piece => piece.id === next.id);
  if (index !== -1) design.pieces[index] = next;
}

function setPiecePosition(button, piece) {
  const [width, height] = pieceSize(piece);
  button.style.left = piece.x / planWidth * 100 + "%";
  button.style.top = piece.y / planHeight * 100 + "%";
  button.style.width = width / planWidth * 100 + "%";
  button.style.height = height / planHeight * 100 + "%";
}

function getSelectedPiece() {
  return design.pieces.find(piece => piece.id === selectedPiece);
}

function changePieceSelection(piece) {
  selectedPiece = piece.id;
  studioRoom = roomById[piece.room];
  refreshStudioSettings();
  layer.querySelectorAll("button").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.id === selectedPiece));
  });
  paintStudio();
}

function enableMove(button) {
  let drag = null;
  const targetPiece = () => design.pieces.find(piece => piece.id === button.dataset.id);

  button.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    const piece = targetPiece();
    changePieceSelection(piece);
    const board = layer.getBoundingClientRect();
    drag = {
      pointerId: event.pointerId, startX: event.clientX, startY: event.clientY,
      x: piece.x, y: piece.y, scaleX: planWidth / board.width, scaleY: planHeight / board.height,
    };
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener("pointermove", event => {
    if (drag?.pointerId !== event.pointerId) return;
    const piece = clampPiece(targetPiece(),
      drag.x + (event.clientX - drag.startX) * drag.scaleX,
      drag.y + (event.clientY - drag.startY) * drag.scaleY);
    updatePiece(piece);
    setPiecePosition(button, piece);
    paintStudio();
  });
  for (const eventName of ["pointerup", "lostpointercapture"]) {
    button.addEventListener(eventName, event => {
      if (drag?.pointerId !== event.pointerId) return;
      drag = null;
      saveDesign();
    });
  }
  button.addEventListener("keydown", event => {
    const direction = { ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,-1], ArrowDown: [0,1] }[event.key];
    if (!direction) return;
    event.preventDefault();
    const piece = targetPiece();
    const step = event.shiftKey ? 12 : 3;
    const next = clampPiece(piece, piece.x + direction[0] * step, piece.y + direction[1] * step);
    updatePiece(next);
    setPiecePosition(button, next);
    changePieceSelection(next);
    saveDesign();
  });
}

function paintStudio() {
  paintPlan(byId("studio-plan"), studioRoom.id, design, true);
}

function refreshStudioSettings() {
  byId("studio-room").value = studioRoom.id;
  togglePressed(byId("studio-pins"), studioRoom.id);
  togglePressed(byId("finishes"), design.finishes[studioRoom.id] || "original");
  byId("catalog").querySelectorAll("button").forEach(button => {
    button.disabled = !makePiece(studioRoom, button.dataset.value);
  });
  byId("catalog").hidden = !studioRoom.bounds;
  byId("catalog-note").hidden = Boolean(studioRoom.bounds);
  const piece = getSelectedPiece();
  byId("selection-tools").hidden = !piece;
  if (piece) {
    byId("selection-title").textContent = furniture[piece.kind].name;
    byId("rotate-furniture").disabled = !canFit({ ...piece, rotation: (piece.rotation + 90) % 360 });
  }
}

function refreshStudio() {
  refreshStudioSettings();
  layer.replaceChildren();
  for (const piece of design.pieces) {
    const button = makeButton("", "piece", () => changePieceSelection(design.pieces.find(item => item.id === piece.id)));
    button.dataset.id = piece.id;
    const label = roomById[piece.room].name + " " + furniture[piece.kind].name;
    button.title = label;
    button.setAttribute("aria-label", label);
    button.setAttribute("aria-pressed", String(piece.id === selectedPiece));
    setPiecePosition(button, piece);
    enableMove(button);
    layer.append(button);
  }
  paintStudio();
}

function exportDesign() {
  const plan = document.createElement("canvas");
  plan.width = 1560;
  plan.height = 1110;
  paintPlan(plan, null, design, true, true);
  const output = document.createElement("canvas");
  output.width = plan.width;
  output.height = plan.height + 184;
  const ctx = output.getContext("2d");
  ctx.fillStyle = "#f3efe5";
  ctx.fillRect(0, 0, output.width, output.height);
  ctx.drawImage(plan, 0, 102);
  ctx.fillStyle = "#25372e";
  ctx.font = 'bold 44px "Microsoft JhengHei",sans-serif';
  ctx.fillText("碧湖海川 12F・D 戶｜裝潢配置", 90, 79);
  ctx.font = '24px "Microsoft JhengHei",sans-serif';
  ctx.fillText("格局與家具尺寸為示意，施工尺寸請以實測為準。", 90, output.height - 34);
  output.toBlob(blob => {
    if (!blob) return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "碧湖海川-12F-D-裝潢配置.png";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1500);
  });
}

function showMode() {
  const mode = location.hash === "#studio" ? "studio" : "tour";
  if (mode === "studio" && activeMode === "tour") selectStudio(tourRoom);
  activeMode = mode;
  byId("tour-view").hidden = mode !== "tour";
  byId("studio-view").hidden = mode !== "studio";
  document.querySelectorAll("[data-mode]").forEach(link => {
    if (link.dataset.mode === mode) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  byId("intro-copy").textContent = mode === "tour"
    ? "沿著平面圖走訪各個空間，從實拍照片認識家的樣子。"
    : "在格局圖上試排家具、搭配地坪，保存自己的配置。";
}

document.querySelectorAll("[data-icon]").forEach(element => {
  element.innerHTML = icon(element.dataset.icon);
});

planPins(byId("tour-pins"), visitTourRoom);
planPins(byId("studio-pins"), selectStudio, true);
rooms.forEach((room, index) => {
  const button = makeButton("", "room-button", () => visitTourRoom(room));
  button.dataset.value = room.id;
  const number = document.createElement("i");
  number.textContent = String(index + 1).padStart(2, "0");
  number.setAttribute("aria-hidden", "true");
  button.append(number, room.name);
  byId("room-list").append(button);
  byId("studio-room").add(new Option(room.name, room.id));
});
byId("room-count").textContent = rooms.length + " 個空間";

drawings.forEach(([name], index) => {
  const button = makeButton(name, "", () => selectDrawing(index));
  button.dataset.value = String(index);
  byId("drawing-tabs").append(button);
});

Object.entries(finishes).forEach(([id, finish]) => {
  const button = makeButton("", "finish", () => setRoomFinish(id));
  button.dataset.value = id;
  const swatch = document.createElement("i");
  swatch.style.background = finish.color;
  button.append(swatch, finish.name);
  byId("finishes").append(button);
});

Object.entries(furniture).forEach(([id, item]) => {
  const button = makeButton("", "", () => addFurniture(id));
  button.dataset.value = id;
  button.innerHTML = icon(item.icon);
  button.append(item.name);
  byId("catalog").append(button);
});

document.querySelectorAll("[data-open-drawings]").forEach(button => button.addEventListener("click", openDrawings));
document.querySelectorAll("[data-close]").forEach(button => button.addEventListener("click", () => button.closest("dialog").close()));
document.querySelectorAll("[data-photo-step]").forEach(button => button.addEventListener("click", () => setAngle(angle + Number(button.dataset.photoStep))));
byId("open-photo").addEventListener("click", () => {
  renderLightbox();
  photoDialog.showModal();
});
for (const target of [stage, photoDialog]) {
  target.addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    setAngle(angle + (event.key === "ArrowLeft" ? -1 : 1));
  });
}
let touchStart = null;
stage.addEventListener("touchstart", event => {
  touchStart = event.touches.length === 1 && !event.target.closest("button") ? event.touches[0] : null;
}, { passive: true });
stage.addEventListener("touchend", event => {
  if (!touchStart) return;
  const touch = event.changedTouches[0];
  const dx = touch.clientX - touchStart.clientX;
  const dy = touch.clientY - touchStart.clientY;
  touchStart = null;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) setAngle(angle + (dx < 0 ? 1 : -1));
});
stage.addEventListener("touchcancel", () => { touchStart = null; });

byId("studio-room").addEventListener("change", event => selectStudio(roomById[event.target.value]));
byId("rotate-furniture").addEventListener("click", () => {
  const piece = getSelectedPiece();
  const next = { ...piece, rotation: (piece.rotation + 90) % 360 };
  if (!canFit(next)) return;
  updatePiece(clampPiece(next, next.x, next.y));
  refreshStudio();
  saveDesign();
});
byId("remove-furniture").addEventListener("click", () => {
  design.pieces = design.pieces.filter(piece => piece.id !== selectedPiece);
  selectedPiece = null;
  refreshStudio();
  saveDesign();
  byId("studio-room").focus();
});
byId("reset-studio").addEventListener("click", () => resetDialog.showModal());
byId("confirm-reset").addEventListener("click", () => {
  design = emptyDesign();
  selectedPiece = null;
  refreshStudio();
  saveDesign();
  resetDialog.close();
});
byId("export").addEventListener("click", exportDesign);

selectTour(tourRoom);
refreshStudio();
if (design.pieces.length || Object.keys(design.finishes).length) saveState.textContent = "已載入本機配置";
showMode();
window.addEventListener("hashchange", showMode);
