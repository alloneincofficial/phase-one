"use strict";

const video = document.querySelector("#video");
const videoFile = document.querySelector("#video-file");
const emptyState = document.querySelector("#empty-state");
const videoLabel = document.querySelector("#video-label");
const scrubber = document.querySelector("#scrubber");
const playButton = document.querySelector("#play-button");
const currentTimeLabel = document.querySelector("#current-time");
const durationLabel = document.querySelector("#duration");
const markerRows = document.querySelector("#marker-rows");
const emptyMarkers = document.querySelector("#empty-markers");
const exportButton = document.querySelector("#export-button");
const totalTime = document.querySelector("#total-time");
const markerCount = document.querySelector("#marker-count");
const distanceUnit = document.querySelector("#distance-unit");
const sessionName = document.querySelector("#session-name");
const sessionState = document.querySelector("#session-state");
const fullscreenButton = document.querySelector("#fullscreen-button");

const STORAGE_KEY = "sprintlab-session-v1";
let markers = [];
let objectUrl = null;
let markerId = 0;

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00.000";
  const minutes = Math.floor(seconds / 60);
  const wholeSeconds = Math.floor(seconds % 60);
  const milliseconds = Math.floor((seconds % 1) * 1000);
  return `${String(minutes).padStart(2, "0")}:${String(wholeSeconds).padStart(2, "0")}.${String(milliseconds).padStart(3, "0")}`;
}

function saveSession() {
  const data = {
    name: sessionName.value,
    unit: distanceUnit.value,
    markers: markers.map(({ id, type, time, distance }) => ({ id, type, time, distance }))
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    sessionState.textContent = "· SAVED LOCALLY";
  } catch (error) {
    sessionState.textContent = "· NOT SAVED";
    console.error("Could not save this session in local storage.", error);
  }
}

function restoreSession() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return;
    const data = JSON.parse(saved);
    if (!data || !Array.isArray(data.markers)) return;
    sessionName.value = typeof data.name === "string" ? data.name : "";
    distanceUnit.value = data.unit === "yd" ? "yd" : "m";
    markers = data.markers
      .filter((marker) => marker && typeof marker.type === "string" && Number.isFinite(marker.time))
      .map((marker) => ({
        id: Number.isSafeInteger(marker.id) ? marker.id : ++markerId,
        type: marker.type,
        time: Math.max(0, marker.time),
        distance: marker.distance === "" || marker.distance == null ? "" : Number(marker.distance)
      }));
    markerId = Math.max(0, ...markers.map((marker) => marker.id));
    renderMarkers();
  } catch (error) {
    console.error("Could not restore the saved session.", error);
  }
}

function orderedMarkers() {
  return [...markers].sort((a, b) => a.time - b.time || a.id - b.id);
}

function renderMarkers() {
  const ordered = orderedMarkers();
  markerRows.replaceChildren();
  emptyMarkers.hidden = ordered.length > 0;
  markerCount.textContent = String(ordered.length);
  exportButton.disabled = ordered.length === 0;

  const start = ordered.find((marker) => marker.type === "Start");
  const finish = ordered.find((marker) => marker.type === "Finish");
  totalTime.textContent = start && finish && finish.time >= start.time
    ? formatTime(finish.time - start.time)
    : "—";

  ordered.forEach((marker, index) => {
    const previous = ordered[index - 1];
    const row = document.createElement("tr");
    const markerCell = document.createElement("td");
    const markerName = document.createElement("span");
    markerName.className = "marker-name";
    const dot = document.createElement("span");
    dot.className = `marker-dot ${marker.type.toLowerCase()}`;
    dot.setAttribute("aria-hidden", "true");
    const name = document.createElement("span");
    name.textContent = marker.type;
    markerName.append(dot, name);
    markerCell.append(markerName);

    const timeCell = document.createElement("td");
    timeCell.textContent = formatTime(marker.time);

    const splitCell = document.createElement("td");
    if (previous) {
      const splitDetail = document.createElement("span");
      splitDetail.className = "split-detail";
      const splitTime = document.createElement("span");
      splitTime.textContent = formatTime(marker.time - previous.time);
      splitDetail.append(splitTime);
      const distanceDelta = marker.distance !== "" && previous.distance !== ""
        ? Number(marker.distance) - Number(previous.distance)
        : "";
      if (distanceDelta !== "" && marker.time > previous.time) {
        const speed = document.createElement("span");
        speed.className = "speed-sub";
        speed.textContent = `${(distanceDelta / (marker.time - previous.time)).toFixed(2)} ${distanceUnit.value}/s`;
        splitDetail.append(speed);
      }
      splitCell.append(splitDetail);
    } else {
      splitCell.textContent = "—";
    }

    const distanceCell = document.createElement("td");
    const distanceInput = document.createElement("input");
    distanceInput.className = "distance-input";
    distanceInput.type = "number";
    distanceInput.min = "0";
    distanceInput.step = "any";
    distanceInput.inputMode = "decimal";
    distanceInput.placeholder = "—";
    distanceInput.setAttribute("aria-label", `${marker.type} distance in ${distanceUnit.value === "m" ? "meters" : "yards"}`);
    distanceInput.value = marker.distance;
    distanceInput.addEventListener("change", () => {
      const value = distanceInput.value.trim();
      marker.distance = value === "" ? "" : Math.max(0, Number(value));
      renderMarkers();
      saveSession();
    });
    distanceCell.append(distanceInput);

    const actionCell = document.createElement("td");
    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-marker";
    deleteButton.type = "button";
    deleteButton.textContent = "×";
    deleteButton.setAttribute("aria-label", `Remove ${marker.type} marker at ${formatTime(marker.time)}`);
    deleteButton.addEventListener("click", () => {
      markers = markers.filter((item) => item.id !== marker.id);
      renderMarkers();
      saveSession();
    });
    actionCell.append(deleteButton);
    row.append(markerCell, timeCell, splitCell, distanceCell, actionCell);
    markerRows.append(row);
  });
}

