// =====================================================================
// LACING COACH
//
//   1. Settings
//   2. Techniques: all texts of step 2, easy to change
//   3. Step 1 and 2: choose a problem and show the lacing
//   4. The Teachable Machine model
//   5. Step 3 with the camera
//   6. Step 3 with a photo
//   7. Showing the result
// =====================================================================


// ---------- 1. SETTINGS ----------

// In Teachable Machine: Export Model > Tensorflow.js > Download my model.
// Unzip it and put model.json, metadata.json and weights.bin in a folder
// called "model" in this repo. The site then finds the model by itself.
const MODEL_URL = "./model/";

const SURE_ENOUGH = 0.85; // the model has to be at least 85% sure ...
const HOLD_TIME = 2000;   // ... for 2 seconds (2000 milliseconds) before we show a result


// ---------- 2. TECHNIQUES ----------

// The names ("Standard", "Heel lock", ...) must be exactly the same as the
// class names in Teachable Machine and as data-technique in index.html.
//   why   = what this lacing does for you
//   steps = the short steps, add or remove lines as you like
//   photo = the photo in your /images folder (until then: "Photo coming soon")
//   check = what to look at if the camera sees another lacing
const TECHNIQUES = {
  "Standard": {
    why: "The basic lacing, when nothing bothers you.",
    steps: [
      "Start at the bottom, with both ends of the lace equally long.",
      "Cross the laces and go through the next holes.",
      "Repeat this up to the top and tie your bow."
    ],
    photo: "images/standard.jpg",
    check: "Check that the laces cross between every pair of holes, from bottom to top."
  },

  "Heel lock": {
    why: "Keeps your heel from slipping.",
    steps: [
      "Lace as usual, up to the second-to-last holes.",
      "On each side, go through the top hole on the same side, so you get a small loop.",
      "Cross the laces and put each one through the loop on the other side.",
      "Pull tight and tie your bow."
    ],
    photo: "images/heel-lock.jpg",
    check: "Check the top holes: you need a small loop on each side, with the other lace going through it."
  },

  "Window": {
    why: "Takes pressure off the top of your foot.",
    steps: [
      "Lace as usual, up to the spot where it presses.",
      "Don't cross there. Go straight up to the next hole on both sides.",
      "Then cross again, up to the top, and tie your bow."
    ],
    photo: "images/window.jpg",
    check: "Check the spot where it presses: the laces should go straight up there, without crossing."
  },

  "Wide forefoot": {
    why: "Gives your forefoot more room.",
    steps: [
      "Start at the bottom, but don't cross the laces yet.",
      "First go straight up to the next hole on each side.",
      "Start crossing higher up, go on to the top and tie your bow."
    ],
    photo: "images/wide-forefoot.jpg",
    check: "Check the bottom holes: the laces should go straight up there and only cross higher up."
  }
};


// ---------- 3. STEP 1 AND 2: CHOOSE AND RELACE ----------

const step1 = document.getElementById("step-1");
const step2 = document.getElementById("step-2");
const step3 = document.getElementById("step-3");
const choiceButtons = document.querySelectorAll(".choice");

let chosen = ""; // the technique the runner needs, for example "Heel lock"

choiceButtons.forEach(button => {
  button.addEventListener("click", () => chooseTechnique(button.dataset.technique));
});

function chooseTechnique(name) {
  chosen = name;
  const technique = TECHNIQUES[name];

  // Step 1: colour the chosen button
  choiceButtons.forEach(button => {
    button.setAttribute("aria-pressed", button.dataset.technique === name);
  });

  // Step 2: fill in the texts
  document.getElementById("technique-name").textContent = name;
  document.getElementById("technique-why").textContent = technique.why;
  document.getElementById("technique-steps").innerHTML =
    technique.steps.map(step => `<li>${step}</li>`).join("");

  // Step 2: the photo covers the text "Photo coming soon".
  // Is there no photo yet? Then the img removes itself and you see the text.
  document.getElementById("technique-photo").innerHTML = `
    <p>Photo coming soon</p>
    <img src="${technique.photo}" alt="Shoe with ${name} lacing" onerror="this.remove()" />`;

  document.getElementById("technique-hint").hidden = true;
  document.getElementById("technique").hidden = false;

  // "done" makes the blue line run on to the next step (see style.css)
  step1.classList.add("done");
  step2.classList.remove("done");

  resetCheck();
  step2.scrollIntoView();
}

