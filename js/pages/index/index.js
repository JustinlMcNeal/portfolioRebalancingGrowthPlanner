// js/pages/index/index.js
import { calculateAndRender } from "./table.js";
import { initGraph } from "./graph.js";

function initRebalancingPage() {
  const btn = document.getElementById("calculateBtn");
  if (btn) {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      calculateAndRender();
    });
  }

  const inputs = document.querySelectorAll(
    "#totalInvested, #currentCDs, #currentMM, #currentVTI, #currentVXUS, #currentSCHD"
  );
  inputs.forEach((input) => {
    input.addEventListener("input", () => calculateAndRender());
  });

  calculateAndRender();
}

document.addEventListener("DOMContentLoaded", () => {
  initRebalancingPage();
  initGraph();
});
