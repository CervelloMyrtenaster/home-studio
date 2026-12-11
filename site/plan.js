const planWidth = 780;
const planHeight = 555;
const wallSegments = [
  [75,54,653,54],[653,54,653,37],[653,37,730,37],[730,37,730,452],
  [730,452,665,452],[518,452,494,452],[494,452,353,452],[353,452,353,488],
  [353,488,111,488],[111,488,111,294],[111,294,46,294],[46,294,46,193],
  [46,193,75,193],[75,193,75,54],[75,193,176,193],
  [186,54,186,105],[186,162,186,193],[176,193,314,193],[176,193,176,236],
  [176,279,176,294],[46,294,176,294],[353,247,353,488],
  [353,263,454,263],[503,263,518,263],[518,263,518,452],
  [405,54,405,153],[405,202,405,205],[405,205,418,205],
  [463,205,518,205],[518,205,518,54],
  [314,193,335,193],[375,193,405,193],
];
const glazing = [
  [122,488,307,488],[362,452,496,452],[523,452,665,452],[46,201,46,250]
];
const doors = [
  [186,162,-Math.PI/2,57,-1],[176,279,-Math.PI/2,43,-1],
  [353,247,-Math.PI/2,53,-1],[503,263,Math.PI,49,-1],
  [463,205,Math.PI,45,1],[335,193,0,40,-1],
  [730,40,Math.PI,64,-1],
];