document.getElementById("done-btn").addEventListener("click", () => {
  step2.classList.add("done");
});


// ---------- 4. THE TEACHABLE MACHINE MODEL ----------

let model = null; // stays empty as long as there is no model in the /model folder

// What step 3 says before the check starts (title and text)
let readyMessage = ["Loading the model", "This takes a few seconds."];

async function initTeachableMachine() {
  const modelURL = MODEL_URL + "model.json";
  const metadataURL = MODEL_URL + "metadata.json";

  if (await fileExists(modelURL)) {
    try {
      model = await tmImage.load(modelURL, metadataURL);
      readyMessage = ["Ready to check", "Hold your phone above your shoe, with the laces in the middle of the picture."];

      // Is a class name not exactly the same? Then the console (F12) tells you which one.
      const labels = model.getClassLabels();
      Object.keys(TECHNIQUES).forEach(name => {
        if (!labels.includes(name)) console.warn(`"${name}" is not a class in your model. Your classes:`, labels);
      });
    } catch (error) {
      console.error("The model could not be loaded:", error);
      readyMessage = ["The model doesn't load", "Check your internet connection and reload the page."];
    }
  } else {
    readyMessage = ["Model coming soon", "We can't recognise your lacing yet, but you can already try the camera."];
  }

  updateMessage();
}

async function fileExists(url) {
  try {
    const response = await fetch(url);
    return response.ok;
  } catch (error) {
    return false;
  }
}

// Wait until the page and the Teachable Machine library are loaded, then load the model
const pageLoaded = new Promise(resolve => window.addEventListener("load", resolve));
const modelReady = pageLoaded.then(initTeachableMachine);

// Safety net: if the model suddenly stops working, say so instead of doing nothing
window.addEventListener("unhandledrejection", () => {
  resetCheck();
  showMessage("", "The check stopped working", "Reload the page and try again.");
});


// ---------- 5. STEP 3 WITH THE CAMERA ----------

const startBtn = document.getElementById("start-btn");
const webcam = document.getElementById("webcam");

let cameraOn = false;

startBtn.addEventListener("click", () => {
  if (cameraOn) {
    resetCheck();
  } else {
    startCamera();
  }
});

async function startCamera() {
  startBtn.disabled = true; // no second click while the browser asks for permission

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" } // on a phone: the camera on the back
    });
    resetCheck();
    webcam.srcObject = stream;
    webcam.hidden = false;
    await webcam.play();

    cameraOn = true;
    startBtn.textContent = "Stop camera";
    step2.classList.add("done");
    updateMessage();
  } catch (error) {
    console.error("The camera does not start:", error);
    resetCheck();
    showMessage("", "The camera doesn't start", "Allow the camera in your browser, or upload a photo instead.");
  }

  startBtn.disabled = false;
}

function stopCamera() {
  if (webcam.srcObject) {
    webcam.srcObject.getTracks().forEach(track => track.stop());
  }
  webcam.srcObject = null;
  webcam.hidden = true;
  cameraOn = false;
  startBtn.textContent = "Start camera";
}

// Switch the camera off when the runner leaves the page
document.addEventListener("visibilitychange", () => {
  if (document.hidden && cameraOn) resetCheck();
});

// This loop always runs, but it only does something when the camera is on and there is a model
async function loop() {
  if (cameraOn && model) {
    const prediction = await model.predict(webcam);
    if (cameraOn) checkCamera(prediction); // still on? then use the prediction
  }
  window.requestAnimationFrame(loop);
}
loop();

let average = [];  // the average of the last predictions
let seenName = ""; // the technique the model is sure about right now ...
let seenSince = 0; // ... and since when

function checkCamera(prediction) {
  // Mix each prediction with the ones before, so the bar moves calmly instead of flickering
  average = prediction.map((p, i) => ({
    className: p.className,
    probability: 0.9 * (average[i] ? average[i].probability : 0) + 0.1 * p.probability
  }));
  const name = readPrediction(average);

  // Not sure any more, or sure about something else? Then the lap starts again.
  if (name !== seenName) {
    seenName = name;
    seenSince = Date.now();
  }

  // The blue line runs around the camera as long as the model stays sure
  const lap = seenName ? (Date.now() - seenSince) / HOLD_TIME : 0;
  setLap(lap);
  if (lap >= 1) showResult(seenName);
}


