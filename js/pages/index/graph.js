// js/pages/index/graph.js

let projectionChart = null;

function toNumber(value) {
  const n = parseFloat(value);
  return isNaN(n) ? 0 : n;
}

function formatMoney(num) {
  return num.toFixed(2);
}

// Allocation percentages (same as your plan)
const ALLOC_CD = 0.35;
const ALLOC_VTI = 0.30;
const ALLOC_VXUS = 0.20;
const ALLOC_SCHD = 0.15;

/**
 * Multi-asset projection with:
 * - separate annual return per asset
 * - monthly contribution split by allocation
 * - CD cap: once hit, CD share is redirected equally to VTI/VXUS/SCHD
 * - starting CDs treated in $1,000 increments (anything < 1000 becomes 0)
 */
function computeMultiProjection(params) {
  const {
    startCD,
    startVTI,
    startVXUS,
    startSCHD,
    monthlyTotal,
    annualCD,
    annualVTI,
    annualVXUS,
    annualSCHD,
    years,
    cdCap
  } = params;

  const labels = [];
  const cdVals = [];
  const vtiVals = [];
  const vxusVals = [];
  const schdVals = [];

  const cdInvestedVals = [];
  const vtiInvestedVals = [];
  const vxusInvestedVals = [];
  const schdInvestedVals = [];

  const monthsTotal = years * 12;

  const cdRateMonthly = annualCD / 12;
  const vtiRateMonthly = annualVTI / 12;
  const vxusRateMonthly = annualVXUS / 12;
  const schdRateMonthly = annualSCHD / 12;

  // Per-asset "base" monthly contribution from total
  const baseContribCD = monthlyTotal * ALLOC_CD;
  const baseContribVTI = monthlyTotal * ALLOC_VTI;
  const baseContribVXUS = monthlyTotal * ALLOC_VXUS;
  const baseContribSCHD = monthlyTotal * ALLOC_SCHD;

  // CDs must be in chunks of 1000; treat less than 1000 as 0 in CDs line
  let balanceCD = Math.floor(startCD / 1000) * 1000;
  let stagingCD = startCD - balanceCD; // leftover that hasn't formed a full CD yet (not shown separately)

  let balanceVTI = startVTI;
  let balanceVXUS = startVXUS;
  let balanceSCHD = startSCHD;

  let investedCD = balanceCD + stagingCD;
  let investedVTI = startVTI;
  let investedVXUS = startVXUS;
  let investedSCHD = startSCHD;

  const effectiveCdCap = cdCap > 0 ? cdCap : Number.POSITIVE_INFINITY;

  // Year 0 snapshot
  labels.push("Year 0");
  cdVals.push(balanceCD);
  vtiVals.push(balanceVTI);
  vxusVals.push(balanceVXUS);
  schdVals.push(balanceSCHD);

  cdInvestedVals.push(investedCD);
  vtiInvestedVals.push(investedVTI);
  vxusInvestedVals.push(investedVXUS);
  schdInvestedVals.push(investedSCHD);

  for (let m = 1; m <= monthsTotal; m++) {
    // 1) Grow existing balances
    balanceCD *= 1 + cdRateMonthly;
    balanceVTI *= 1 + vtiRateMonthly;
    balanceVXUS *= 1 + vxusRateMonthly;
    balanceSCHD *= 1 + schdRateMonthly;

    // 2) Contributions this month
    let contribCD = baseContribCD;
    let contribVTI = baseContribVTI;
    let contribVXUS = baseContribVXUS;
    let contribSCHD = baseContribSCHD;

    if (monthlyTotal > 0) {
      // Handle CD cap: if balanceCD already at/over cap, redirect all CD share
      // If not yet at cap, allow up to remaining room; redirect any extra
      let redirected = 0;
      const roomForCD = Math.max(0, effectiveCdCap - balanceCD);

      if (roomForCD <= 0) {
        redirected = contribCD;
        contribCD = 0;
      } else if (contribCD > roomForCD) {
        redirected = contribCD - roomForCD;
        contribCD = roomForCD;
      }

      if (redirected > 0) {
        const bump = redirected / 3;
        contribVTI += bump;
        contribVXUS += bump;
        contribSCHD += bump;
      }

      // Now apply contributions:
      // CDs contributions first go into staging (money market) until a full 1k is available,
      // then we move that into CD principal.
      stagingCD += contribCD;
      investedCD += contribCD;

      while (stagingCD >= 1000) {
        balanceCD += 1000;
        stagingCD -= 1000;
      }

      balanceVTI += contribVTI;
      investedVTI += contribVTI;

      balanceVXUS += contribVXUS;
      investedVXUS += contribVXUS;

      balanceSCHD += contribSCHD;
      investedSCHD += contribSCHD;
    }

    // End-of-year snapshot
    if (m % 12 === 0) {
      const year = m / 12;
      labels.push("Year " + year);

      cdVals.push(balanceCD);
      vtiVals.push(balanceVTI);
      vxusVals.push(balanceVXUS);
      schdVals.push(balanceSCHD);

      cdInvestedVals.push(investedCD);
      vtiInvestedVals.push(investedVTI);
      vxusInvestedVals.push(investedVXUS);
      schdInvestedVals.push(investedSCHD);
    }
  }

  const finalInvested =
    investedCD + investedVTI + investedVXUS + investedSCHD;
  const finalValue =
    balanceCD + balanceVTI + balanceVXUS + balanceSCHD;

  return {
    labels,
    cdVals,
    vtiVals,
    vxusVals,
    schdVals,
    cdInvestedVals,
    vtiInvestedVals,
    vxusInvestedVals,
    schdInvestedVals,
    finalInvested,
    finalValue,
    perAsset: {
      cd: { invested: investedCD, value: balanceCD },
      vti: { invested: investedVTI, value: balanceVTI },
      vxus: { invested: investedVXUS, value: balanceVXUS },
      schd: { invested: investedSCHD, value: balanceSCHD }
    }
  };
}