function setVideo(file) {
  if (!file || !file.type.startsWith("video/")) {
    sessionState.textContent = "· CHOOSE A VIDEO FILE";
    return;
  }
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = URL.createObjectURL(file);
  video.src = objectUrl;
  video.hidden = false;
  emptyState.hidden = true;
  videoLabel.textContent = file.name.toUpperCase();
  sessionState.textContent = "· LOADING VIDEO";
  video.load();
}

function addMarker(type) {
  if (!Number.isFinite(video.duration) || video.duration <= 0) return;
  markers.push({ id: ++markerId, type, time: video.currentTime, distance: "" });
  renderMarkers();
  saveSession();
}

function csvEscape(value) {
  const text = String(value ?? "");
  return `"${text.replaceAll('"', '""')}"`;
}

function exportCsv() {
  const ordered = orderedMarkers();
  if (!ordered.length) return;
  const unit = distanceUnit.value;
  const rows = [["Marker", "Time (seconds)", "Timecode", "Split (seconds)", `Distance (${unit})`, `Average speed (${unit}/s)`]];
  ordered.forEach((marker, index) => {
    const previous = ordered[index - 1];
    const elapsed = previous ? marker.time - previous.time : "";
    const delta = previous && marker.distance !== "" && previous.distance !== ""
      ? Number(marker.distance) - Number(previous.distance)
      : "";
    const speed = elapsed > 0 && delta !== "" ? (delta / elapsed).toFixed(3) : "";
    rows.push([
      marker.type,
      marker.time.toFixed(3),
      formatTime(marker.time),
      elapsed === "" ? "" : elapsed.toFixed(3),
      marker.distance,
      speed
    ]);
  });
  const content = rows.map((row) => row.map(csvEscape).join(",")).join("\r\n");
  const blob = new Blob([`\uFEFF${content}`], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${(sessionName.value.trim() || "sprint-session").replace(/[^\w-]+/g, "-")}-splits.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

videoFile.addEventListener("change", () => setVideo(videoFile.files?.[0]));
video.addEventListener("loadedmetadata", () => {
  scrubber.max = String(video.duration);
  scrubber.value = "0";
  durationLabel.textContent = formatTime(video.duration);
  playButton.disabled = false;
  scrubber.disabled = false;
  fullscreenButton.disabled = false;
  document.querySelectorAll(".marker-button").forEach((button) => { button.disabled = false; });
  sessionState.textContent = "· VIDEO READY";
});
video.addEventListener("timeupdate", () => {
  scrubber.value = String(video.currentTime);
  currentTimeLabel.textContent = formatTime(video.currentTime);
});
video.addEventListener("ended", () => { playButton.textContent = "▶"; playButton.setAttribute("aria-label", "Play video"); });
video.addEventListener("error", () => {
  sessionState.textContent = "· VIDEO COULD NOT BE PLAYED";
  video.hidden = true;
  emptyState.hidden = false;
});
playButton.addEventListener("click", async () => {
  if (video.paused) {
    try {
      await video.play();
      playButton.textContent = "Ⅱ";
      playButton.setAttribute("aria-label", "Pause video");
    } catch (error) {
      sessionState.textContent = "· PLAYBACK FAILED";
      console.error("Could not play this video.", error);
    }
  } else {
    video.pause();
    playButton.textContent = "▶";
    playButton.setAttribute("aria-label", "Play video");
  }
});
video.addEventListener("pause", () => { playButton.textContent = "▶"; playButton.setAttribute("aria-label", "Play video"); });
scrubber.addEventListener("input", () => {
  video.currentTime = Number(scrubber.value);
  currentTimeLabel.textContent = formatTime(video.currentTime);
});
document.querySelectorAll(".marker-button").forEach((button) => {
  button.addEventListener("click", () => addMarker(button.dataset.marker));
});
fullscreenButton.addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.querySelector("#video-stage").requestFullscreen();
  } catch (error) {
    sessionState.textContent = "· FULLSCREEN UNAVAILABLE";
    console.error("Could not change fullscreen mode.", error);
  }
});
exportButton.addEventListener("click", exportCsv);
sessionName.addEventListener("input", saveSession);
distanceUnit.addEventListener("change", () => { renderMarkers(); saveSession(); });
const videoStage = document.querySelector("#video-stage");
videoStage.addEventListener("dragover", (event) => {
  event.preventDefault();
  videoStage.classList.add("drag-over");
});
videoStage.addEventListener("dragleave", (event) => {
  if (!videoStage.contains(event.relatedTarget)) videoStage.classList.remove("drag-over");
});
videoStage.addEventListener("drop", (event) => {
  event.preventDefault();
  videoStage.classList.remove("drag-over");
  setVideo(event.dataTransfer?.files?.[0]);
});
window.addEventListener("beforeunload", () => {
  if (objectUrl) URL.revokeObjectURL(objectUrl);
});

restoreSession();
