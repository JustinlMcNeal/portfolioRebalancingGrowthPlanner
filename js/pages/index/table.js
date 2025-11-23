// js/pages/index/table.js

function toNumber(value) {
  const n = parseFloat(value);
  return isNaN(n) ? 0 : n;
}

function formatMoney(num) {
  return num.toFixed(2);
}

function setDiffText(id, value) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = formatMoney(value);
  el.classList.remove("text-emerald-400", "text-red-400");

  if (value > 0.005) {
    el.classList.add("text-emerald-400"); // need to add
  } else if (value < -0.005) {
    el.classList.add("text-red-400"); // need to remove
  }
}

export function calculateAndRender() {
  const curCDs = toNumber(document.getElementById("currentCDs").value);
  const curMM = toNumber(document.getElementById("currentMM").value);
  const curVTI = toNumber(document.getElementById("currentVTI").value);
  const curVXUS = toNumber(document.getElementById("currentVXUS").value);
  const curSCHD = toNumber(document.getElementById("currentSCHD").value);

  const currentTotal = curCDs + curMM + curVTI + curVXUS + curSCHD;

  const cdPercent = 0.35;
  const vtiPercent = 0.30;
  const vxusPercent = 0.20;
  const schdPercent = 0.15;

  const totalInput = parseFloat(document.getElementById("totalInvested").value);
  let total;

  if (!isNaN(totalInput) && totalInput > 0) {
    total = totalInput;
  } else {
    const anchors = [];

    const anchorCDTotal = curCDs + curMM;
    if (anchorCDTotal > 0.005) {
      anchors.push({ amount: anchorCDTotal, percent: cdPercent });
    }
    if (curVTI > 0.005) {
      anchors.push({ amount: curVTI, percent: vtiPercent });
    }
    if (curVXUS > 0.005) {
      anchors.push({ amount: curVXUS, percent: vxusPercent });
    }
    if (curSCHD > 0.005) {
      anchors.push({ amount: curSCHD, percent: schdPercent });
    }

    if (anchors.length === 1) {
      total = anchors[0].amount / anchors[0].percent;
    } else {
      total = currentTotal;
    }
  }

  const targetCDTotal = total * cdPercent;
  const targetVTI = total * vtiPercent;
  const targetVXUS = total * vxusPercent;
  const targetSCHD = total * schdPercent;

  const fullCDs = Math.floor(targetCDTotal / 1000) * 1000;
  const targetMM = targetCDTotal - fullCDs;

  const currentCDTotal = curCDs + curMM;

  document.getElementById("targetTotal").textContent = formatMoney(total);
  document.getElementById("targetCDTotal").textContent = formatMoney(targetCDTotal);
  document.getElementById("targetCDs").textContent = formatMoney(fullCDs);
  document.getElementById("targetMM").textContent = formatMoney(targetMM);
  document.getElementById("targetVTI").textContent = formatMoney(targetVTI);
  document.getElementById("targetVXUS").textContent = formatMoney(targetVXUS);
  document.getElementById("targetSCHD").textContent = formatMoney(targetSCHD);

  document.getElementById("currentTotal").textContent = formatMoney(currentTotal);
  document.getElementById("currentCDTotal").textContent = formatMoney(currentCDTotal);

  setDiffText("diffTotal", total - currentTotal);
  setDiffText("diffCDTotal", targetCDTotal - currentCDTotal);
  setDiffText("diffCDs", fullCDs - curCDs);
  setDiffText("diffMM", targetMM - curMM);
  setDiffText("diffVTI", targetVTI - curVTI);
  setDiffText("diffVXUS", targetVXUS - curVXUS);
  setDiffText("diffSCHD", targetSCHD - curSCHD);
}