function planPolygon(ctx, points) {
  ctx.beginPath();
  points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function roundedRect(ctx, x, y, width, height, radius, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function finishFor(room, finishId) {
  if (finishId && finishId !== "original") return finishes[finishId];
  switch (room.id) {
    case "main":
    case "small":
      return { color: "#e2ccb0", pattern: "wood" };
    case "bath":
    case "ensuite":
    case "balcony":
    case "service":
      return { color: "#d9ded3", pattern: "tile" };
    default:
      return { color: "#ede6d5", pattern: "tile" };
  }
}

function drawFloor(ctx, room, finishId, active, studio) {
  const finish = finishFor(room, finishId);
  ctx.save();
  planPolygon(ctx, room.shape);
  ctx.clip();
  ctx.fillStyle = finish.color;
  ctx.fillRect(0, 0, planWidth, planHeight);
  if (finish.pattern === "wood") {
    ctx.strokeStyle = "#55442f2c";
    ctx.lineWidth = 1;
    for (let y = 3; y < planHeight; y += 13) {
      line(ctx, 0, y, planWidth, y);
      for (let x = (y * 3) % 88; x < planWidth; x += 88) line(ctx, x, y, x, y + 13);
    }
  } else if (finish.pattern === "tile") {
    ctx.strokeStyle = "#63706a25";
    ctx.lineWidth = 1;
    for (let y = 4; y < planHeight; y += 27) line(ctx, 0, y, planWidth, y);
    for (let x = 12; x < planWidth; x += 27) line(ctx, x, 0, x, planHeight);
  }
  if (active && !studio) {
    ctx.fillStyle = "#dfb96865";
    ctx.fillRect(0, 0, planWidth, planHeight);
  }
  if (active && studio) {
    ctx.strokeStyle = "#617c63a0";
    ctx.lineWidth = 10;
    planPolygon(ctx, room.shape);
    ctx.stroke();
  }
  ctx.restore();
}

function drawArchitecture(ctx) {
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#8b9f94";
  ctx.strokeRect(494,452,176,71);
  ctx.strokeRect(75,54,111,139);
  ctx.strokeStyle = "#53645b";
  ctx.lineWidth = 8;
  ctx.lineCap = "square";
  wallSegments.forEach(segment => line(ctx, ...segment));
  ctx.fillStyle = "#53645b";
  [[46,439,69,49],[493,451,39,37],[666,429,69,59]].forEach(rect => ctx.fillRect(...rect));
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#b3c1b5";
  glazing.forEach(segment => line(ctx, ...segment));
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = "#637f75";
  glazing.forEach(segment => line(ctx, ...segment));

  ctx.strokeStyle = "#697d72";
  ctx.lineWidth = 1.65;
  doors.forEach(([x, y, angle, radius, direction]) => {
    const end = angle + direction * Math.PI / 2;
    ctx.beginPath();
    ctx.arc(x, y, radius, angle, end, direction < 0);
    ctx.stroke();
    line(ctx, x, y, x + Math.cos(end) * radius, y + Math.sin(end) * radius);
  });

  ctx.lineWidth = 2;
  for (const [x, y] of [[52, 199], [412, 60]]) {
    roundedRect(ctx, x, y, 64, 55, 1, "#bfcfc4", "#71867b");
    roundedRect(ctx, x + 77, y + 8, 23, 34, 9, "#f7f7ef", "#71867b");
    roundedRect(ctx, x + 3, y + 62, 25, 26, 3, "#f7f7ef", "#71867b");
  }
  roundedRect(ctx, 191, 59, 209, 35, 2, "#c5bba3", "#918e78");
  roundedRect(ctx, 194, 155, 126, 34, 2, "#c5bba3", "#918e78");
  roundedRect(ctx, 218, 65, 38, 22, 3, "#e2e1d2", "#888f80");
  roundedRect(ctx, 315, 64, 30, 24, 4, "#e3e9e1", "#888f80");
  roundedRect(ctx, 358, 60, 39, 33, 2, "#d6dcd1", "#888f80");
  ctx.strokeStyle = "#5e6d61";
  for (const x of [229, 245]) {
    ctx.beginPath();
    ctx.arc(x, 76, 5, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function pieceSize(piece) {
  const { width, height } = furniture[piece.kind];
  return piece.rotation % 180 ? [height, width] : [width, height];
}

function drawPiece(ctx, piece) {
  const item = furniture[piece.kind];
  const { width, height } = item;
  ctx.save();
  ctx.translate(piece.x, piece.y);
  ctx.rotate(piece.rotation * Math.PI / 180);
  ctx.lineWidth = 1.65;
  const edge = "#586353";
  roundedRect(ctx, -width / 2, -height / 2, width, height, piece.kind === "plant" ? width / 2 : 5, item.color, edge);
  ctx.strokeStyle = edge;
  switch (piece.kind) {
    case "sofa":
      roundedRect(ctx, -width / 2 + 7, -height / 2 + 8, width - 14, height - 15, 3, "#c2c7b2", edge);
      line(ctx, 0, -height / 2 + 8, 0, height / 2 - 7);
      break;
    case "bed":
      roundedRect(ctx, -width / 2 + 5, -height / 2 + 6, width / 2 - 7, 17, 4, "#f8eed4", edge);
      roundedRect(ctx, 2, -height / 2 + 6, width / 2 - 7, 17, 4, "#f8eed4", edge);
      line(ctx, -width / 2, -height / 2 + 29, width / 2, -height / 2 + 29);
      break;
    case "plant":
      for (const angle of [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2]) {
        line(ctx, 0, 0, Math.cos(angle) * 8, Math.sin(angle) * 8);
      }
      break;
    default:
      roundedRect(ctx, -width / 2 + 4, -height / 2 + 4, width - 8, height - 8, 3, null, edge);
  }
  ctx.restore();
}

function paintPlan(canvas, selectedRoom, design, studio = false, labels = false) {
  const ctx = canvas.getContext("2d");
  ctx.setTransform(canvas.width / planWidth, 0, 0, canvas.height / planHeight, 0, 0);
  ctx.fillStyle = studio ? "#f3efe5" : "#f6f4ec";
  ctx.fillRect(0, 0, planWidth, planHeight);
  ctx.strokeStyle = "#dddcd183";
  ctx.lineWidth = 1;
  for (let x = 6; x < planWidth; x += 18) line(ctx, x, 0, x, planHeight);
  for (let y = 6; y < planHeight; y += 18) line(ctx, 0, y, planWidth, y);
  rooms.forEach(room => drawFloor(ctx, room, design?.finishes[room.id], selectedRoom === room.id, studio));
  drawArchitecture(ctx);

  ctx.fillStyle = "#455c4f";
  ctx.font = '600 14px "Microsoft JhengHei",sans-serif';
  ctx.textAlign = "left";
  ctx.fillText("12F  /  D", 48, 519);
  for (const room of rooms) {
    if (!studio && !["living", "dining", "main", "small", "kitchen"].includes(room.id)) continue;
    ctx.textAlign = "center";
    ctx.font = (studio ? "600 14px " : "600 18px ") + '"Microsoft JhengHei",sans-serif';
    const pin = studio ? room.studioPin || room.pin : room.pin;
    ctx.fillText(room.name, pin[0], pin[1] + (labels ? 4 : studio ? 27 : 45));
  }
  design?.pieces.forEach(piece => drawPiece(ctx, piece));
}
