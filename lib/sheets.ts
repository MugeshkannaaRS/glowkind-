import { zipSync, unzipSync, strToU8, strFromU8 } from "fflate";
import { type Order, states } from "./desk";
const xml = (v: unknown) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replace(/[\x00-\x08\x0b-\x0c\x0e-\x1f]/g, "");
const ns = "http://schemas.openxmlformats.org/";
const main = ns + "spreadsheetml/2006/main";
const rel = ns + "officeDocument/2006/relationships";
export const fields = [
  "PO",
  "Supplier",
  "Item",
  "Quantity",
  "Due",
  "Status",
  "Notes",
  "Inputs",
];
export const sheetRows = (orders: Order[]) => [
  fields,
  ...orders.map((o) => [
    o.id,
    o.supplier,
    o.item,
    o.qty,
    o.due,
    o.state,
    o.note,
    o.needs.join(";"),
  ]),
];
export function book(rows: (string | number)[][]) {
  const types = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
  const relation = (type: string, target: string) =>
    strToU8(
      '<Relationships xmlns="' +
        ns +
        'package/2006/relationships"><Relationship Id="rId1" Type="' +
        rel +
        "/" +
        type +
        '" Target="' +
        target +
        '"/></Relationships>',
    );
  return zipSync({
    "[Content_Types].xml": strToU8(
      '<Types xmlns="' +
        ns +
        'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' +
        types +
        'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="' +
        types +
        'worksheet+xml"/></Types>',
    ),
    "_rels/.rels": relation("officeDocument", "xl/workbook.xml"),
    "xl/workbook.xml": strToU8(
      '<workbook xmlns="' +
        main +
        '" xmlns:r="' +
        rel +
        '"><sheets><sheet name="Glowkind" sheetId="1" r:id="rId1"/></sheets></workbook>',
    ),
    "xl/_rels/workbook.xml.rels": relation(
      "worksheet",
      "worksheets/sheet1.xml",
    ),
    "xl/worksheets/sheet1.xml": strToU8(
      '<worksheet xmlns="' +
        main +
        '"><cols><col min="1" max="12" width="22" customWidth="1"/></cols><sheetData>' +
        rows
          .map(
            (r, i) =>
              '<row r="' +
              (i + 1) +
              '">' +
              r
                .map(
                  (x, j) =>
                    '<c r="' +
                    String.fromCharCode(65 + j) +
                    (i + 1) +
                    '" ' +
                    (typeof x === "number"
                      ? 't="n"><v>' + x + "</v>"
                      : 't="inlineStr"><is><t xml:space="preserve">' +
                        xml(x) +
                        "</t></is>") +
                    "</c>",
                )
                .join("") +
              "</row>",
          )
          .join("") +
        "</sheetData></worksheet>",
    ),
  });
}
export function download(name: string, rows: (string | number)[][]) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([new Uint8Array(book(rows))], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  a.download = "Glowkind-" + name + ".xlsx";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function csv(s: string) {
  let rows: string[][] = [],
    row: string[] = [],
    val = "",
    quote = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '"') {
      if (quote && s[i + 1] === '"') {
        val += '"';
        i++;
      } else quote = !quote;
    } else if (!quote && (c === "," || c === "\n")) {
      row.push(val.trim());
      val = "";
      if (c === "\n") {
        rows.push(row);
        row = [];
      }
    } else val += c;
  }
  if (quote) throw Error("Unclosed quotation mark.");
  rows.push([...row, val.trim()]);
  return rows;
}
export async function readFile(file: File): Promise<Order[]> {
  if (file.size > 2000000) throw Error("Choose a file under 2 MB.");
  let rows: string[][] = [];
  if (/\.csv$/i.test(file.name)) rows = csv(await file.text());
  else {
    let total = 0;
    const zip = unzipSync(new Uint8Array(await file.arrayBuffer()), {
      filter: (e) => {
        if (!/^xl\/(sharedStrings|worksheets\/sheet1)\.xml$/.test(e.name))
          return false;
        if ((total += e.originalSize) > 6000000)
          throw Error("Worksheet too large.");
        return true;
      },
    });
    const doc = (key: string) =>
      new DOMParser().parseFromString(
        strFromU8(zip["xl/" + key + ".xml"]),
        "application/xml",
      );
    const shared = zip["xl/sharedStrings.xml"]
      ? Array.from(
          doc("sharedStrings").querySelectorAll("si"),
          (x) => x.textContent,
        )
      : [];
    for (const r of doc("worksheets/sheet1").querySelectorAll("row")) {
      let row: string[] = [];
      for (const c of r.querySelectorAll("c")) {
        const ref = c.getAttribute("r") || "";
        if (!/^[A-H]\d+$/.test(ref)) continue;
        if (c.querySelector("f"))
          throw Error("Use values only. Remove spreadsheet formulas.");
        const v = c.textContent || "";
        row[ref.charCodeAt(0) - 65] = (
          c.getAttribute("t") === "s" ? shared[Number(v)] || "" : v
        ).trim();
      }
      rows.push(row);
    }
  }
  rows = rows.filter((r) => r.some(Boolean));
  if (
    !rows.length ||
    fields
      .slice(0, 5)
      .some((v, i) => rows[0][i]?.toLowerCase() !== v.toLowerCase())
  )
    throw Error("Use the template headers and column order.");
  if (rows.length < 2 || rows.length > 201)
    throw Error("Include 1 to 200 orders.");
  return rows
    .slice(1)
    .map(([id, supplier, item, n, due, state, note, inputs], i) => {
      if (/^\d{5}$/.test(due))
        due = new Date((Number(due) - 25569) * 86400000)
          .toISOString()
          .slice(0, 10);
      if (
        !/^PO-\d{1,10}$/.test(id) ||
        !supplier ||
        !item ||
        !/^\d+$/.test(n) ||
        Number(n) < 1 ||
        !/^\d{4}-\d\d-\d\d$/.test(due) ||
        !states.includes(state || states[0])
      )
        throw Error("Check order on row " + (i + 2) + " against the template.");
      return {
        id,
        supplier,
        item,
        qty: Number(n),
        due,
        state: state || states[0],
        note: note || "",
        needs: (inputs || "")
          .split(";")
          .map((x) => x.trim())
          .filter(Boolean),
      };
    });
}
