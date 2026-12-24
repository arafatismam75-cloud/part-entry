import { auth, db } from "./firebase.js";
import { signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { collection, getDocs, deleteDoc, doc, query, orderBy } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

const ITEMS_PER_PAGE = 20;
let allMarkerData = [];
let filteredMarkerData = [];
let currentPage = 1;

onAuthStateChanged(auth, (user) => {
  if (user) {
    document.getElementById("userRole").innerText = user.displayName || "Operator";
    loadMarkers();
  } else {
    window.location.href = "index.html";
  }
});

document.getElementById("logout").onclick = async () => {
  await signOut(auth);
  window.location.href = "index.html";
};

async function loadMarkers() {
  const table = document.getElementById("markerTable");
  table.innerHTML = '<tr><td colspan="24" style="padding:40px; text-align:center;">Loading data...</td></tr>';
  document.getElementById("paginationInfo").innerHTML = "Loading...";
  document.getElementById("paginationControls").innerHTML = "";

  try {
    const snapshot = await getDocs(query(collection(db, "markers"), orderBy("createdAt", "desc")));
    allMarkerData = [];
    snapshot.forEach((docSnap) => {
      allMarkerData.push({ id: docSnap.id, ...docSnap.data() });
    });
    filteredMarkerData = [...allMarkerData];

    const urlParams = new URLSearchParams(window.location.search);
    const pageParam = parseInt(urlParams.get('page'));
    currentPage = (pageParam && pageParam > 0) ? pageParam : 1;

    renderPage();
  } catch (err) {
    console.error(err);
    table.innerHTML = '<tr><td colspan="24" style="padding:40px; text-align:center; color:#e74c3c;">Error loading data</td></tr>';
  }
}

function renderPage() {
  const table = document.getElementById("markerTable");
  table.innerHTML = "";

  if (filteredMarkerData.length === 0) {
    table.innerHTML = '<tr><td colspan="24" style="padding:40px; text-align:center;">No data available</td></tr>';
    renderPagination();
    return;
  }

  const totalPages = Math.ceil(filteredMarkerData.length / ITEMS_PER_PAGE);
  if (currentPage > totalPages) currentPage = totalPages;
  if (currentPage < 1) currentPage = 1;

  const start = (currentPage - 1) * ITEMS_PER_PAGE;
  const end = start + ITEMS_PER_PAGE;
  const pageItems = filteredMarkerData.slice(start, end);

  pageItems.forEach((p, index) => {
    const slNo = start + index + 1;
    table.innerHTML += `
      <tr>
        <td>${slNo}</td>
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
        <td>
          <button class="edit-btn" onclick="editMarker('${p.id}')">Edit</button>
          <button class="delete-btn" onclick="deleteMarker('${p.id}')">Delete</button>
        </td>
      </tr>
    `;
  });

  renderPagination();
}

function renderPagination() {
  const info = document.getElementById("paginationInfo");
  const controls = document.getElementById("paginationControls");

  const totalItems = filteredMarkerData.length;
  const totalPages = Math.ceil(totalItems / ITEMS_PER_PAGE);

  if (totalItems === 0) {
    info.innerHTML = `Showing <strong>0</strong> of <strong>0</strong>`;
    controls.innerHTML = "";
    return;
  }

  const start = (currentPage - 1) * ITEMS_PER_PAGE + 1;
  const end = Math.min(currentPage * ITEMS_PER_PAGE, totalItems);
  info.innerHTML = `Showing <strong>${start}-${end}</strong> of <strong>${totalItems}</strong>`;

  let html = "";
  html += `<button type="button" class="page-btn" onclick="changePage(${currentPage - 1}, event)" ${currentPage === 1 ? "disabled" : ""}>Prev</button>`;

  const pages = getPageNumbers(currentPage, totalPages);
  pages.forEach(p => {
    if (p === "...") {
      html += `<button type="button" class="page-btn dots" disabled>...</button>`;
    } else {
      html += `<button type="button" class="page-btn ${p === currentPage ? "active" : ""}" onclick="changePage(${p}, event)">${p}</button>`;
    }
  });

  html += `<button type="button" class="page-btn" onclick="changePage(${currentPage + 1}, event)" ${currentPage === totalPages ? "disabled" : ""}>Next</button>`;
  controls.innerHTML = html;
}

function getPageNumbers(current, total) {
  const pages = [];
  if (total <= 7) {
    for (let i = 1; i <= total; i++) pages.push(i);
    return pages;
  }
  pages.push(1);
  if (current > 3) pages.push("...");
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i++) pages.push(i);
  if (current < total - 2) pages.push("...");
  pages.push(total);
  return pages;
}