function renderChart(data) {
  const ctx = document.getElementById("projectionChart");
  if (!ctx) return;

  if (projectionChart) {
    projectionChart.destroy();
  }

  projectionChart = new Chart(ctx, {
    type: "line",
    data: {
      labels: data.labels,
      datasets: [
        // Value lines
        {
          label: "CDs value",
          data: data.cdVals,
          tension: 0.25
        },
        {
          label: "VTI value",
          data: data.vtiVals,
          tension: 0.25
        },
        {
          label: "VXUS value",
          data: data.vxusVals,
          tension: 0.25
        },
        {
          label: "SCHD/VIG value",
          data: data.schdVals,
          tension: 0.25
        },
        // Invested (principal) lines – dashed
        {
          label: "CDs invested",
          data: data.cdInvestedVals,
          borderDash: [5, 5],
          tension: 0.25
        },
        {
          label: "VTI invested",
          data: data.vtiInvestedVals,
          borderDash: [5, 5],
          tension: 0.25
        },
        {
          label: "VXUS invested",
          data: data.vxusInvestedVals,
          borderDash: [5, 5],
          tension: 0.25
        },
        {
          label: "SCHD/VIG invested",
          data: data.schdInvestedVals,
          borderDash: [5, 5],
          tension: 0.25
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: {
          grid: { color: "rgba(148,163,184,0.2)" },
          ticks: { color: "#e5e7eb" }
        },
        y: {
          grid: { color: "rgba(148,163,184,0.2)" },
          ticks: {
            color: "#e5e7eb",
            callback: (val) => "$" + val
          }
        }
      },
      plugins: {
        legend: {
          labels: { color: "#e5e7eb" }
          // Clicking legend items automatically toggles datasets
        },
        tooltip: {
          callbacks: {
            label: (ctx) =>
              `${ctx.dataset.label}: $${formatMoney(ctx.parsed.y)}`
          }
        }
      }
    }
  });
}

export function updateGraphFromInputs() {
  const startCDRaw = toNumber(document.getElementById("graphStartCD").value);
  const startVTI = toNumber(document.getElementById("graphStartVTI").value);
  const startVXUS = toNumber(document.getElementById("graphStartVXUS").value);
  const startSCHD = toNumber(document.getElementById("graphStartSCHD").value);

  const monthlyTotal = toNumber(document.getElementById("graphMonthly").value);

  const annualCDPct = toNumber(document.getElementById("graphReturnCD").value);
  const annualVTIPct = toNumber(
    document.getElementById("graphReturnVTI").value
  );
  const annualVXUSPct = toNumber(
    document.getElementById("graphReturnVXUS").value
  );
  const annualSCHDPct = toNumber(
    document.getElementById("graphReturnSCHD").value
  );

  const cdCapInput = toNumber(document.getElementById("graphCDCap").value);

  let years = parseInt(document.getElementById("graphYears").value, 10);
  if (!years || years < 1) years = 1;
  if (years > 20) years = 20;
  document.getElementById("graphYears").value = years;

  const projection = computeMultiProjection({
    startCD: startCDRaw,
    startVTI,
    startVXUS,
    startSCHD,
    monthlyTotal,
    annualCD: annualCDPct / 100,
    annualVTI: annualVTIPct / 100,
    annualVXUS: annualVXUSPct / 100,
    annualSCHD: annualSCHDPct / 100,
    years,
    cdCap: cdCapInput
  });

  renderChart(projection);

  const profit = projection.finalValue - projection.finalInvested;

  document.getElementById("graphYearsLabel").textContent = years;
  document.getElementById("graphInvested").textContent =
    "$" + formatMoney(projection.finalInvested);
  document.getElementById("graphValue").textContent =
    "$" + formatMoney(projection.finalValue);
  document.getElementById("graphProfit").textContent =
    "$" + formatMoney(profit);

  // Per-asset summary
  const { cd, vti, vxus, schd } = projection.perAsset;

  const profitCD = cd.value - cd.invested;
  const profitVTI = vti.value - vti.invested;
  const profitVXUS = vxus.value - vxus.invested;
  const profitSCHD = schd.value - schd.invested;

  document.getElementById("graphInvestedCD").textContent =
    "$" + formatMoney(cd.invested);
  document.getElementById("graphValueCD").textContent =
    "$" + formatMoney(cd.value);
  document.getElementById("graphProfitCD").textContent =
    "$" + formatMoney(profitCD);

  document.getElementById("graphInvestedVTI").textContent =
    "$" + formatMoney(vti.invested);
  document.getElementById("graphValueVTI").textContent =
    "$" + formatMoney(vti.value);
  document.getElementById("graphProfitVTI").textContent =
    "$" + formatMoney(profitVTI);

  document.getElementById("graphInvestedVXUS").textContent =
    "$" + formatMoney(vxus.invested);
  document.getElementById("graphValueVXUS").textContent =
    "$" + formatMoney(vxus.value);
  document.getElementById("graphProfitVXUS").textContent =
    "$" + formatMoney(profitVXUS);

  document.getElementById("graphInvestedSCHD").textContent =
    "$" + formatMoney(schd.invested);
  document.getElementById("graphValueSCHD").textContent =
    "$" + formatMoney(schd.value);
  document.getElementById("graphProfitSCHD").textContent =
    "$" + formatMoney(profitSCHD);
}

export function initGraph() {
  const updateBtn = document.getElementById("updateGraphBtn");
  if (updateBtn) {
    updateBtn.addEventListener("click", (e) => {
      e.preventDefault();
      updateGraphFromInputs();
    });
  }

  const useCurrentBtn = document.getElementById("useCurrentTotalForGraph");
  if (useCurrentBtn) {
    useCurrentBtn.addEventListener("click", (e) => {
      e.preventDefault();

      const curCDs = toNumber(
        document.getElementById("currentCDs")?.value || "0"
      );
      const curMM = toNumber(
        document.getElementById("currentMM")?.value || "0"
      );
      const curVTI = toNumber(
        document.getElementById("currentVTI")?.value || "0"
      );
      const curVXUS = toNumber(
        document.getElementById("currentVXUS")?.value || "0"
      );
      const curSCHD = toNumber(
        document.getElementById("currentSCHD")?.value || "0"
      );

      document.getElementById("graphStartCD").value = formatMoney(
        curCDs + curMM
      );
      document.getElementById("graphStartVTI").value = formatMoney(curVTI);
      document.getElementById("graphStartVXUS").value = formatMoney(curVXUS);
      document.getElementById("graphStartSCHD").value = formatMoney(curSCHD);

      updateGraphFromInputs();
    });
  }

  const graphInputs = document.querySelectorAll(
    "#graphStartCD, #graphStartVTI, #graphStartVXUS, #graphStartSCHD, #graphMonthly, #graphReturnCD, #graphReturnVTI, #graphReturnVXUS, #graphReturnSCHD, #graphYears, #graphCDCap"
  );
  graphInputs.forEach((input) => {
    input.addEventListener("input", () => updateGraphFromInputs());
  });

  // initial draw
  updateGraphFromInputs();
}
