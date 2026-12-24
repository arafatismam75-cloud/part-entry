import { auth, db } from "./firebase.js";
import { signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { collection, getDocs, query, orderBy } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

let allData = [];
let filteredData = [];

onAuthStateChanged(auth, (user) => {
  if (user) {
    document.getElementById("userRole").innerText = user.displayName || "Operator";
    initReport();
  } else {
    window.location.href = "index.html";
  }
});

document.getElementById("logout").onclick = async () => {
  await signOut(auth);
  window.location.href = "index.html";
};

async function initReport() {
  await loadAllData();
  populateFilters();
  resetStats();
}

async function loadAllData() {
  try {
    const snapshot = await getDocs(query(collection(db, "markers"), orderBy("createdAt", "desc")));
    allData = [];
    snapshot.forEach((docSnap) => {
      allData.push({ id: docSnap.id, ...docSnap.data() });
    });
  } catch (err) {
    console.error(err);
    showToast("Failed to load data", "error");
  }
}

function populateFilters() {
  const fields = [
    { id: "filterMonth", key: "month" },
    { id: "filterOperator", key: "operatorName" },
    { id: "filterBuyer", key: "buyerName" },
    { id: "filterStyle", key: "styleNo" },
    { id: "filterItem", key: "itemName" },
    { id: "filterColour", key: "colour" },
    { id: "filterFloor", key: "floor" },
    { id: "filterTable", key: "tableNo" }
  ];

  fields.forEach(({ id, key }) => {
    const sel = document.getElementById(id);
    const values = [...new Set(allData.map(i => (i[key] || "").toString().trim()).filter(Boolean))].sort();
    sel.innerHTML = `<option value="">All</option>` +
      values.map(v => `<option value="${v}">${v}</option>`).join("");
  });
}

window.applyFilters = function () {
  const fMonth = document.getElementById("filterMonth").value;
  const fOperator = document.getElementById("filterOperator").value;
  const fBuyer = document.getElementById("filterBuyer").value;
  const fStyle = document.getElementById("filterStyle").value;
  const fItem = document.getElementById("filterItem").value;
  const fColour = document.getElementById("filterColour").value;
  const fFloor = document.getElementById("filterFloor").value;
  const fTable = document.getElementById("filterTable").value;

  filteredData = allData.filter((p) => {
    if (fMonth && (p.month || "").toString().trim() !== fMonth) return false;
    if (fOperator && (p.operatorName || "").toString().trim() !== fOperator) return false;
    if (fBuyer && (p.buyerName || "").toString().trim() !== fBuyer) return false;
    if (fStyle && (p.styleNo || "").toString().trim() !== fStyle) return false;
    if (fItem && (p.itemName || "").toString().trim() !== fItem) return false;
    if (fColour && (p.colour || "").toString().trim() !== fColour) return false;
    if (fFloor && (p.floor || "").toString().trim() !== fFloor) return false;
    if (fTable && (p.tableNo || "").toString().trim() !== fTable) return false;
    return true;
  });

  renderReport();
};

window.clearFilters = function () {
  ["filterMonth","filterOperator","filterBuyer","filterStyle",
   "filterItem","filterColour","filterFloor","filterTable"].forEach(id => {
    document.getElementById(id).value = "";
  });
  filteredData = [];
  document.getElementById("reportTable").innerHTML =
    '<tr><td colspan="22" style="padding:40px; text-align:center;">Select filters and click Apply Filters</td></tr>';
  resetStats();
};

function resetStats() {
  document.getElementById("statEntries").innerText = 0;
  document.getElementById("statPcs").innerText = 0;
  document.getElementById("statEff").innerText = "0%";
  document.getElementById("statSaveOver").innerText = 0;
}

function renderReport() {
  const tbody = document.getElementById("reportTable");
  tbody.innerHTML = "";

  if (filteredData.length === 0) {
    tbody.innerHTML = '<tr><td colspan="22" style="padding:40px; text-align:center;">No data found for selected filters</td></tr>';
    resetStats();
    return;
  }

  const totalPcs = filteredData.reduce((s, i) => s + (Number(i.markerPcs) || 0), 0);
  const effList = filteredData.map(i => Number(i.markerEfficiency) || 0).filter(e => e > 0);
  const avgEff = effList.length ? (effList.reduce((a, b) => a + b, 0) / effList.length).toFixed(2) : 0;
  const totalSaveOver = filteredData.reduce((s, i) => s + (Number(i.saveOver) || 0), 0).toFixed(2);

  document.getElementById("statEntries").innerText = filteredData.length;
  document.getElementById("statPcs").innerText = totalPcs;
  document.getElementById("statEff").innerText = avgEff + "%";
  document.getElementById("statSaveOver").innerText = totalSaveOver;

  let html = "";
  filteredData.forEach(p => {
    html += `
      <tr>
        <td>${p.date || ""}</td>
        <td>${p.month || ""}</td>
        <td>${p.operatorName || ""}</td>
        <td>${p.srFull || ""}</td>
        <td>${p.buyerName || ""}</td>
        <td>${p.styleNo || ""}</td>
        <td>${p.itemName || ""}</td>
        <td>${p.colour || ""}</td>
        <td>${p.batch || ""}</td>
        <td>${p.floor || ""}</td>
        <td>${p.tableNo || ""}</td>
        <td>${p.ratio || ""}</td>
        <td>${p.markerPcs || 0}</td>
        <td>${p.gsm || 0}</td>
        <td>${p.dia || 0}</td>
        <td>${p.length || 0}</td>
        <td>${p.markerEfficiency || 0}${p.markerEfficiency ? "%" : ""}</td>
        <td>${p.bookingEfficiency || 0}${p.bookingEfficiency ? "%" : ""}</td>
        <td>${p.markerConsumption || 0}</td>
        <td>${p.bookingConsumption || 0}</td>
        <td>${p.saveOver || 0}</td>
        <td>${p.remarks || ""}</td>
      </tr>
    `;
  });
  tbody.innerHTML = html;
}

window.exportReportPDF = function () {
  if (filteredData.length === 0) {
    showToast("Apply filters first to export", "error");
    return;
  }
  if (typeof window.jspdf === "undefined") {
    showToast("PDF library loading...", "error");
    return;
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: "landscape" });

  doc.setFontSize(16); doc.setTextColor(0, 0, 0);
  doc.text("GMS TEXTILES LTD", 148, 14, { align: "center" });
  doc.setFontSize(10);
  doc.text("TANSUTRAPUR, KALIAKAIR, GAZIPUR", 148, 20, { align: "center" });
  doc.setFontSize(12); doc.setTextColor(77, 138, 234);
  doc.text("MARKER REPORT", 148, 27, { align: "center" });
  doc.setFontSize(9); doc.setTextColor(120, 120, 120);
  doc.text("Generated: " + new Date().toLocaleString("en-US"), 14, 34);

  const body = filteredData.map(p => [
    p.date || "", p.month || "", p.operatorName || "", p.srFull || "",
    p.buyerName || "", p.styleNo || "", p.itemName || "", p.colour || "",
    p.batch || "", p.floor || "", p.tableNo || "", p.ratio || "",
    p.markerPcs || 0, p.gsm || 0, p.dia || 0, p.length || 0,
    (p.markerEfficiency || 0) + (p.markerEfficiency ? "%" : ""),
    (p.bookingEfficiency || 0) + (p.bookingEfficiency ? "%" : ""),
    p.markerConsumption || 0, p.bookingConsumption || 0,
    p.saveOver || 0, p.remarks || ""
  ]);

  doc.autoTable({
    head: [["DATE","MONTH","NAME","S/R","BUYER","STYLE","ITEM","COLOUR","BATCH",
            "FLOOR","TABLE","RATIO","MARKER PCS","GSM","DIA","LENGTH",
            "MARKER EFF","BOOKING EFF","MARKER CONS","BOOKING CONS","SAVE/OVER","REMARKS"]],
    body: body,
    startY: 40,
    styles: { fontSize: 7, cellPadding: 1.5, lineColor: [0, 0, 0], lineWidth: 0.1 },
    headStyles: { fillColor: [198, 224, 180], textColor: 0, fontStyle: "bold", fontSize: 7 },
    alternateRowStyles: { fillColor: [245, 245, 245] },
    margin: { left: 5, right: 5 }
  });

  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i); doc.setFontSize(9); doc.setTextColor(150, 150, 150);
    doc.text(`Page ${i} of ${pageCount}`, 14, doc.internal.pageSize.height - 10);
  }

  doc.save(`marker-report-${new Date().toISOString().split("T")[0]}.pdf`);
};
