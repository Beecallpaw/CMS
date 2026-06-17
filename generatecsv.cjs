const fs = require("fs");

const filename = "test_companies_over_10mb.csv";
const targetSizeMB = 11;
const targetSizeBytes = targetSizeMB * 1024 * 1024;

const header = "company_name,email,phone_number\n";

const baseRows = [
  ["Acme Corp", "hello@acme.test", "+1 (555) 111-2222"],
  ["Acme Corp", "hello@acme.test", "+1 (555) 111-2222"], // duplicate
  ["Globex", "contact@globex.test", "5559998888"],
  ["Initech", "info@initech.test", "5557776666"],
  ["", "missing-company@invalid", "123"], // missing company
  ["Bad Email Co", "not-an-email", "5550001111"], // invalid email
];

const companyNames = [
  "Umbrella Corp",
  "Stark Industries",
  "Wayne Enterprises",
  "Soylent Corp",
  "Hooli",
  "Vehement Capital Partners",
  "Massive Dynamic",
  "Cyberdyne Systems",
  "Wonka Industries",
  "Aperture Science",
  "Globex Corporation",
  "Oscorp",
  "Tyrell Corporation",
  "Monarch Solutions",
  "Prestige Worldwide",
];

const domains = [
  "example.test",
  "demo.test",
  "qa.test",
  "mail.test",
  "invalid",
];

function csvEscape(value) {
  if (value === null || value === undefined) {
return "";
}

  const stringValue = String(value);

  if (
    stringValue.includes(",") ||
    stringValue.includes('"') ||
    stringValue.includes("\n")
  ) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }

  return stringValue;
}

function toCsvRow(row) {
  return row.map(csvEscape).join(",") + "\n";
}

function randomPhone() {
  return `555${Math.floor(1000000 + Math.random() * 9000000)}`;
}

function randomEmail(company, index) {
  const safeCompany = company
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

  const domain = domains[Math.floor(Math.random() * domains.length)];

  return `user${index}@${safeCompany}.${domain}`;
}

function randomCompany() {
  return companyNames[Math.floor(Math.random() * companyNames.length)];
}

const stream = fs.createWriteStream(filename, { encoding: "utf8" });

stream.write(header);

// Add original sample rows first
for (const row of baseRows) {
  stream.write(toCsvRow(row));
}

let i = 1;
let currentSize = Buffer.byteLength(header, "utf8");

for (const row of baseRows) {
  currentSize += Buffer.byteLength(toCsvRow(row), "utf8");
}

while (currentSize < targetSizeBytes) {
  const company = randomCompany();

  let row;

  // Add mixed test cases
  if (i % 50 === 0) {
    // Missing company
    row = ["", `missing-company-${i}@invalid`, "123"];
  } else if (i % 75 === 0) {
    // Invalid email
    row = [`Bad Email Co ${i}`, "not-an-email", randomPhone()];
  } else if (i % 100 === 0) {
    // Duplicate row
    row = ["Acme Corp", "hello@acme.test", "+1 (555) 111-2222"];
  } else if (i % 125 === 0) {
    // Missing phone number
    row = [`Missing Phone Co ${i}`, `missing-phone-${i}@example.test`, ""];
  } else if (i % 175 === 0) {
    // Very short phone number
    row = [`Short Phone Co ${i}`, `short-phone-${i}@example.test`, "12"];
  } else {
    // Valid-looking test data
    row = [
      `${company} ${i}`,
      randomEmail(company, i),
      randomPhone(),
    ];
  }

  const csvLine = toCsvRow(row);
  stream.write(csvLine);

  currentSize += Buffer.byteLength(csvLine, "utf8");
  i++;
}

stream.end(() => {
  const stats = fs.statSync(filename);

  console.log(`Created: ${filename}`);
  console.log(`Size: ${(stats.size / (1024 * 1024)).toFixed(2)} MB`);
  console.log(`Rows generated: ${i + baseRows.length}`);
});