window.changePage = function (page, event) {
  if (event) { event.preventDefault(); event.stopPropagation(); }
  const totalPages = Math.ceil(filteredMarkerData.length / ITEMS_PER_PAGE);
  if (page < 1 || page > totalPages) return;

  const table = document.getElementById("markerTable");
  table.innerHTML = '<tr><td colspan="24" style="padding:40px; text-align:center;">Loading...</td></tr>';
  document.getElementById("paginationInfo").innerHTML = "Loading...";
  document.getElementById("paginationControls").innerHTML = "";

  const url = new URL(window.location.href);
  if (page === 1) url.searchParams.delete('page');
  else url.searchParams.set('page', page);
  window.location.href = url.toString();
};

window.editMarker = (id) => {
  window.location.href = `marker-entry.html?edit=${id}`;
};

window.deleteMarker = async (id) => {
  if (confirm("Delete this marker entry?")) {
    await deleteDoc(doc(db, "markers", id));
    showToast("Deleted Successfully", "success");
    const url = new URL(window.location.href);
    url.searchParams.delete('page');
    window.location.href = url.toString();
  }
};

window.applySearch = function () {
  const value = document.getElementById("markerSearchBox").value.toLowerCase().trim();
  if (!value) {
    filteredMarkerData = [...allMarkerData];
  } else {
    filteredMarkerData = allMarkerData.filter((p) => {
      return (
        (p.srFull || "").toLowerCase().includes(value) ||
        (p.buyerName || "").toLowerCase().includes(value) ||
        (p.styleNo || "").toLowerCase().includes(value) ||
        (p.itemName || "").toLowerCase().includes(value) ||
        (p.operatorName || "").toLowerCase().includes(value) ||
        (p.colour || "").toLowerCase().includes(value)
      );
    });
  }
  currentPage = 1;
  const url = new URL(window.location.href);
  url.searchParams.delete('page');
  window.history.replaceState({}, '', url);
  renderPage();
};

window.clearSearch = function () {
  document.getElementById("markerSearchBox").value = "";
  filteredMarkerData = [...allMarkerData];
  currentPage = 1;
  const url = new URL(window.location.href);
  url.searchParams.delete('page');
  window.history.replaceState({}, '', url);
  renderPage();
};

window.exportMarkerPDF = function () {
  if (allMarkerData.length === 0) { showToast("No data to export", "error"); return; }
  if (typeof window.jspdf === "undefined") { showToast("PDF library loading...", "error"); return; }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: "landscape" });

  doc.setFontSize(16); doc.setTextColor(0, 0, 0);
  doc.text("GMS TEXTILES LTD", 148, 14, { align: "center" });
  doc.setFontSize(10);
  doc.text("TANSUTRAPUR, KALIAKAIR, GAZIPUR", 148, 20, { align: "center" });
  doc.setFontSize(12); doc.setTextColor(77, 138, 234);
  doc.text("MARKER REPORT", 148, 27, { align: "center" });

  const body = allMarkerData.map((p, i) => [
    i + 1, p.date || "", p.month || "", p.operatorName || "", p.srFull || "",
    p.buyerName || "", p.styleNo || "", p.itemName || "", p.colour || "",
    p.floor || "", p.tableNo || "", p.markerPcs || 0, p.gsm || 0, p.dia || 0,
    p.length || 0, p.markerEfficiency || 0, p.bookingEfficiency || 0,
    p.markerConsumption || 0, p.bookingConsumption || 0, p.saveOver || 0
  ]);

  doc.autoTable({
    head: [["SL","Date","Month","Name","S/R","Buyer","Style","Item","Colour",
            "Floor","Table","PCS","GSM","Dia","Length","M.Eff","B.Eff",
            "M.Cons","B.Cons","Save/Over"]],
    body: body,
    startY: 33,
    styles: { fontSize: 7, cellPadding: 2 },
    headStyles: { fillColor: [198, 224, 180], textColor: 0, fontStyle: "bold" },
    alternateRowStyles: { fillColor: [245, 245, 245] }
  });

  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i); doc.setFontSize(9); doc.setTextColor(150, 150, 150);
    doc.text(`Page ${i} of ${pageCount}`, 14, doc.internal.pageSize.height - 10);
  }

  doc.save(`marker-report-${new Date().toISOString().split("T")[0]}.pdf`);
};