// ---------- 6. STEP 3 WITH A PHOTO ----------

const photoInput = document.getElementById("photo-input");
const canvas = document.getElementById("output-canvas");

photoInput.addEventListener("change", () => {
  if (photoInput.files.length === 0) return;

  const photo = new Image();
  photo.onload = () => checkPhoto(photo);
  photo.onerror = () => showMessage("", "This photo doesn't open", "Try another one, for example a JPG.");
  photo.src = URL.createObjectURL(photoInput.files[0]);
  photoInput.value = ""; // so you can choose the same photo again
});

async function checkPhoto(photo) {
  resetCheck();
  step2.classList.add("done");
  drawSquare(photo, photo.naturalWidth, photo.naturalHeight);

  await modelReady;
  if (!model) return; // the message already says "Model coming soon"

  const prediction = await model.predict(canvas);
  if (canvas.hidden) return; // the runner already went on with something else

  const name = readPrediction(prediction);
  if (name) {
    setLap(1);
    showResult(name);
  } else {
    showMessage("", "Not sure about this photo", "Try another one in good light, with all the laces in the picture.");
  }
}

// Draw the middle square of a photo (or of the camera) on the canvas.
// Teachable Machine looks at the same square.
function drawSquare(source, width, height) {
  const size = Math.min(width, height);
  canvas.getContext("2d").drawImage(
    source,
    (width - size) / 2, (height - size) / 2, size, size, // take the middle square ...
    0, 0, canvas.width, canvas.height                    // ... and fill the canvas with it
  );
  canvas.hidden = false;
}


// ---------- 7. SHOWING THE RESULT ----------

const message = document.getElementById("message");
const messageTitle = document.getElementById("message-title");
const messageText = document.getElementById("message-text");
const confidence = document.getElementById("label-container");

// Shows the best class in the bar.
// Gives back its name, or "" if the model is not sure enough.
function readPrediction(prediction) {
  const best = prediction.reduce((a, b) => (b.probability > a.probability ? b : a));
  const percent = Math.round(best.probability * 100) + "%";

  confidence.hidden = false;
  document.getElementById("seen-name").textContent = best.className;
  document.getElementById("seen-percent").textContent = percent + " sure";
  document.getElementById("bar-fill").style.width = percent;

  const isSure = best.probability >= SURE_ENOUGH;
  const isTechnique = best.className in TECHNIQUES; // not for an extra class like "No shoe"
  return isSure && isTechnique ? best.className : "";
}

function showResult(name) {
  if (name === chosen) {
    // Right: keep the last picture, switch off the camera and cross the finish line
    if (cameraOn) {
      drawSquare(webcam, webcam.videoWidth, webcam.videoHeight);
      stopCamera();
    }
    step3.classList.add("finished");
    showMessage("good", `${name} detected, you're good to go`, "Check your other shoe too, then enjoy your run.");
  } else if (chosen) {
    showMessage("fix", `This looks like ${name}`, `We expected ${chosen}. ${TECHNIQUES[chosen].check}`);
  } else {
    showMessage("fix", `This looks like ${name}`, "Choose an answer in step 1 to know if this lacing fits you.");
  }
}

// look: "" = neutral, "fix" = blue, "good" = green with a check mark
function showMessage(look, title, text) {
  if (messageTitle.textContent === title) return; // it is already there
  message.className = "message " + look;
  messageTitle.textContent = title;
  messageText.textContent = text;
}

// The message for when there is no result yet
function updateMessage() {
  if (cameraOn && model) {
    showMessage("", "Looking at your laces", "Hold still until the blue line is all the way around. No line? Get closer or find more light.");
  } else {
    showMessage("", readyMessage[0], readyMessage[1]);
  }
}

// How far the line around the camera is: 0 = start, 1 = full lap
function setLap(part) {
  document.getElementById("lap-line").style.strokeDashoffset = 100 - 100 * Math.min(part, 1);
}

// Back to the beginning of step 3
function resetCheck() {
  stopCamera();
  average = [];
  seenName = "";
  canvas.hidden = true;
  confidence.hidden = true;
  step3.classList.remove("finished");
  setLap(0);
  updateMessage();
}
