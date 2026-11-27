// ===== Profile PDF Builder =====
const { jsPDF } = window.jspdf;

const form = document.getElementById("profileForm");
const photoInput = document.getElementById("photo");
const photoPreview = document.getElementById("photoPreview");
const pdfFrame = document.getElementById("pdfFrame");
const placeholder = document.getElementById("placeholder");
const downloadBtn = document.getElementById("downloadBtn");
const errorMsg = document.getElementById("errorMsg");

let photoData = null;   // photo as JPEG data URL
let currentPdf = null;  // last generated jsPDF object
let currentUrl = null;  // blob URL for preview

// ---------- Photo upload ----------
photoInput.addEventListener("change", () => {
  const file = photoInput.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      // Crop to a square and convert to JPEG so jsPDF can always read it
      const size = Math.min(img.width, img.height);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 400;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, 400, 400);
      ctx.drawImage(
        img,
        (img.width - size) / 2, (img.height - size) / 2, size, size,
        0, 0, 400, 400
      );
      photoData = canvas.toDataURL("image/jpeg", 0.9);
      photoPreview.innerHTML = `<img src="${photoData}" alt="Profile photo">`;
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
});

// ---------- Dynamic education / experience entries ----------
function addEntry(templateId, listId) {
  const tpl = document.getElementById(templateId);
  const node = tpl.content.cloneNode(true);
  const entry = node.querySelector(".entry");
  entry.querySelector(".remove").addEventListener("click", () => entry.remove());
  document.getElementById(listId).appendChild(node);
}

document.getElementById("addEducation").addEventListener("click", () =>
  addEntry("educationTemplate", "educationList")
);
document.getElementById("addExperience").addEventListener("click", () =>
  addEntry("experienceTemplate", "experienceList")
);

// Start with one empty entry of each
addEntry("educationTemplate", "educationList");
addEntry("experienceTemplate", "experienceList");

// ---------- Collect form data ----------
const val = (id) => document.getElementById(id).value.trim();

function getFormData() {
  const education = [...document.querySelectorAll("#educationList .entry")]
    .map((e) => ({
      degree: e.querySelector(".edu-degree").value.trim(),
      school: e.querySelector(".edu-school").value.trim(),
      year: e.querySelector(".edu-year").value.trim(),
    }))
    .filter((e) => e.degree || e.school);

  const experience = [...document.querySelectorAll("#experienceList .entry")]
    .map((e) => ({
      role: e.querySelector(".exp-role").value.trim(),
      company: e.querySelector(".exp-company").value.trim(),
      year: e.querySelector(".exp-year").value.trim(),
      desc: e.querySelector(".exp-desc").value.trim(),
    }))
    .filter((e) => e.role || e.company);

  return {
    fullName: val("fullName"),
    title: val("title"),
    email: val("email"),
    phone: val("phone"),
    dob: val("dob"),
    gender: val("gender"),
    address: val("address"),
    website: val("website"),
    bio: val("bio"),
    skills: val("skills").split(",").map((s) => s.trim()).filter(Boolean),
    education,
    experience,
  };
}

// ---------- Validation ----------
function validate(data) {
  document.querySelectorAll(".invalid").forEach((el) => el.classList.remove("invalid"));
  const errors = [];

  if (!data.fullName) {
    errors.push("Full name is required.");
    document.getElementById("fullName").classList.add("invalid");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    errors.push("Please enter a valid email.");
    document.getElementById("email").classList.add("invalid");
  }
  errorMsg.textContent = errors.join(" ");
  return errors.length === 0;
}

function formatDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

// ---------- Build the PDF ----------
function buildPdf(data) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 18;
  const contentW = pageW - margin * 2;
  const primary = [43, 76, 126];
  let y = 0;

  // Add a new page if the next block won't fit
  const ensureSpace = (needed) => {
    if (y + needed > pageH - 20) {
      doc.addPage();
      y = 20;
    }
  };

  // --- Header band ---
  doc.setFillColor(...primary);
  doc.rect(0, 0, pageW, 50, "F");

  let textX = margin;
  if (photoData) {
    doc.addImage(photoData, "JPEG", margin, 8, 34, 34);
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(1);
    doc.rect(margin, 8, 34, 34);
    textX = margin + 42;
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text(data.fullName, textX, 24);

  if (data.title) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(13);
    doc.text(data.title, textX, 33);
  }

  y = 62;

  // --- Section heading helper ---
  const section = (title) => {
    ensureSpace(16);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(...primary);
    doc.text(title.toUpperCase(), margin, y);
    doc.setDrawColor(...primary);
    doc.setLineWidth(0.5);
    doc.line(margin, y + 2, pageW - margin, y + 2);
    y += 9;
    doc.setTextColor(40, 40, 40);
  };

  // --- Wrapped paragraph helper ---
  const paragraph = (text, size = 11, style = "normal", color = [40, 40, 40]) => {
    doc.setFont("helvetica", style);
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(text, contentW);
    lines.forEach((line) => {
      ensureSpace(6);
      doc.text(line, margin, y);
      y += size * 0.45;
    });
  };

  // --- Contact info (2-column table) ---
  const contact = [
    ["Email", data.email],
    ["Phone", data.phone],
    ["Date of Birth", formatDate(data.dob)],
    ["Gender", data.gender],
    ["Address", data.address],
    ["Website", data.website],
  ].filter(([, v]) => v);

  section("Contact Information");
  contact.forEach(([label, value]) => {
    const lines = doc.splitTextToSize(value, contentW - 38);
    ensureSpace(lines.length * 5.5 + 1);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text(label + ":", margin, y);
    doc.setFont("helvetica", "normal");
    doc.text(lines, margin + 38, y);
    y += lines.length * 5.5 + 1;
  });
  y += 4;

  // --- About ---
  if (data.bio) {
    section("About Me");
    paragraph(data.bio);
    y += 5;
  }

  // --- Skills as chips ---
  if (data.skills.length) {
    section("Skills");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    let x = margin;
    data.skills.forEach((skill) => {
      const w = doc.getTextWidth(skill) + 8;
      if (x + w > pageW - margin) {
        x = margin;
        y += 10;
      }
      ensureSpace(10);
      doc.setFillColor(230, 236, 246);
      doc.roundedRect(x, y - 5, w, 7.5, 2, 2, "F");
      doc.setTextColor(...primary);
      doc.text(skill, x + 4, y);
      x += w + 4;
    });
    y += 12;
  }

  // --- Education ---
  if (data.education.length) {
    section("Education");
    data.education.forEach((e) => {
      ensureSpace(16);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11.5);
      doc.setTextColor(40, 40, 40);
      doc.text(e.degree || e.school, margin, y);
      if (e.year) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        doc.setTextColor(110, 110, 110);
        doc.text(e.year, pageW - margin, y, { align: "right" });
      }
      y += 5.5;
      if (e.degree && e.school) paragraph(e.school, 10.5, "italic", [90, 90, 90]);
      y += 4;
    });
    y += 2;
  }

  // --- Experience ---
  if (data.experience.length) {
    section("Experience");
    data.experience.forEach((e) => {
      ensureSpace(16);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11.5);
      doc.setTextColor(40, 40, 40);
      doc.text(e.role || e.company, margin, y);
      if (e.year) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        doc.setTextColor(110, 110, 110);
        doc.text(e.year, pageW - margin, y, { align: "right" });
      }
      y += 5.5;
      if (e.role && e.company) paragraph(e.company, 10.5, "italic", [90, 90, 90]);
      if (e.desc) {
        y += 1;
        paragraph(e.desc, 10.5);
      }
      y += 5;
    });
  }

  // --- Footer on every page ---
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(150, 150, 150);
    doc.text(`Generated on ${new Date().toLocaleDateString("en-GB")}`, margin, pageH - 10);
    doc.text(`Page ${i} of ${pages}`, pageW - margin, pageH - 10, { align: "right" });
  }

  return doc;
}

// ---------- Generate & show ----------
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const data = getFormData();
  if (!validate(data)) return;

  currentPdf = buildPdf(data);

  if (currentUrl) URL.revokeObjectURL(currentUrl);
  currentUrl = URL.createObjectURL(currentPdf.output("blob"));

  pdfFrame.src = currentUrl;
  pdfFrame.style.display = "block";
  placeholder.style.display = "none";
  downloadBtn.disabled = false;

  // On small screens, scroll to the preview
  if (window.innerWidth < 900) pdfFrame.scrollIntoView({ behavior: "smooth" });
});

// ---------- Download ----------
downloadBtn.addEventListener("click", () => {
  if (!currentPdf) return;
  const name = val("fullName").replace(/\s+/g, "_") || "profile";
  currentPdf.save(`${name}_Profile.pdf`);
});

// ---------- Reset ----------
form.addEventListener("reset", () => {
  setTimeout(() => {
    photoData = null;
    currentPdf = null;
    photoPreview.innerHTML = "<span>No photo</span>";
    document.getElementById("educationList").innerHTML = "";
    document.getElementById("experienceList").innerHTML = "";
    addEntry("educationTemplate", "educationList");
    addEntry("experienceTemplate", "experienceList");
    pdfFrame.style.display = "none";
    pdfFrame.removeAttribute("src");
    placeholder.style.display = "block";
    downloadBtn.disabled = true;
    errorMsg.textContent = "";
    document.querySelectorAll(".invalid").forEach((el) => el.classList.remove("invalid"));
  });
});
